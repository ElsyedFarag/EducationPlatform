using EducationPlatform.Application.Common;
using EducationPlatform.Application.Settings;
using EducationPlatform.Application.Storage;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.Settings;

public class SettingsService : ISettingsService
{
    private const long MaxPhotoBytes = 3 * 1024 * 1024;
    private readonly AppDbContext _db;
    private readonly IFileStorage _files;
    public SettingsService(AppDbContext db, IFileStorage files) { _db = db; _files = files; }

    public async Task<PlatformSettingsDto> GetAsync(CancellationToken ct = default)
    {
        var s = await _db.Set<PlatformSettings>().AsNoTracking().FirstOrDefaultAsync(ct);
        var d = new PlatformSettings();
        return new PlatformSettingsDto(s?.AutoApproveStudents ?? d.AutoApproveStudents, s?.RequirePaymentForClasses ?? d.RequirePaymentForClasses);
    }

    public async Task<ServiceResult<PlatformSettingsDto>> UpdateAsync(UpdatePlatformSettingsRequest req, Guid actorId, CancellationToken ct = default)
    {
        var s = await _db.Set<PlatformSettings>().FirstOrDefaultAsync(ct);
        if (s is null) _db.Set<PlatformSettings>().Add(s = new PlatformSettings());
        if (req.AutoApproveStudents.HasValue) s.AutoApproveStudents = req.AutoApproveStudents.Value;
        if (req.RequirePaymentForClasses.HasValue) s.RequirePaymentForClasses = req.RequirePaymentForClasses.Value;
        _db.AuditLogs.Add(new AuditLog
        {
            ActorUserId = actorId, Action = "Settings.Update", EntityType = "PlatformSettings", EntityId = s.Id.ToString(),
            Details = $"AutoApproveStudents={s.AutoApproveStudents}, RequirePaymentForClasses={s.RequirePaymentForClasses}"
        });
        await _db.SaveChangesAsync(ct);
        return ServiceResult<PlatformSettingsDto>.Ok(new PlatformSettingsDto(s.AutoApproveStudents, s.RequirePaymentForClasses));
    }

    // ---------- home-page profile ----------

    private static string Clean(string? v) => (v ?? "").Trim();

    private static string? PhotoUrl(PlatformSettings? s) =>
        s?.PhotoStoredName is null ? null : $"/api/public/site/photo?v={(s.ProfileUpdatedAt ?? s.CreatedAt).ToUnixTimeSeconds()}";

    private static IReadOnlyList<StatDto> ParseStats(string? raw) =>
        (raw ?? "").Replace('؛', ';').Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(p => p.Split('|', 2, StringSplitOptions.TrimEntries))
            .Where(p => p.Length == 2 && p[0].Length > 0 && p[1].Length > 0)
            .Take(4).Select(p => new StatDto(p[0], p[1])).ToList();

    public async Task<SiteProfileDto> GetPublicProfileAsync(CancellationToken ct = default)
    {
        var s = await _db.Set<PlatformSettings>().AsNoTracking().FirstOrDefaultAsync(ct);
        return new SiteProfileDto(Clean(s?.TeacherName), Clean(s?.Subject), Clean(s?.Stages), Clean(s?.Bio),
            Clean(s?.WhatsApp), Clean(s?.ContactEmail), ParseStats(s?.StatsRaw), PhotoUrl(s));
    }

    private static SiteProfileEditDto ToEdit(PlatformSettings? s) =>
        new(Clean(s?.TeacherName), Clean(s?.Subject), Clean(s?.Stages), Clean(s?.Bio),
            Clean(s?.WhatsApp), Clean(s?.ContactEmail), Clean(s?.StatsRaw), PhotoUrl(s));

    public async Task<SiteProfileEditDto> GetProfileForEditAsync(CancellationToken ct = default) =>
        ToEdit(await _db.Set<PlatformSettings>().AsNoTracking().FirstOrDefaultAsync(ct));

    private async Task<PlatformSettings> RowAsync(CancellationToken ct)
    {
        var s = await _db.Set<PlatformSettings>().FirstOrDefaultAsync(ct);
        if (s is null) _db.Set<PlatformSettings>().Add(s = new PlatformSettings());
        return s;
    }

    public async Task<ServiceResult<SiteProfileEditDto>> UpdateProfileAsync(UpdateSiteProfileRequest req, Guid actorId, CancellationToken ct = default)
    {
        var s = await RowAsync(ct);
        s.TeacherName = Clean(req.TeacherName);
        s.Subject = Clean(req.Subject);
        s.Stages = Clean(req.Stages);
        s.Bio = Clean(req.Bio);
        s.WhatsApp = new string(Clean(req.WhatsApp).Where(char.IsDigit).ToArray());
        s.ContactEmail = Clean(req.ContactEmail);
        // Keep only well-formed "value|label" pairs so a typo can't break the home page.
        s.StatsRaw = string.Join(';', ParseStats(req.Stats).Select(x => $"{x.Value}|{x.Label}"));
        s.ProfileUpdatedAt = DateTimeOffset.UtcNow;
        _db.AuditLogs.Add(new AuditLog { ActorUserId = actorId, Action = "Settings.Profile", EntityType = "PlatformSettings", EntityId = s.Id.ToString() });
        await _db.SaveChangesAsync(ct);
        return ServiceResult<SiteProfileEditDto>.Ok(ToEdit(s));
    }

    public async Task<ServiceResult<SiteProfileEditDto>> SetPhotoAsync(Stream content, string fileName, long length, Guid actorId, CancellationToken ct = default)
    {
        if (length <= 0 || length > MaxPhotoBytes)
            return ServiceResult<SiteProfileEditDto>.Fail(ErrorCodes.ValidationFailed, "حجم الصورة يجب ألا يتجاوز 3 ميجابايت");

        // Trust the bytes, not the file name: check the image signature.
        var head = new byte[12];
        var n = await content.ReadAsync(head.AsMemory(0, 12), ct);
        string? type = null, ext = null;
        if (n >= 3 && head[0] == 0xFF && head[1] == 0xD8 && head[2] == 0xFF) (type, ext) = ("image/jpeg", ".jpg");
        else if (n >= 8 && head[0] == 0x89 && head[1] == 0x50 && head[2] == 0x4E && head[3] == 0x47) (type, ext) = ("image/png", ".png");
        else if (n >= 12 && head[0] == 'R' && head[1] == 'I' && head[2] == 'F' && head[3] == 'F' && head[8] == 'W' && head[9] == 'E' && head[10] == 'B' && head[11] == 'P') (type, ext) = ("image/webp", ".webp");
        if (type is null)
            return ServiceResult<SiteProfileEditDto>.Fail(ErrorCodes.ValidationFailed, "الصورة يجب أن تكون JPG أو PNG أو WebP");

        using var ms = new MemoryStream();
        ms.Write(head, 0, n);
        await content.CopyToAsync(ms, ct);
        ms.Position = 0;
        var stored = await _files.SaveAsync(ms, ext!, ct);

        var s = await RowAsync(ct);
        var old = s.PhotoStoredName;
        s.PhotoStoredName = stored;
        s.PhotoContentType = type;
        s.ProfileUpdatedAt = DateTimeOffset.UtcNow;
        _db.AuditLogs.Add(new AuditLog { ActorUserId = actorId, Action = "Settings.Photo", EntityType = "PlatformSettings", EntityId = s.Id.ToString() });
        await _db.SaveChangesAsync(ct);
        if (old is not null) await _files.DeleteAsync(old, ct);
        return ServiceResult<SiteProfileEditDto>.Ok(ToEdit(s));
    }

    public async Task<ServiceResult<SiteProfileEditDto>> RemovePhotoAsync(Guid actorId, CancellationToken ct = default)
    {
        var s = await RowAsync(ct);
        var old = s.PhotoStoredName;
        s.PhotoStoredName = null;
        s.PhotoContentType = null;
        s.ProfileUpdatedAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);
        if (old is not null) await _files.DeleteAsync(old, ct);
        return ServiceResult<SiteProfileEditDto>.Ok(ToEdit(s));
    }

    public async Task<(Stream Content, string ContentType)?> OpenPhotoAsync(CancellationToken ct = default)
    {
        var s = await _db.Set<PlatformSettings>().AsNoTracking().FirstOrDefaultAsync(ct);
        if (s?.PhotoStoredName is null || s.PhotoContentType is null) return null;
        return (_files.OpenRead(s.PhotoStoredName), s.PhotoContentType);
    }
}
