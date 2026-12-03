using EducationPlatform.Application.Notifications;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.API.Controllers;

public record PushKeysDto(string P256dh, string Auth);
public record PushSubscribeRequest(string Endpoint, PushKeysDto Keys);
public record PushUnsubscribeRequest(string Endpoint);

/// Browser push registration for the signed-in user. The user id always comes from the token.
[Route("api/push")]
[Authorize]
public class PushController : ApiControllerBase
{
    private readonly AppDbContext _db;
    private readonly IPushSender _push;
    public PushController(AppDbContext db, IPushSender push) { _db = db; _push = push; }

    /// null key = the server is not set up for push yet, so the page hides the switch.
    [HttpGet("config")]
    public IActionResult Config() => Ok(new { publicKey = _push.PublicKey });

    [HttpPost("subscribe")]
    public async Task<IActionResult> Subscribe(PushSubscribeRequest req, CancellationToken ct)
    {
        if (!_push.IsConfigured) return Fail("ValidationFailed", "التنبيهات غير مفعّلة على الخادم");
        if (string.IsNullOrWhiteSpace(req.Endpoint) || req.Endpoint.Length > 500 || !Uri.TryCreate(req.Endpoint, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps
            || string.IsNullOrWhiteSpace(req.Keys?.P256dh) || req.Keys.P256dh.Length > 200 || string.IsNullOrWhiteSpace(req.Keys.Auth) || req.Keys.Auth.Length > 100)
            return Fail("ValidationFailed", "بيانات الاشتراك غير صحيحة");

        var ua = Request.Headers.UserAgent.ToString();
        if (ua.Length > 300) ua = ua[..300];

        // The same phone can be re-used by another person who signs in later: the endpoint belongs to whoever subscribed last.
        var dev = await _db.Set<PushDevice>().FirstOrDefaultAsync(d => d.Endpoint == req.Endpoint, ct);
        if (dev is null)
        {
            _db.Set<PushDevice>().Add(new PushDevice { UserId = CurrentUserId, Endpoint = req.Endpoint, P256dh = req.Keys.P256dh, Auth = req.Keys.Auth, UserAgent = ua });
        }
        else
        {
            dev.UserId = CurrentUserId; dev.P256dh = req.Keys.P256dh; dev.Auth = req.Keys.Auth; dev.UserAgent = ua;
        }
        await _db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpPost("unsubscribe")]
    public async Task<IActionResult> Unsubscribe(PushUnsubscribeRequest req, CancellationToken ct)
    {
        await _db.Set<PushDevice>().Where(d => d.UserId == CurrentUserId && d.Endpoint == req.Endpoint).ExecuteDeleteAsync(ct);
        return NoContent();
    }
}
