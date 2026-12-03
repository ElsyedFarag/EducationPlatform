using System.Net.Http.Json;
using System.Text.Json.Serialization;
using EducationPlatform.Application.Security;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace EducationPlatform.Infrastructure.Security;

public class CaptchaSettings
{
    public string SiteKey { get; set; } = "";
    public string SecretKey { get; set; } = "";   // user-secrets / env var, never git
}

/// Cloudflare Turnstile (free, no puzzles for most people). Disabled when no secret is configured.
public class TurnstileVerifier : ICaptchaVerifier
{
    private readonly HttpClient _http;
    private readonly CaptchaSettings _s;
    private readonly ILogger<TurnstileVerifier> _log;

    public TurnstileVerifier(HttpClient http, IOptions<CaptchaSettings> s, ILogger<TurnstileVerifier> log)
    {
        _http = http; _s = s.Value; _log = log;
    }

    public string? SiteKey => string.IsNullOrWhiteSpace(_s.SecretKey) || string.IsNullOrWhiteSpace(_s.SiteKey) ? null : _s.SiteKey;

    private sealed record Result([property: JsonPropertyName("success")] bool Success);

    public async Task<bool> VerifyAsync(string? token, string? remoteIp, CancellationToken ct = default)
    {
        if (SiteKey is null) return true;
        if (string.IsNullOrWhiteSpace(token) || token.Length > 4096) return false;
        try
        {
            var form = new Dictionary<string, string> { ["secret"] = _s.SecretKey, ["response"] = token };
            if (!string.IsNullOrWhiteSpace(remoteIp)) form["remoteip"] = remoteIp;
            using var res = await _http.PostAsync("https://challenges.cloudflare.com/turnstile/v0/siteverify", new FormUrlEncodedContent(form), ct);
            var body = await res.Content.ReadFromJsonAsync<Result>(cancellationToken: ct);
            return body?.Success == true;
        }
        catch (Exception ex)
        {
            _log.LogWarning(ex, "Turnstile verification failed to run");
            return false; // fail closed
        }
    }
}
