namespace EducationPlatform.Infrastructure.Auth;

public class JwtSettings
{
    public string Issuer { get; set; } = "EducationPlatform";
    public string Audience { get; set; } = "EducationPlatform.Clients";
    public string Key { get; set; } = "";          // comes from user-secrets / env var, never from git
    public int AccessTokenMinutes { get; set; } = 15;
    public int RefreshTokenDays { get; set; } = 14;
}
