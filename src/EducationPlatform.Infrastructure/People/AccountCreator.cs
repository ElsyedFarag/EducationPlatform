using EducationPlatform.Application.Common;
using EducationPlatform.Domain.Enums;
using EducationPlatform.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;

namespace EducationPlatform.Infrastructure.People;

/// Creates an already-approved account (used when the teacher adds a student / parent by hand).
internal static class AccountCreator
{
    public static async Task<ServiceResult<ApplicationUser>> CreateApprovedAsync(
        UserManager<ApplicationUser> users, string email, string password, string role)
    {
        email = email.Trim();
        if (await users.FindByEmailAsync(email) is not null)
            return ServiceResult<ApplicationUser>.Fail(ErrorCodes.EmailTaken, "البريد الإلكتروني مستخدم بالفعل");

        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(), UserName = email, Email = email,
            EmailConfirmed = true, Status = AccountStatus.Approved
        };

        var created = await users.CreateAsync(user, password);
        if (!created.Succeeded)
            return ServiceResult<ApplicationUser>.Fail(ErrorCodes.ValidationFailed,
                string.Join(" | ", created.Errors.Select(e => e.Description)));

        var inRole = await users.AddToRoleAsync(user, role);
        if (!inRole.Succeeded)
            return ServiceResult<ApplicationUser>.Fail(ErrorCodes.ValidationFailed, "تعذر إنشاء الحساب");

        return ServiceResult<ApplicationUser>.Ok(user);
    }
}
