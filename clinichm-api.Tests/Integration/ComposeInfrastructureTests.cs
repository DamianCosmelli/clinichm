using System;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using Xunit;

namespace clinichm_api.Tests.Integration;

/// <summary>S3: MySQL no publica puertos en el host ni desactiva sql_mode/plugin por defecto.</summary>
public class ComposeInfrastructureTests
{
    private static string RepoRoot()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "clinichm-api", "clinichm-api.csproj")))
            dir = dir.Parent;
        Assert.NotNull(dir);
        return dir!.FullName;
    }

    private static string[] ServiceBlock(string[] lines, string service)
    {
        var start = Array.FindIndex(lines, l => l == $"  {service}:");
        Assert.True(start >= 0, $"No se encontro el servicio {service}");
        var end = start + 1;
        while (end < lines.Length && !Regex.IsMatch(lines[end], @"^  \S|^\S")) end++;
        return lines[start..end]
            .Select(l => Regex.Replace(l.Trim(), @"\s*#.*$", "").Trim())
            .Where(l => l.Length > 0)
            .ToArray();
    }

    [Theory]
    [InlineData("clinichm-api/docker-compose.yml", "database")]
    [InlineData(".devcontainer/docker-compose.yml", "mysql")]
    public void DbService_IsNotPublished_AndKeepsMysqlDefaults(string composePath, string service)
    {
        var lines = File.ReadAllLines(Path.Combine(RepoRoot(), composePath));
        var block = ServiceBlock(lines, service);

        Assert.DoesNotContain(block, l => l.Equals("ports:", StringComparison.Ordinal));
        Assert.DoesNotContain(block, l => l.StartsWith("- ", StringComparison.Ordinal) && l.Contains("3306", StringComparison.Ordinal));
        Assert.DoesNotContain(block, l => l.Contains("sql_mode", StringComparison.Ordinal));
        Assert.DoesNotContain(block, l => l.Contains("mysql_native_password", StringComparison.Ordinal));
        Assert.DoesNotContain(block, l => l.Contains("default-authentication-plugin", StringComparison.Ordinal));
        Assert.Contains("command: --lower_case_table_names=1", block);
    }
}
