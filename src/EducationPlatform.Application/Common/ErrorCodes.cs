namespace EducationPlatform.Application.Common;

public static class ErrorCodes
{
    public const string ValidationFailed = "ValidationFailed";
    public const string EmailTaken = "EmailTaken";
    public const string InvalidCredentials = "InvalidCredentials";
    public const string LockedOut = "LockedOut";
    public const string AccountPending = "AccountPending";
    public const string AccountRejected = "AccountRejected";
    public const string AccountSuspended = "AccountSuspended";
    public const string InvalidRefreshToken = "InvalidRefreshToken";
    public const string NotFound = "NotFound";
    public const string Forbidden = "Forbidden";
    public const string InvalidTransition = "InvalidTransition";
    public const string EmailNotConfirmed = "EmailNotConfirmed";
    public const string CaptchaFailed = "CaptchaFailed";
    public const string ScheduleConflict = "ScheduleConflict";
}
