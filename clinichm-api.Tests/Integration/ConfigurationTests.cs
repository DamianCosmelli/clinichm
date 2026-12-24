using System.Linq;
using System.Net;
using System.Net.Http;
using System.Reflection;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Configuration.Json;
using Microsoft.Extensions.Configuration.UserSecrets;
using Microsoft.Extensions.DependencyInjection;

namespace clinichm_api.Tests.Integration;

/// <summary>
/// S7: la API usa la cadena de configuración estándar de ASP.NET Core desde el content root
/// (appsettings*.json en la raíz del proyecto, secretos de usuario en Development y ajustes del
/// host). Ningún archivo de configuración se busca en un directorio <c>conf/</c> relativo al cwd.
/// </summary>
public class ConfigurationTests
{
    private sealed class AllowedOriginApiFactory : ApiFactory
    {
        private readonly string _origin;

        public AllowedOriginApiFactory(string origin) => _origin = origin;

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);
            builder.UseSetting("AllowedOrigins:0", _origin);
        }
    }

    private static bool HasUserSecretsProvider(ApiFactory factory)
    {
        _ = factory.CreateClient();
        var configuration = (IConfigurationRoot)factory.Services.GetRequiredService<IConfiguration>();
        return configuration.Providers
            .OfType<JsonConfigurationProvider>()
            .Any(provider => string.Equals(provider.Source.Path, "secrets.json", System.StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public void Development_IncludesUserSecretsInConfigurationChain()
    {
        var attribute = typeof(Program).Assembly.GetCustomAttribute<UserSecretsIdAttribute>();

        Assert.NotNull(attribute);
        Assert.Equal("clinichm-api-dev", attribute.UserSecretsId);

        using var factory = new ApiFactory();
        Assert.True(HasUserSecretsProvider(factory));
    }

    [Fact]
    public void Production_DoesNotLoadUserSecrets()
    {
        using var factory = new ProductionApiFactory();

        Assert.False(HasUserSecretsProvider(factory));
    }

    [Fact]
    public async Task HostSetting_OverridesAppsettingsAllowedOrigin()
    {
        const string origin = "https://config-source.test";
        using var factory = new AllowedOriginApiFactory(origin);
        using var client = factory.CreateClient();

        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/health");
        request.Headers.Add("Origin", origin);

        using var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(origin, response.Headers.GetValues("Access-Control-Allow-Origin").Single());
    }
}
