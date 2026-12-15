using SplitWhy.Core.Services;

namespace SplitWhy.Tests;

public sealed class SlugGeneratorTests
{
    private const string ExpectedAlphabet = "abcdefghjkmnpqrstuvwxyz23456789";

    [Fact]
    public void Generate_NormalizesPrefixAndAppendsEightCharAlphabetSuffix()
    {
        var slug = SlugGenerator.Generate("  Summer Trip 2026!!  ");

        Assert.StartsWith("summer-trip-2026-", slug, StringComparison.Ordinal);
        var suffix = slug["summer-trip-2026-".Length..];
        Assert.Equal(8, suffix.Length);
        Assert.All(suffix, ch => Assert.Contains(ch, ExpectedAlphabet));
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("!!!@@@")]
    public void Generate_EmptyOrSymbolOnlyName_FallsBackToGroupPrefix(string groupName)
    {
        var slug = SlugGenerator.Generate(groupName);

        Assert.StartsWith("group-", slug, StringComparison.Ordinal);
        Assert.Equal("group-".Length + 8, slug.Length);
    }

    [Fact]
    public void Generate_LongGroupName_CapsTotalLengthWithinDomainConstraints()
    {
        var slug = SlugGenerator.Generate(new string('a', 120));

        Assert.Equal(24 + 1 + 8, slug.Length);
        Assert.True(slug.Length <= SplitWhy.Core.DomainConstraints.MaxPublicSlugLength);
    }
}
