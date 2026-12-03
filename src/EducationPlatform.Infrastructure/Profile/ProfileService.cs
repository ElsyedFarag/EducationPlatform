using System.Text.RegularExpressions;
using EducationPlatform.Application.Common;
using EducationPlatform.Application.Profile;
using EducationPlatform.Application.Storage;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Infrastructure.Identity;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.Profile;

public class ProfileService : IProfileService
{
    private const long MaxPhotoBytes = 3 * 1024 * 1024;
    private static readonly Regex PhoneRx = new(@"^[0-9+\s-]{7,20}$", RegexOptions.Compiled);

    private readonly AppDbContext _db;
    private readonly IFileStorage _files;
    private readonly TimeProvider _clock;

    public ProfileService(AppDbContext db, IFileStorage files, TimeProvider clock)
    {
        _db = db; _files = files; _clock = clock;
    }

    public async Task<ServiceResult<MyProfileDto>> GetAsync(Guid userId, CancellationToken ct = default)
    {
        var user = await _db.Set<ApplicationUser>().AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return ServiceResult<MyProfileDto>.Fail(ErrorCodes.NotFound, "الحساب غير موجود");
        return ServiceResult<MyProfileDto>.Ok(await BuildAsync(user, ct));
    }

    public async Task<ServiceResult<MyProfileDto>> UpdateAsync(Guid userId, UpdateMyProfileRequest req, CancellationToken ct = default)
    {
        var name = (req.FullName ?? "").Trim();
        var phone = string.IsNullOrWhiteSpace(req.PhoneNumber) ? null : req.PhoneNumber.Trim();
        if (name.Length < 2 || name.Length > 100)
            return ServiceResult<MyProfileDto>.Fail(ErrorCodes.ValidationFailed, "الاسم يجب أن يكون بين حرفين و100 حرف");
        if (phone is not null && !PhoneRx.IsMatch(phone))
            return ServiceResult<MyProfileDto>.Fail(ErrorCodes.ValidationFailed, "رقم الجوال غير صحيح");

        var user = await _db.Set<ApplicationUser>().FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return ServiceResult<MyProfileDto>.Fail(ErrorCodes.NotFound, "الحساب غير موجود");

        // The name lives in the table of the person's role; the account keeps a copy for the teacher.
        var student = await _db.Set<Student>().FirstOrDefaultAsync(s => s.UserId == userId, ct);
        var parent = student is null ? await _db.Set<Parent>().FirstOrDefaultAsync(p => p.UserId == userId, ct) : null;
        if (student is not null) { student.FullName = name; student.PhoneNumber = phone; }
        if (parent is not null) { parent.FullName = name; parent.PhoneNumber = phone; }
        user.FullName = name;
        user.PhoneNumber = phone;

        _db.AuditLogs.Add(new AuditLog { ActorUserId = userId, Action = "Profile.Update", EntityType = "User", EntityId = userId.ToString() });
        await _db.SaveChangesAsync(ct);
        return ServiceResult<MyProfileDto>.Ok(await BuildAsync(user, ct));
    }

    public async Task<ServiceResult<MyProfileDto>> SetPhotoAsync(Guid userId, Stream content, long length, CancellationToken ct = default)
    {
        if (length <= 0 || length > MaxPhotoBytes)
            return ServiceResult<MyProfileDto>.Fail(ErrorCodes.ValidationFailed, "حجم الصورة يجب ألا يتجاوز 3 ميجابايت");

        // Trust the bytes, not the file name: check the image signature.
        var head = new byte[12];
        var n = await content.ReadAsync(head.AsMemory(0, 12), ct);
        string? type = null, ext = null;
        if (n >= 3 && head[0] == 0xFF && head[1] == 0xD8 && head[2] == 0xFF) (type, ext) = ("image/jpeg", ".jpg");
        else if (n >= 8 && head[0] == 0x89 && head[1] == 0x50 && head[2] == 0x4E && head[3] == 0x47) (type, ext) = ("image/png", ".png");
        else if (n >= 12 && head[0] == 'R' && head[1] == 'I' && head[2] == 'F' && head[3] == 'F' && head[8] == 'W' && head[9] == 'E' && head[10] == 'B' && head[11] == 'P') (type, ext) = ("image/webp", ".webp");
        if (type is null)
            return ServiceResult<MyProfileDto>.Fail(ErrorCodes.ValidationFailed, "الصورة يجب أن تكون JPG أو PNG أو WebP");

        var user = await _db.Set<ApplicationUser>().FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return ServiceResult<MyProfileDto>.Fail(ErrorCodes.NotFound, "الحساب غير موجود");

        using var ms = new MemoryStream();
        ms.Write(head, 0, n);
        await content.CopyToAsync(ms, ct);
        ms.Position = 0;
        var stored = await _files.SaveAsync(ms, ext!, ct);

        var old = user.ProfilePhotoStoredName;
        user.ProfilePhotoStoredName = stored;
        user.ProfilePhotoContentType = type;
        user.ProfilePhotoUpdatedAt = _clock.GetUtcNow();
        await _db.SaveChangesAsync(ct);
        if (old is not null) await _files.DeleteAsync(old, ct);
        return ServiceResult<MyProfileDto>.Ok(await BuildAsync(user, ct));
    }

    public async Task<ServiceResult<MyProfileDto>> RemovePhotoAsync(Guid userId, CancellationToken ct = default)
    {
        var user = await _db.Set<ApplicationUser>().FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return ServiceResult<MyProfileDto>.Fail(ErrorCodes.NotFound, "الحساب غير موجود");
        var old = user.ProfilePhotoStoredName;
        user.ProfilePhotoStoredName = null;
        user.ProfilePhotoContentType = null;
        user.ProfilePhotoUpdatedAt = _clock.GetUtcNow();
        await _db.SaveChangesAsync(ct);
        if (old is not null) await _files.DeleteAsync(old, ct);
        return ServiceResult<MyProfileDto>.Ok(await BuildAsync(user, ct));
    }

    public async Task<(Stream Content, string ContentType)?> OpenPhotoAsync(Guid userId, CancellationToken ct = default)
    {
        var u = await _db.Set<ApplicationUser>().AsNoTracking().Where(x => x.Id == userId)
            .Select(x => new { x.ProfilePhotoStoredName, x.ProfilePhotoContentType }).FirstOrDefaultAsync(ct);
        if (u?.ProfilePhotoStoredName is null || u.ProfilePhotoContentType is null) return null;
        return (_files.OpenRead(u.ProfilePhotoStoredName), u.ProfilePhotoContentType);
    }

    private async Task<MyProfileDto> BuildAsync(ApplicationUser user, CancellationToken ct)
    {
        var photo = user.ProfilePhotoStoredName is null ? null : (user.ProfilePhotoUpdatedAt ?? user.CreatedAt).ToUnixTimeSeconds().ToString();

        var s = await _db.Set<Student>().AsNoTracking().Where(x => x.UserId == user.Id)
            .Select(x => new { x.FullName, x.PhoneNumber, Grade = x.Grade != null ? x.Grade.Name : null, Year = x.AcademicYear != null ? x.AcademicYear.Name : null })
            .FirstOrDefaultAsync(ct);
        if (s is not null)
            return new MyProfileDto(s.FullName, user.Email ?? "", s.PhoneNumber, "Student", photo, s.Grade, s.Year);

        var p = await _db.Set<Parent>().AsNoTracking().Where(x => x.UserId == user.Id)
            .Select(x => new { x.FullName, x.PhoneNumber }).FirstOrDefaultAsync(ct);
        if (p is not null)
            return new MyProfileDto(p.FullName, user.Email ?? "", p.PhoneNumber, "Parent", photo, null, null);

        return new MyProfileDto(user.FullName ?? "المدرس", user.Email ?? "", user.PhoneNumber, "Teacher", photo, null, null);
    }
}
