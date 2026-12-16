using System;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Text.Json;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace clinichm_api.Tests.Integration;

/// <summary>
/// S5: ningún entorno usa el comodín de orígenes. Solo los orígenes listados reciben cabeceras
/// CORS, y la política conserva las credenciales de la cookie de sesión.
/// </summary>
public class CorsTests : IClassFixture<ApiFactory>
{
    private readonly ApiFactory _factory;

    public CorsTests(ApiFactory factory)
    {
        _factory = factory;
    }

    private static HttpRequestMessage HealthGet(string origin)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, "/api/health");
        request.Headers.Add("Origin", origin);
        return request;
    }

    [Fact]
    public async Task UnlistedOrigin_DoesNotReceiveCorsHeaders()
    {
        using var client = _factory.CreateClient();
        using var response = await client.SendAsync(HealthGet("http://origen-no-listado.example"));

        Assert.False(response.Headers.Contains("Access-Control-Allow-Origin"));
        Assert.False(response.Headers.Contains("Access-Control-Allow-Credentials"));
    }

    [Fact]
    public async Task ListedDevelopmentOrigin_ReceivesOriginAndCredentials()
    {
        using var client = _factory.CreateClient();
        using var response = await client.SendAsync(HealthGet("http://localhost:5173"));

        Assert.Equal(
            new[] { "http://localhost:5173" },
            response.Headers.GetValues("Access-Control-Allow-Origin"));
        Assert.Equal(
            new[] { "true" },
            response.Headers.GetValues("Access-Control-Allow-Credentials"));
    }

    [Fact]
    public async Task PreflightFromUnlistedOrigin_DoesNotReceiveCorsHeaders()
    {
        using var client = _factory.CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Options, "/api/health");
        request.Headers.Add("Origin", "http://origen-no-listado.example");
        request.Headers.Add("Access-Control-Request-Method", "GET");
        using var response = await client.SendAsync(request);

        Assert.False(response.Headers.Contains("Access-Control-Allow-Origin"));
    }

    [Fact]
    public async Task PreflightFromListedOrigin_ReceivesMethodsAndHeaders()
    {
        using var client = _factory.CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Options, "/api/health");
        request.Headers.Add("Origin", "http://localhost:5173");
        request.Headers.Add("Access-Control-Request-Method", "GET");
        request.Headers.Add("Access-Control-Request-Headers", "Content-Type");
        using var response = await client.SendAsync(request);

        Assert.Equal(
            new[] { "http://localhost:5173" },
            response.Headers.GetValues("Access-Control-Allow-Origin"));
        Assert.Equal(
            new[] { "true" },
            response.Headers.GetValues("Access-Control-Allow-Credentials"));
        Assert.True(response.Headers.Contains("Access-Control-Allow-Methods"));
        Assert.True(response.Headers.Contains("Access-Control-Allow-Headers"));
    }

    [Fact]
    public async Task Production_UnlistedOrigin_DoesNotReceiveCorsHeaders()
    {
        using var factory = new ProductionApiFactory();
        using var client = factory.CreateClient();
        using var response = await client.SendAsync(HealthGet("http://origen-no-listado.example"));

        Assert.False(response.Headers.Contains("Access-Control-Allow-Origin"));
    }

    [Fact]
    public async Task Production_ListedOrigin_ReceivesOriginAndCredentials()
    {
        using var factory = new ProductionApiFactory();
        using var client = factory.CreateClient();
        using var response = await client.SendAsync(HealthGet("http://3.14.68.191"));

        Assert.Equal(
            new[] { "http://3.14.68.191" },
            response.Headers.GetValues("Access-Control-Allow-Origin"));
        Assert.Equal(
            new[] { "true" },
            response.Headers.GetValues("Access-Control-Allow-Credentials"));
    }

    [Theory]
    [InlineData("appsettings.Development.json")]
    [InlineData("appsettings.Production.json")]
    public void ShippedConfiguration_NeverUsesWildcardOrigin(string fileName)
    {
        var path = Path.Combine(AppContext.BaseDirectory, "conf", fileName);
        using var document = JsonDocument.Parse(File.ReadAllText(path));
        var origins = document.RootElement.GetProperty("AllowedOrigins")
            .EnumerateArray()
            .Select(o => o.GetString())
            .ToArray();

        Assert.NotEmpty(origins);
        Assert.DoesNotContain("*", origins);
    }
}
