using System.ComponentModel.DataAnnotations;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Application.Registrations;

public record RegistrationDto(
    Guid UserId, Guid StudentId, string FullName, string Email, string? PhoneNumber,
    AccountStatus Status, DateTimeOffset CreatedAt, string? RejectionReason);

public class RejectRequest
{
    [StringLength(500)] public string? Reason { get; set; }
}
