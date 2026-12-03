using EducationPlatform.Application.Common;
using EducationPlatform.Application.People;
using EducationPlatform.Domain.Constants;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Infrastructure.Identity;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.People;

public class ParentService : IParentService
{
    private readonly AppDbContext _db;
    private readonly UserManager<ApplicationUser> _users;

    public ParentService(AppDbContext db, UserManager<ApplicationUser> users)
    {
        _db = db; _users = users;
    }

    private IQueryable<ParentDto> ParentsQuery() =>
        _db.Parents.AsNoTracking()
            .Join(_db.Users, p => p.UserId, u => u.Id, (p, u) => new { p, u })
            .OrderBy(x => x.p.FullName).ThenBy(x => x.p.Id)
            .Select(x => new ParentDto(x.p.Id, x.u.Id, x.p.FullName, x.u.Email ?? "",
                x.p.PhoneNumber, x.u.Status, x.p.Students.Count));

    public async Task<IReadOnlyList<ParentDto>> ListAsync(CancellationToken ct = default) =>
        await ParentsQuery().ToListAsync(ct);

    public async Task<(IReadOnlyList<ParentDto> Items, int Total)> PageAsync(int page, int pageSize, CancellationToken ct = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var total = await _db.Parents.CountAsync(ct);
        return (await ParentsQuery().Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct), total);
    }

    public async Task<ServiceResult<ParentDto>> CreateAsync(CreateParentRequest req, Guid actorId, CancellationToken ct = default)
    {
        await using var tx = await _db.Database.BeginTransactionAsync(ct);

        var account = await AccountCreator.CreateApprovedAsync(_users, req.Email, req.Password, Roles.Parent);
        if (!account.Succeeded)
            return ServiceResult<ParentDto>.Fail(account.ErrorCode!, account.Message);

        var parent = new Parent
        {
            UserId = account.Data!.Id,
            FullName = req.FullName.Trim(),
            PhoneNumber = string.IsNullOrWhiteSpace(req.PhoneNumber) ? null : req.PhoneNumber.Trim()
        };
        _db.Parents.Add(parent);
        _db.AuditLogs.Add(Audit(actorId, "Parent.Create", parent.Id));

        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        return ServiceResult<ParentDto>.Ok(new ParentDto(
            parent.Id, account.Data.Id, parent.FullName, account.Data.Email ?? "",
            parent.PhoneNumber, account.Data.Status, 0));
    }

    public async Task<ServiceResult<ParentDto>> UpdateAsync(Guid id, UpdateParentRequest req, Guid actorId, CancellationToken ct = default)
    {
        var parent = await _db.Parents.FirstOrDefaultAsync(p => p.Id == id, ct);
        if (parent is null) return ServiceResult<ParentDto>.Fail(ErrorCodes.NotFound, "ولي الأمر غير موجود");

        parent.FullName = req.FullName.Trim();
        parent.PhoneNumber = string.IsNullOrWhiteSpace(req.PhoneNumber) ? null : req.PhoneNumber.Trim();
        _db.AuditLogs.Add(Audit(actorId, "Parent.Update", parent.Id));
        await _db.SaveChangesAsync(ct);

        var dto = await _db.Parents.AsNoTracking()
            .Where(p => p.Id == id)
            .Join(_db.Users, p => p.UserId, u => u.Id, (p, u) => new { p, u })
            .Select(x => new ParentDto(x.p.Id, x.u.Id, x.p.FullName, x.u.Email ?? "",
                x.p.PhoneNumber, x.u.Status, x.p.Students.Count))
            .FirstAsync(ct);
        return ServiceResult<ParentDto>.Ok(dto);
    }

    private static AuditLog Audit(Guid actorId, string action, Guid entityId) => new()
    {
        ActorUserId = actorId, Action = action, EntityType = "Parent", EntityId = entityId.ToString()
    };
}
