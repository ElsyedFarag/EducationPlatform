namespace EducationPlatform.Infrastructure.Push;

public class PushSettings
{
    public string PublicKey { get; set; } = "";
    public string PrivateKey { get; set; } = "";
    /// A contact for the push services, e.g. mailto:you@example.com
    public string Subject { get; set; } = "";
}
