using Microsoft.EntityFrameworkCore;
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
            entity.Property(g => g.PublicSlug).HasMaxLength(80).IsRequired();
            entity.Property(g => g.Name).HasMaxLength(120).IsRequired();
            entity.Property(g => g.Currency).HasMaxLength(8).IsRequired();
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
            entity.Property(p => p.Name).HasMaxLength(60).IsRequired();
        });

        modelBuilder.Entity<Expense>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Description).HasMaxLength(160).IsRequired();
            entity.HasMany(e => e.Splits)
                .WithOne()
                .HasForeignKey(s => s.ExpenseId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ExpenseSplit>(entity =>
        {
            entity.HasKey(s => s.Id);
        });
    }
}
