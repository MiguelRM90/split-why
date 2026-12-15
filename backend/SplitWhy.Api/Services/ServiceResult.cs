using System.Diagnostics.CodeAnalysis;

namespace SplitWhy.Api.Services;

public enum ServiceErrorKind
{
    Validation,
    NotFound,
    Conflict
}

public sealed record ServiceError(ServiceErrorKind Kind, string Message);

public sealed class ServiceResult<T>
{
    private ServiceResult(T? value, ServiceError? error)
    {
        Value = value;
        Error = error;
    }

    public T? Value { get; }
    public ServiceError? Error { get; }

    [MemberNotNullWhen(true, nameof(Value))]
    [MemberNotNullWhen(false, nameof(Error))]
    public bool IsSuccess => Error is null;

    public static ServiceResult<T> Success(T value) => new(value, null);
    public static ServiceResult<T> Validation(string message) => new(default, new ServiceError(ServiceErrorKind.Validation, message));
    public static ServiceResult<T> NotFound(string message) => new(default, new ServiceError(ServiceErrorKind.NotFound, message));
    public static ServiceResult<T> Conflict(string message) => new(default, new ServiceError(ServiceErrorKind.Conflict, message));
}
