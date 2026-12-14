namespace SplitWhy.Core.Entities;

public class Participant
{
    public Guid Id { get; set; }
    public Guid GroupId { get; set; }
    public required string Name { get; set; }
}
