using System.Security.Claims;
using System.Text;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using EducationPlatform.API.Auth;
using EducationPlatform.Domain.Constants;
using EducationPlatform.Domain.Enums;
using EducationPlatform.Infrastructure;
using EducationPlatform.Infrastructure.Auth;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Serilog;

// dotnet run --project src/EducationPlatform.API -- --generate-vapid-keys
if (args.Contains("--generate-vapid-keys"))
{
    var (pub, priv) = EducationPlatform.Infrastructure.Push.PushSender.GenerateKeys();
    Console.WriteLine($"Push__PublicKey  = {pub}");
    Console.WriteLine($"Push__PrivateKey = {priv}");
    Console.WriteLine("Keep the private key secret (environment variable or user-secrets). Do not commit it.");
    return;
}

var builder = WebApplication.CreateBuilder(args);

// Logs go to the console and to App_Data/logs (one file per day, 30 days kept). App_Data survives redeploys.
builder.Host.UseSerilog((ctx, cfg) => cfg
    .MinimumLevel.Information()
    .MinimumLevel.Override("Microsoft", Serilog.Events.LogEventLevel.Warning)
    .MinimumLevel.Override("Microsoft.EntityFrameworkCore", Serilog.Events.LogEventLevel.Warning)
    .Enrich.FromLogContext()
    .WriteTo.Console()
    .WriteTo.File(Path.Combine(ctx.HostingEnvironment.ContentRootPath, "App_Data", "logs", "nibras-.log"),
        rollingInterval: Serilog.RollingInterval.Day, retainedFileCountLimit: 30, shared: true));

// A submission may carry 5 files of up to 15 MB each; Kestrel's default 30 MB cap would reject it.
builder.WebHost.ConfigureKestrel(o => o.Limits.MaxRequestBodySize = 80 * 1024 * 1024);
builder.Services.Configure<Microsoft.AspNetCore.Http.Features.FormOptions>(o => o.MultipartBodyLengthLimit = 80 * 1024 * 1024);

builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddSignalR();
// Registered after AddInfrastructure so it replaces the no-op notifier.
builder.Services.AddSingleton<EducationPlatform.Application.Realtime.IRealtimeNotifier, EducationPlatform.API.Realtime.SignalRNotifier>();
builder.Services.AddControllers()
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddProblemDetails();

// ---- JWT ----
var jwt = builder.Configuration.GetSection("Jwt").Get<JwtSettings>() ?? new JwtSettings();
if (jwt.Key.Length < 32)
    throw new InvalidOperationException("Jwt:Key is missing or shorter than 32 chars. Run step3 script / set user-secrets.");

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        o.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true, ValidIssuer = jwt.Issuer,
            ValidateAudience = true, ValidAudience = jwt.Audience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromSeconds(30)
        };
        // Server-side check on every request: a suspended/rejected user is cut off immediately,
        // not after the access token expires.
        o.Events = new JwtBearerEvents
        {
            // Browsers can't set headers on a WebSocket, so SignalR sends the token in the query string - for the hub only.
            OnMessageReceived = ctx =>
            {
                var token = ctx.Request.Query["access_token"];
                if (!string.IsNullOrEmpty(token) && ctx.HttpContext.Request.Path.StartsWithSegments("/hubs"))
                    ctx.Token = token;
                return Task.CompletedTask;
            },
            OnTokenValidated = async ctx =>
            {
                var db = ctx.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
                if (!Guid.TryParse(ctx.Principal?.FindFirstValue(ClaimTypes.NameIdentifier), out var uid))
                {
                    ctx.Fail("Invalid token");
                    return;
                }
                var active = await db.Users.AsNoTracking()
                    .AnyAsync(u => u.Id == uid && u.Status == AccountStatus.Approved);
                if (!active) ctx.Fail("Account is not active");
            }
        };
    });

builder.Services.AddAuthorizationBuilder()
    .AddPolicy(Policies.TeacherOnly, p => p.RequireRole(Roles.Teacher))
    .AddPolicy(Policies.StudentOnly, p => p.RequireRole(Roles.Student))
    .AddPolicy(Policies.ParentOnly, p => p.RequireRole(Roles.Parent));

// ---- Rate limiting on sensitive auth endpoints ----
builder.Services.AddHostedService<EducationPlatform.API.Maintenance.CleanupService>();

builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy("auth", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));
    // Per signed-in user, so one chatty account can't flood the teacher (and shared school Wi-Fi isn't penalised).
    o.AddPolicy("chat", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 30, Window = TimeSpan.FromMinutes(1) }));
    o.AddPolicy("checkin", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 8, Window = TimeSpan.FromMinutes(5) }));
    o.AddPolicy("public", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 120, Window = TimeSpan.FromMinutes(1) }));
});

// ---- CORS for the React dev server ----
var origins = builder.Configuration.GetSection("Cors:Origins").Get<string[]>()
              ?? new[] { "http://localhost:5173" };
builder.Services.AddCors(o => o.AddPolicy("frontend",
    p => p.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod().AllowCredentials()
          .WithExposedHeaders("X-Total-Count", "Content-Disposition")));

var app = builder.Build();

// Migrations run automatically in Development; in other environments opt in with Database__MigrateOnStartup=true.
if (app.Environment.IsDevelopment() || app.Configuration.GetValue<bool>("Database:MigrateOnStartup"))
{
    using var scope = app.Services.CreateScope();
    await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
}
await TeacherSeeder.SeedAsync(app.Services, app.Configuration);

app.UseExceptionHandler();
app.UseSerilogRequestLogging(o => o.GetLevel = (ctx, _, ex) =>
    ex is not null || ctx.Response.StatusCode >= 500 ? Serilog.Events.LogEventLevel.Error
    : ctx.Response.StatusCode >= 400 ? Serilog.Events.LogEventLevel.Warning
    : Serilog.Events.LogEventLevel.Debug); // normal 2xx/3xx requests stay out of the log
if (!app.Environment.IsDevelopment()) app.UseHsts();

// When the React build is copied into wwwroot (single-site hosting, e.g. IIS / MonsterASP) the API serves the
// site too, on the same origin: the refresh cookie is first-party and no CORS is needed.
var spaIndex = Path.Combine(app.Environment.WebRootPath ?? "", "index.html");
var servesSpa = File.Exists(spaIndex);

const string SpaCsp = "default-src 'self'; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; " +
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; " +
    "img-src 'self' data: blob: https:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";

app.Use(async (ctx, next) =>
{
    var h = ctx.Response.Headers;
    h["X-Content-Type-Options"] = "nosniff";
    h["X-Frame-Options"] = "DENY";
    h["Referrer-Policy"] = "no-referrer";
    h["Permissions-Policy"] = "camera=(), microphone=(), geolocation=(), payment=()";
    var isApi = ctx.Request.Path.StartsWithSegments("/api") || ctx.Request.Path.StartsWithSegments("/hubs");
    if (isApi || !servesSpa)
    {
        // JSON only: the strictest policy is safe, and authenticated JSON is never cached.
        h["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'";
        h["Cache-Control"] = "no-store";
    }
    else h["Content-Security-Policy"] = SpaCsp;
    await next();
});

app.UseHttpsRedirection();
if (servesSpa)
{
    app.UseDefaultFiles();
    app.UseStaticFiles(new StaticFileOptions
    {
        OnPrepareResponse = c =>
        {
            // Hashed build files never change; the shell (index, service worker, manifest) must always be re-checked.
            var immutable = c.Context.Request.Path.StartsWithSegments("/assets");
            c.Context.Response.Headers.CacheControl = immutable ? "public,max-age=31536000,immutable" : "no-cache";
        }
    });
}
app.UseCors("frontend");
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter(); // after authentication so the "chat" limit can be per user
app.MapControllers();

// Liveness + database check for Docker, load balancers and uptime monitors.
app.MapHub<EducationPlatform.API.Realtime.AppHub>("/hubs/app").RequireRateLimiting("public");

app.MapGet("/api/health", async (AppDbContext db, CancellationToken ct) =>
    await db.Database.CanConnectAsync(ct)
        ? Results.Ok(new { status = "ok" })
        : Results.Json(new { status = "database unavailable" }, statusCode: StatusCodes.Status503ServiceUnavailable))
    .AllowAnonymous().DisableRateLimiting();

if (servesSpa)
{
    app.MapFallback("/api/{**path}", () => Results.NotFound()).AllowAnonymous(); // unknown API routes stay 404, not the site
    app.MapFallbackToFile("index.html"); // client-side routes (/admin, /student/...) open the app
}

app.Run();
