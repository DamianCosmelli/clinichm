using System;
using System.IO;
using System.Linq;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace clinichm_api.Tests.Integration;

/// <summary>
/// S7: appsettings*.json viven en la raíz del proyecto API y conf/ solo conserva
/// configuración de dominio. Program.cs no limpia Sources ni arma una ruta conf/
/// relativa al directorio de trabajo.
/// </summary>
public class ConfigurationLayoutTests
{
    private static string ApiProjectDir()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "clinichm-api", "clinichm-api.csproj")))
        {
            dir = dir.Parent;
        }
        Assert.NotNull(dir);
        return Path.Combine(dir!.FullName, "clinichm-api");
    }

    [Fact]
    public void Appsettings_LiveAtProjectRoot_AndNotInConf()
    {
        var api = ApiProjectDir();
        foreach (var name in new[] { "appsettings.json", "appsettings.Development.json", "appsettings.Production.json" })
        {
            Assert.True(File.Exists(Path.Combine(api, name)), $"{name} debe estar en la raíz del proyecto API");
            Assert.False(File.Exists(Path.Combine(api, "conf", name)), $"{name} no debe quedar en conf/");
        }
    }

    [Fact]
    public void Conf_HoldsOnlyDomainConfiguration()
    {
        var api = ApiProjectDir();
        var entries = Directory.GetFileSystemEntries(Path.Combine(api, "conf"))
            .Select(path => Path.GetFileName(path) ?? string.Empty)
            .OrderBy(name => name, StringComparer.Ordinal)
            .ToArray();
        Assert.Equal(new[] { "toxinas.json" }, entries);
        Assert.False(File.Exists(Path.Combine(api, "conf", "AuthRole.json")));
    }

    [Fact]
    public void Program_DoesNotClearSources_OrBindConfToWorkingDirectory()
    {
        var source = File.ReadAllText(Path.Combine(ApiProjectDir(), "Program.cs"));
        Assert.DoesNotContain("Sources.Clear()", source);
        Assert.DoesNotContain("Directory.GetCurrentDirectory()", source);
        Assert.Contains("clinichm-api-dev", source);
    }

    [Fact]
    public void Program_DoesNotClearGlobalTimeZoneCache_AndRegistersSystemTimeProvider()
    {
        var source = File.ReadAllText(Path.Combine(ApiProjectDir(), "Program.cs"));
        Assert.DoesNotContain("ClearCachedData()", source);
        Assert.Contains("AddSingleton(TimeProvider.System)", source);
    }

    [Fact]
    public void Program_RegistersSystemTimeProviderInDependencyInjection()
    {
        using var factory = new ApiFactory();
        Assert.Same(TimeProvider.System, factory.Services.GetRequiredService<TimeProvider>());
    }
}
