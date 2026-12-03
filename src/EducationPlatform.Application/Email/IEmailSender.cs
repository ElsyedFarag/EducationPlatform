namespace EducationPlatform.Application.Email;

public interface IEmailSender
{
    /// Sends an HTML e-mail. Implementations must not throw for delivery problems the caller can't fix;
    /// they return false so a failed e-mail never breaks the business operation.
    Task<bool> SendAsync(string toAddress, string subject, string htmlBody, CancellationToken ct = default);
}
