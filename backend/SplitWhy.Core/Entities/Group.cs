namespace SplitWhy.Core.Entities;

public class Group
{
    public Guid Id { get; set; }
    public required string PublicSlug { get; set; }
    public required string Name { get; set; }
    public string Currency { get; set; } = "EUR";
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

    public List<Participant> Participants { get; set; } = [];
    public List<Expense> Expenses { get; set; } = [];
}
