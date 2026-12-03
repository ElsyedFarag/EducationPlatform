namespace EducationPlatform.Application.Notifications;

/// <param name="Target">all | groups | courses | grade</param>
/// <param name="TargetIds">Group ids, course ids or a single grade id; ignored for "all".</param>
public class BroadcastRequest
{
    public string Target { get; set; } = "all";
    public List<Guid> TargetIds { get; set; } = new();
    public string Title { get; set; } = "";
    public string? Body { get; set; }
    public bool IncludeParents { get; set; }
}

public record BroadcastPreviewDto(int Students, int Parents);
public record BroadcastResultDto(int Students, int Parents);
