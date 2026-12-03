using EducationPlatform.Infrastructure.Identity;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace EducationPlatform.Infrastructure.Auth;

public class EmailConfirmationTokenProviderOptions : DataProtectionTokenProviderOptions
{
    public EmailConfirmationTokenProviderOptions()
    {
        Name = "EmailConfirmation";
        TokenLifespan = TimeSpan.FromDays(3); // password-reset tokens keep the 1-hour default
    }
}

public class EmailConfirmationTokenProvider : DataProtectorTokenProvider<ApplicationUser>
{
    public EmailConfirmationTokenProvider(IDataProtectionProvider dp, IOptions<EmailConfirmationTokenProviderOptions> options,
        ILogger<DataProtectorTokenProvider<ApplicationUser>> logger) : base(dp, options, logger) { }
}
