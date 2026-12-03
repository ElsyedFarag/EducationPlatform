using System.Net;
using System.Net.Mail;
using System.Text;
using EducationPlatform.Application.Email;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace EducationPlatform.Infrastructure.Email;

public class SmtpEmailSender : IEmailSender
{
    private readonly EmailSettings _s;
    private readonly ILogger<SmtpEmailSender> _log;

    public SmtpEmailSender(IOptions<EmailSettings> s, ILogger<SmtpEmailSender> log)
    {
        _s = s.Value; _log = log;
    }

    public async Task<bool> SendAsync(string toAddress, string subject, string htmlBody, CancellationToken ct = default)
    {
        try
        {
            using var msg = new MailMessage
            {
                From = new MailAddress(string.IsNullOrWhiteSpace(_s.FromAddress) ? _s.User : _s.FromAddress, _s.FromName, Encoding.UTF8),
                Subject = subject,
                SubjectEncoding = Encoding.UTF8,
                Body = htmlBody,
                BodyEncoding = Encoding.UTF8,
                IsBodyHtml = true
            };
            msg.To.Add(new MailAddress(toAddress));

            using var client = new SmtpClient(_s.Host, _s.Port)
            {
                EnableSsl = _s.EnableSsl,
                DeliveryMethod = SmtpDeliveryMethod.Network,
                Timeout = 8_000
            };
            if (!string.IsNullOrWhiteSpace(_s.User))
                client.Credentials = new NetworkCredential(_s.User, _s.Password);

            await client.SendMailAsync(msg, ct);
            return true;
        }
        catch (Exception ex)
        {
            // Never log the body: it can contain a password-reset link.
            _log.LogWarning(ex, "Failed to send e-mail to {To} (subject: {Subject})", toAddress, subject);
            return false;
        }
    }
}

/// Used when no SMTP host is configured. In Development the message (including links) is logged so the flow can be tested.
public class LoggingEmailSender : IEmailSender
{
    private readonly ILogger<LoggingEmailSender> _log;
    private readonly bool _logBody;

    public LoggingEmailSender(ILogger<LoggingEmailSender> log, Microsoft.Extensions.Hosting.IHostEnvironment env)
    {
        _log = log; _logBody = env.IsDevelopment();
    }

    public Task<bool> SendAsync(string toAddress, string subject, string htmlBody, CancellationToken ct = default)
    {
        if (_logBody) _log.LogInformation("E-mail (not sent, SMTP not configured) to {To}: {Subject}\n{Body}", toAddress, subject, htmlBody);
        else _log.LogWarning("E-mail to {To} ({Subject}) was NOT sent: Email:Host is not configured", toAddress, subject);
        return Task.FromResult(false);
    }
}
