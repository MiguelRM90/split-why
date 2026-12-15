using SplitWhy.Core.Entities;
using SplitWhy.Core.Services;

namespace SplitWhy.Tests;

public sealed class ExpenseSplitCalculatorTests
{
    private readonly ExpenseSplitCalculator _calculator = new();

    [Fact]
    public void CalculateEqualSplits_DivisibleAmount_DistributesEvenlyWithoutRemainder()
    {
        var ana = CreateParticipant("Ana");
        var luis = CreateParticipant("Luis");
        var marta = CreateParticipant("Marta");

        var splits = _calculator.CalculateEqualSplits(Guid.NewGuid(), 900, ana.Id, [ana, luis, marta]);

        Assert.Equal(3, splits.Count);
        Assert.All(splits, s =>
        {
            Assert.Equal(300, s.OwedAmountInCents);
            Assert.False(s.HasRemainderCent);
        });
        Assert.Equal(900, splits.Sum(s => s.OwedAmountInCents));
    }

    [Fact]
    public void CalculateEqualSplits_TenEurosAcrossThree_AssignsDeterministicRemainderToPayerFirst()
    {
        var ana = CreateParticipant("Ana");
        var luis = CreateParticipant("Luis");
        var marta = CreateParticipant("Marta");

        var forward = _calculator.CalculateEqualSplits(Guid.NewGuid(), 1000, marta.Id, [ana, luis, marta]);
        var reversed = _calculator.CalculateEqualSplits(Guid.NewGuid(), 1000, marta.Id, [marta, luis, ana]);

        Assert.Equal(1000, forward.Sum(s => s.OwedAmountInCents));
        Assert.Equal(334, forward.Single(s => s.ParticipantId == marta.Id).OwedAmountInCents);
        Assert.True(forward.Single(s => s.ParticipantId == marta.Id).HasRemainderCent);
        Assert.Equal(333, forward.Single(s => s.ParticipantId == ana.Id).OwedAmountInCents);
        Assert.False(forward.Single(s => s.ParticipantId == ana.Id).HasRemainderCent);

        Assert.Equal(
            forward.OrderBy(s => s.ParticipantId).Select(s => s.OwedAmountInCents),
            reversed.OrderBy(s => s.ParticipantId).Select(s => s.OwedAmountInCents));
    }

    [Fact]
    public void CalculateEqualSplits_TenEurosAcrossSix_AssignsFourRemainderCentsDeterministically()
    {
        var participants = new[]
        {
            CreateParticipant("Zoe"),
            CreateParticipant("Ana"),
            CreateParticipant("Carlos"),
            CreateParticipant("Bea"),
            CreateParticipant("David"),
            CreateParticipant("Elena")
        };

        var splits = _calculator.CalculateEqualSplits(Guid.NewGuid(), 1000, participants[0].Id, participants);

        Assert.Equal(1000, splits.Sum(s => s.OwedAmountInCents));
        Assert.Equal(4, splits.Count(s => s.HasRemainderCent));
        Assert.Equal(2, splits.Count(s => !s.HasRemainderCent));
        Assert.Equal(167, splits.Single(s => s.ParticipantId == participants[0].Id).OwedAmountInCents);
        Assert.Equal(167, splits.Single(s => s.ParticipantId == participants[1].Id).OwedAmountInCents);
        Assert.Equal(167, splits.Single(s => s.ParticipantId == participants[3].Id).OwedAmountInCents);
        Assert.Equal(167, splits.Single(s => s.ParticipantId == participants[2].Id).OwedAmountInCents);
        Assert.Equal(166, splits.Single(s => s.ParticipantId == participants[4].Id).OwedAmountInCents);
        Assert.Equal(166, splits.Single(s => s.ParticipantId == participants[5].Id).OwedAmountInCents);
    }

    [Fact]
    public void CalculateEqualSplits_InvalidInputs_ThrowsArgumentExceptions()
    {
        var ana = CreateParticipant("Ana");

        Assert.Throws<ArgumentOutOfRangeException>(() =>
            _calculator.CalculateEqualSplits(Guid.NewGuid(), 0, ana.Id, [ana]));
        Assert.Throws<ArgumentOutOfRangeException>(() =>
            _calculator.CalculateEqualSplits(Guid.NewGuid(), -50, ana.Id, [ana]));
        Assert.Throws<ArgumentException>(() =>
            _calculator.CalculateEqualSplits(Guid.NewGuid(), 500, ana.Id, []));
    }

    [Fact]
    public void CreateValidatedExactSplits_ValidSum_ReturnsSplits()
    {
        var ana = CreateParticipant("Ana");
        var luis = CreateParticipant("Luis");

        var splits = _calculator.CreateValidatedExactSplits(
            Guid.NewGuid(),
            1250,
            new Dictionary<Guid, long>
            {
                [ana.Id] = 750,
                [luis.Id] = 500
            });

        Assert.Equal(2, splits.Count);
        Assert.Equal(1250, splits.Sum(s => s.OwedAmountInCents));
        Assert.All(splits, s => Assert.False(s.HasRemainderCent));
    }

    [Fact]
    public void CreateValidatedExactSplits_MismatchedSum_ThrowsArgumentException()
    {
        var ana = CreateParticipant("Ana");
        var luis = CreateParticipant("Luis");

        Assert.Throws<ArgumentException>(() =>
            _calculator.CreateValidatedExactSplits(
                Guid.NewGuid(),
                1000,
                new Dictionary<Guid, long>
                {
                    [ana.Id] = 400,
                    [luis.Id] = 400
                }));
    }

    [Fact]
    public void CalculateEqualSplits_AboveMaxAllowedAmount_ThrowsArgumentOutOfRangeException()
    {
        var ana = CreateParticipant("Ana");

        Assert.Throws<ArgumentOutOfRangeException>(() =>
            _calculator.CalculateEqualSplits(
                Guid.NewGuid(),
                SplitWhy.Core.DomainConstraints.MaxExpenseAmountInCents + 1,
                ana.Id,
                [ana]));
    }

    [Fact]
    public void CreateValidatedExactSplits_OverflowingSum_ThrowsArgumentOutOfRangeException()
    {
        var ana = CreateParticipant("Ana");
        var luis = CreateParticipant("Luis");

        Assert.Throws<ArgumentOutOfRangeException>(() =>
            _calculator.CreateValidatedExactSplits(
                Guid.NewGuid(),
                1000,
                new Dictionary<Guid, long>
                {
                    [ana.Id] = long.MaxValue,
                    [luis.Id] = 1
                }));
    }

    private static Participant CreateParticipant(string name)
        => new() { Id = Guid.NewGuid(), GroupId = Guid.NewGuid(), Name = name };
}
