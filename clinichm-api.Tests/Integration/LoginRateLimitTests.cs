using System.Net;
using System.Net.Http;
using System.Net.Http.Json;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace clinichm_api.Tests.Integration;

/// <summary>
/// Escenario 9 de ADR-001 §12: seis intentos fallidos en un minuto devuelven 429.
/// Usa su propia instancia de la API para que el contador de intentos no se comparta
/// con las demás pruebas de aceptación.
/// </summary>
public class LoginRateLimitTests : IClassFixture<ApiFactory>
{
    private const string Password = "Abcdefgh1234";
    private readonly ApiFactory _factory;

    public LoginRateLimitTests(ApiFactory factory)
    {
        _factory = factory;
    }

    private HttpClient Anonymous() =>
        _factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false,
            HandleCookies = false
        });

    private static Task<HttpResponseMessage> Login(HttpClient client, string user, string password) =>
        client.PostAsJsonAsync("/api/auth/login", new { userName = user, password });

    [Fact]
    public async Task Scenario09_SixFailedLoginsInAMinute_Return429()
    {
        _factory.SeedUser("rate-limit", Password, rolId: 1);
        using var client = Anonymous();

        for (var attempt = 1; attempt <= 5; attempt++)
        {
            var failed = await Login(client, "rate-limit", "WrongPassword123");
            Assert.Equal(HttpStatusCode.Unauthorized, failed.StatusCode);
        }

        // El sexto intento ni siquiera evalúa credenciales: la ventana ya está cerrada.
        var blocked = await Login(client, "rate-limit", Password);
        Assert.Equal(HttpStatusCode.TooManyRequests, blocked.StatusCode);
    }
}

/// <summary>
/// Fábrica en entorno Production para observar la política real de la cookie:
/// prefijo <c>__Host-</c> y <c>Secure</c> (escenario 2 de ADR-001 §12).
/// </summary>
public sealed class ProductionApiFactory : ApiFactory
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        base.ConfigureWebHost(builder);
        builder.UseEnvironment("Production");
    }
}

public class ProductionCookieTests : IClassFixture<ProductionApiFactory>
{
    private const string Password = "Abcdefgh1234";
    private readonly ProductionApiFactory _factory;

    public ProductionCookieTests(ProductionApiFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Scenario02_ProductionCookie_IsHostPrefixedAndSecure()
    {
        _factory.SeedUser("prod-cookie", Password, rolId: 1);
        using var client = _factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false,
            HandleCookies = false
        });

        var response = await client.PostAsJsonAsync(
            "/api/auth/login", new { userName = "prod-cookie", password = Password });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var setCookie = response.Headers.GetValues("Set-Cookie").Single();
        Assert.Contains("__Host-clinichm=", setCookie);
        Assert.Contains("secure", setCookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("httponly", setCookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=strict", setCookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("path=/", setCookie, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("domain=", setCookie, StringComparison.OrdinalIgnoreCase);
    }
}
