using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Application.Honor;

public record HonorAwardDto(Guid Id, Guid StudentId, string StudentName, string? GradeName, HonorCategory Category, string Title,
    DateOnly AwardedOn, bool IsPublished, bool ShowPhoto, bool ShowcaseConsent);

public class HonorAwardRequest
{
    public Guid StudentId { get; set; }
    public HonorCategory Category { get; set; } = HonorCategory.Custom;
    public string Title { get; set; } = "";
    public DateOnly? AwardedOn { get; set; }
    public bool IsPublished { get; set; }
    public bool ShowPhoto { get; set; }
}

public record HonorSuggestionDto(Guid StudentId, string FullName, string? GradeName, HonorCategory Category, decimal Value, string Detail, bool ShowcaseConsent);

public class ConsentRequest
{
    public bool Allow { get; set; }
}

/// What the public home page may show: first name and an initial, the stage (never the exact grade), no contact data.
public record PublicHonorDto(Guid Id, string DisplayName, string? Stage, HonorCategory Category, string Title, DateOnly AwardedOn, string? PhotoUrl);

/// A student's own award, for their certificate.
public record MyHonorDto(Guid Id, string StudentName, HonorCategory Category, string Title, DateOnly AwardedOn);

public record MyShowcaseDto(bool Consent);
