using System.Security.Cryptography;
using System.Text;

namespace SplitWhy.Core.Services;

public sealed class SlugGenerator : ISlugGenerator
{
    private const string Alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
    private const int MaxPrefixLength = 24;
    private const int SuffixLength = 8;

    public static string Generate(string groupName)
    {
        ArgumentNullException.ThrowIfNull(groupName);

        var prefixBuilder = new StringBuilder(MaxPrefixLength);
        var lastWasDash = false;

        foreach (var ch in groupName.Trim().ToLowerInvariant())
        {
            if (char.IsAsciiLetterOrDigit(ch))
            {
                prefixBuilder.Append(ch);
                lastWasDash = false;
            }
            else if (!lastWasDash && prefixBuilder.Length > 0)
            {
                prefixBuilder.Append('-');
                lastWasDash = true;
            }

            if (prefixBuilder.Length >= MaxPrefixLength)
            {
                break;
            }
        }

        var prefix = prefixBuilder.ToString().Trim('-');
        if (string.IsNullOrEmpty(prefix))
        {
            prefix = "group";
        }

        var suffix = RandomNumberGenerator.GetString(Alphabet, SuffixLength);
        return $"{prefix}-{suffix}";
    }

    string ISlugGenerator.Generate(string groupName) => Generate(groupName);
}
