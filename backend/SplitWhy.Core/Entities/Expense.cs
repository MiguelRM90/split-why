namespace SplitWhy.Core.Entities;

public class Expense
{
    public Guid Id { get; set; }
    public Guid GroupId { get; set; }
    public required string Description { get; set; }
    public long AmountInCents { get; set; }
    public Guid PaidByParticipantId { get; set; }
    public DateTimeOffset Date { get; set; } = DateTimeOffset.UtcNow;
    public ExpenseSplitMode SplitMode { get; set; } = ExpenseSplitMode.Equal;

    public List<ExpenseSplit> Splits { get; set; } = [];
}
