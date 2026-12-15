using Npgsql;
using SplitWhy.Api.Data;

namespace SplitWhy.Tests;

public sealed class PostgresConnectionStringNormalizerTests
{
    [Fact]
    public void Normalize_StandardKeyValueConnectionString_ReturnsUnchanged()
    {
        const string input = "Host=localhost;Port=5432;Database=splitwhy;Username=postgres;Password=secret";

        var result = PostgresConnectionStringNormalizer.Normalize(input);

        Assert.Equal(input, result);
    }

    [Fact]
    public void Normalize_PostgresUriWithoutSslMode_DefaultsToSslModeRequire()
    {
        const string input = "postgres://my%20user:p%40ss@db.example.com/splitwhy_db";

        var result = PostgresConnectionStringNormalizer.Normalize(input);
        var builder = new NpgsqlConnectionStringBuilder(result);

        Assert.Equal("db.example.com", builder.Host);
        Assert.Equal(5432, builder.Port);
        Assert.Equal("splitwhy_db", builder.Database);
        Assert.Equal("my user", builder.Username);
        Assert.Equal("p@ss", builder.Password);
        Assert.Equal(SslMode.Require, builder.SslMode);
    }

    [Fact]
    public void Normalize_PostgresqlUriWithSslModeQuery_RespectsQueryParameter()
    {
        const string input = "postgresql://user:pass@localhost:5433/appdb?sslmode=disable";

        var result = PostgresConnectionStringNormalizer.Normalize(input);
        var builder = new NpgsqlConnectionStringBuilder(result);

        Assert.Equal("localhost", builder.Host);
        Assert.Equal(5433, builder.Port);
        Assert.Equal("appdb", builder.Database);
        Assert.Equal(SslMode.Disable, builder.SslMode);
    }
}
