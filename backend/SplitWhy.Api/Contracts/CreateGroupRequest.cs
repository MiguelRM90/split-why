namespace SplitWhy.Api.Contracts;

public sealed record CreateGroupRequest(
    string Name,
    string? Currency,
    IReadOnlyList<string> ParticipantNames);
