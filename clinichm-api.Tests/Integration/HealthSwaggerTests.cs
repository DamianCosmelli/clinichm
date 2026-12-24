using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Json;
using System.Text.Json;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace clinichm_api.Tests.Integration;

/// <summary>
/// S6: /api/health responde un objeto (sin doble serialización) y Swagger declara la cookie de
/// sesión y el login para poder probar endpoints protegidos.
/// </summary>
public class HealthSwaggerTests : IClassFixture<ApiFactory>
{
    private const string Password = "Abcdefgh1234";
    private readonly ApiFactory _factory;

    public HealthSwaggerTests(ApiFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Health_ReturnsObjectWithStatusAndNoChecks()
    {
        using var client = _factory.CreateClient();
        using var response = await client.GetAsync("/api/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(JsonValueKind.Object, body.RootElement.ValueKind);
        Assert.Equal("Healthy", body.RootElement.GetProperty("status").GetString());
        Assert.False(body.RootElement.TryGetProperty("checks", out _));
    }

    [Fact]
    public async Task HealthDetails_ReturnsJsonObjectWithStatusAndChecks()
    {
        const string user = "health-details-admin";
        _factory.SeedUser(user, Password, rolId: 1);
        using var client = _factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false,
            HandleCookies = true
        });
        var login = await client.PostAsJsonAsync(
            "/api/auth/login", new { userName = user, password = Password });
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);

        using var response = await client.GetAsync("/api/health/details");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("application/json", response.Content.Headers.ContentType?.MediaType);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(JsonValueKind.Object, body.RootElement.ValueKind);
        Assert.Equal("Healthy", body.RootElement.GetProperty("status").GetString());
        var checks = body.RootElement.GetProperty("checks");
        Assert.Equal(JsonValueKind.Array, checks.ValueKind);
        Assert.Contains(checks.EnumerateArray(), c => c.GetProperty("name").GetString() == "Service");
    }

    [Fact]
    public async Task Swagger_DeclaresSessionCookieSchemeAndLogin()
    {
        using var client = _factory.CreateClient();
        using var response = await client.GetAsync("/swagger/v1/swagger.json");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var root = document.RootElement;

        var scheme = root.GetProperty("components")
            .GetProperty("securitySchemes")
            .GetProperty("cookieAuth");
        Assert.Equal("apiKey", scheme.GetProperty("type").GetString());
        Assert.Equal("cookie", scheme.GetProperty("in").GetString());
        Assert.Equal("clinichm.dev", scheme.GetProperty("name").GetString());

        Assert.Contains(
            root.GetProperty("security").EnumerateArray(),
            requirement => requirement.TryGetProperty("cookieAuth", out _));
        Assert.True(root.GetProperty("paths").TryGetProperty("/api/auth/login", out _));

        using var ui = await client.GetAsync("/swagger/index.html");
        Assert.Equal(HttpStatusCode.OK, ui.StatusCode);
    }
}
