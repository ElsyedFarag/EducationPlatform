namespace EducationPlatform.Infrastructure.Email;

public class EmailSettings
{
    /// Empty Host = e-mail is not configured: messages are written to the log instead (handy in development).
    public string Host { get; set; } = "";
    public int Port { get; set; } = 587;
    public bool EnableSsl { get; set; } = true;          // STARTTLS on 587, implicit TLS on 465
    public string User { get; set; } = "";
    public string Password { get; set; } = "";           // user-secrets / env var, never git
    public string FromAddress { get; set; } = "";
    public string FromName { get; set; } = "نبراس";

    /// Self-registered accounts must confirm their e-mail only when e-mail can actually be sent.
    public bool IsConfigured => !string.IsNullOrWhiteSpace(Host);
}

public class AppSettings
{
    /// Public address of the web app; used to build links inside e-mails.
    public string BaseUrl { get; set; } = "http://localhost:5173";
    public string Name { get; set; } = "نبراس";
}
