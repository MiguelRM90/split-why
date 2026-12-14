using System.Security.Cryptography;
using System.Text;

namespace SplitWhy.Api.Data;

public static class SlugGenerator
{
    private const string Alphabet = "abcdefghjkmnpqrstuvwxyz23456789";

    public static string Generate(string groupName)
    {
        var prefixBuilder = new StringBuilder();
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

            if (prefixBuilder.Length >= 24)
            {
                break;
            }
        }

        var prefix = prefixBuilder.ToString().Trim('-');
        if (string.IsNullOrEmpty(prefix))
        {
            prefix = "group";
        }

        Span<byte> randomBytes = stackalloc byte[8];
        RandomNumberGenerator.Fill(randomBytes);

        Span<char> suffix = stackalloc char[8];
        for (var i = 0; i < suffix.Length; i++)
        {
            suffix[i] = Alphabet[randomBytes[i] % Alphabet.Length];
        }

        return $"{prefix}-{new string(suffix)}";
    }
}
