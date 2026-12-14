namespace SplitWhy.Core.Entities;

public class ExpenseSplit
{
    public Guid Id { get; set; }
    public Guid ExpenseId { get; set; }
    public Guid ParticipantId { get; set; }
    public long OwedAmountInCents { get; set; }
    public bool HasRemainderCent { get; set; }
}
