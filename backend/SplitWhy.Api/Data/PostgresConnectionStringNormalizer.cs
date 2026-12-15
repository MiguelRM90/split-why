using Npgsql;

namespace SplitWhy.Api.Data;

public static class PostgresConnectionStringNormalizer
{
    public static string Normalize(string connectionString)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(connectionString);

        if (!connectionString.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) &&
            !connectionString.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
        {
            return connectionString;
        }

        var uri = new Uri(connectionString);
        var userInfo = uri.UserInfo.Split(':', 2);
        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.Port > 0 ? uri.Port : 5432,
            Database = uri.AbsolutePath.TrimStart('/'),
            Username = Uri.UnescapeDataString(userInfo[0]),
            Password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : string.Empty,
            SslMode = ResolveSslMode(uri.Query)
        };

        return builder.ConnectionString;
    }

    private static SslMode ResolveSslMode(string query)
    {
        if (string.IsNullOrEmpty(query))
        {
            return SslMode.Require;
        }

        var trimmed = query.TrimStart('?');
        foreach (var pair in trimmed.Split('&', StringSplitOptions.RemoveEmptyEntries))
        {
            var kvp = pair.Split('=', 2);
            if (kvp.Length != 2)
            {
                continue;
            }

            if (string.Equals(Uri.UnescapeDataString(kvp[0]), "sslmode", StringComparison.OrdinalIgnoreCase))
            {
                var rawValue = Uri.UnescapeDataString(kvp[1]).Replace("-", string.Empty, StringComparison.Ordinal);
                if (Enum.TryParse<SslMode>(rawValue, ignoreCase: true, out var parsedSslMode))
                {
                    return parsedSslMode;
                }
            }
        }

        return SslMode.Require;
    }
}
