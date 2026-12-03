using EducationPlatform.Domain.Constants;
using EducationPlatform.Domain.Enums;
using EducationPlatform.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace EducationPlatform.Infrastructure.Auth;

/// The only way a Teacher account is created (business rule #1: one main teacher).
public static class TeacherSeeder
{
    public static async Task SeedAsync(IServiceProvider services, IConfiguration config)
    {
        var email = config["SeedTeacher:Email"];
        var password = config["SeedTeacher:Password"];
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password)) return;

        using var scope = services.CreateScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        if (await users.FindByEmailAsync(email) is not null) return;

        var teacher = new ApplicationUser
        {
            Id = Guid.NewGuid(), UserName = email, Email = email,
            EmailConfirmed = true, Status = AccountStatus.Approved
        };
        var created = await users.CreateAsync(teacher, password);
        if (!created.Succeeded)
            throw new InvalidOperationException("Teacher seed failed: " +
                string.Join("; ", created.Errors.Select(e => e.Description)));

        await users.AddToRoleAsync(teacher, Roles.Teacher);
    }
}
