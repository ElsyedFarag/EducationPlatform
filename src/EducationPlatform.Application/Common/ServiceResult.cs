namespace EducationPlatform.Application.Common;

public record ServiceResult(bool Succeeded, string? ErrorCode = null, string? Message = null)
{
    public static ServiceResult Ok(string? message = null) => new(true, null, message);
    public static ServiceResult Fail(string errorCode, string? message = null) => new(false, errorCode, message);
}

public record ServiceResult<T>(bool Succeeded, T? Data = default, string? ErrorCode = null, string? Message = null)
{
    public static ServiceResult<T> Ok(T data) => new(true, data);
    public static ServiceResult<T> Fail(string errorCode, string? message = null) => new(false, default, errorCode, message);
}
