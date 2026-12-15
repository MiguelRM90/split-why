using Microsoft.EntityFrameworkCore;
using SplitWhy.Core;
using SplitWhy.Core.Entities;

namespace SplitWhy.Api.Data;

public sealed class SplitWhyDbContext(DbContextOptions<SplitWhyDbContext> options) : DbContext(options)
{
    public DbSet<Group> Groups => Set<Group>();
    public DbSet<Participant> Participants => Set<Participant>();
    public DbSet<Expense> Expenses => Set<Expense>();
    public DbSet<ExpenseSplit> ExpenseSplits => Set<ExpenseSplit>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Group>(entity =>
        {
            entity.HasKey(g => g.Id);
            entity.HasIndex(g => g.PublicSlug).IsUnique();
            entity.Property(g => g.PublicSlug).HasMaxLength(DomainConstraints.MaxPublicSlugLength).IsRequired();
            entity.Property(g => g.Name).HasMaxLength(DomainConstraints.MaxGroupNameLength).IsRequired();
            entity.Property(g => g.Currency).HasMaxLength(DomainConstraints.CurrencyCodeLength).IsRequired();
            entity.HasMany(g => g.Participants)
                .WithOne()
                .HasForeignKey(p => p.GroupId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasMany(g => g.Expenses)
                .WithOne()
                .HasForeignKey(e => e.GroupId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Participant>(entity =>
        {
            entity.HasKey(p => p.Id);
            entity.HasIndex(p => p.GroupId);
            entity.Property(p => p.Name).HasMaxLength(DomainConstraints.MaxParticipantNameLength).IsRequired();
        });

        modelBuilder.Entity<Expense>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => new { e.GroupId, e.Date });
            entity.Property(e => e.Description).HasMaxLength(DomainConstraints.MaxExpenseDescriptionLength).IsRequired();
            entity.Property(e => e.SplitMode).HasConversion<string>().HasMaxLength(16).IsRequired();
            entity.HasOne<Participant>()
                .WithMany()
                .HasForeignKey(e => e.PaidByParticipantId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.HasMany(e => e.Splits)
                .WithOne()
                .HasForeignKey(s => s.ExpenseId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ExpenseSplit>(entity =>
        {
            entity.HasKey(s => s.Id);
            entity.HasIndex(s => new { s.ExpenseId, s.ParticipantId }).IsUnique();
            entity.HasOne<Participant>()
                .WithMany()
                .HasForeignKey(s => s.ParticipantId)
                .OnDelete(DeleteBehavior.Restrict);
        });
    }
}
