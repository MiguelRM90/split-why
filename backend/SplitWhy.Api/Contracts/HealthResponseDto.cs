namespace SplitWhy.Api.Contracts;

public sealed record HealthResponseDto(string Status, string Service, string DatabaseProvider);
