using System;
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
/// Escenarios de sesión de T0.6 (ADR-001 §9): autenticación por cookie, autorización
/// por capacidad por defecto y revocación por rotación de stamp.
/// </summary>
public class AuthSessionTests : IClassFixture<ApiFactory>
{
    private const string ValidPassword = "Abcdefgh1234";
    private readonly ApiFactory _factory;

    public AuthSessionTests(ApiFactory factory)
    {
        _factory = factory;
    }

    private HttpClient Anonymous(bool handleCookies = false) =>
        _factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false,
            HandleCookies = handleCookies
        });

    private static async Task<HttpResponseMessage> Login(HttpClient client, string user, string password) =>
        await client.PostAsJsonAsync("/api/auth/login", new { userName = user, password });

    private static string CookiePair(HttpResponseMessage response)
    {
        var setCookie = response.Headers.GetValues("Set-Cookie").First();
        return setCookie.Split(';')[0].Trim();
    }

    [Fact]
    public async Task ProtectedEndpoint_WithoutCookie_Returns401()
    {
        using var client = Anonymous();

        var response = await client.GetAsync("/api/usuario");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Me_WithoutCookie_Returns401()
    {
        using var client = Anonymous();

        var response = await client.GetAsync("/api/auth/me");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Login_WithValidCredentials_SetsHardenedCookieAndReturnsPermissions()
    {
        _factory.SeedUser("admin-login", ValidPassword, rolId: 1);
        using var client = Anonymous();

        var response = await Login(client, "admin-login", ValidPassword);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var setCookie = response.Headers.GetValues("Set-Cookie").Single();
        Assert.Contains("clinichm.dev=", setCookie);
        Assert.Contains("httponly", setCookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=strict", setCookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("path=/", setCookie, StringComparison.OrdinalIgnoreCase);

        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Admin", body.GetProperty("role").GetString());
        // La UI muestra el nombre de la sucursal; /api/Sucursales exige Catalog.Manage,
        // así que el dato viaja con la sesión.
        Assert.Equal("Flores", body.GetProperty("sucursal").GetString());
        var permissions = body.GetProperty("permissions")
            .EnumerateArray()
            .Select(entry => entry.GetString())
            .ToList();
        Assert.Contains("Users.Manage", permissions);
        Assert.Contains("Admin.Health", permissions);
    }

    [Fact]
    public async Task Login_WithWrongPassword_Returns401_WithoutCookie()
    {
        _factory.SeedUser("admin-bad", ValidPassword, rolId: 1);
        using var client = Anonymous();

        var response = await Login(client, "admin-bad", "WrongPassword123");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.False(response.Headers.Contains("Set-Cookie"));
    }

    [Fact]
    public async Task Login_WithInactiveUser_Returns401()
    {
        _factory.SeedUser("inactive-user", ValidPassword, rolId: 1, activo: false);
        using var client = Anonymous();

        var response = await Login(client, "inactive-user", ValidPassword);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Admin_CanReadHealthDetails_WhileCajaGetsForbidden()
    {
        _factory.SeedUser("admin-authz", ValidPassword, rolId: 1);
        _factory.SeedUser("caja-authz", ValidPassword, rolId: 4);

        using (var admin = Anonymous(handleCookies: true))
        {
            Assert.Equal(HttpStatusCode.OK, (await Login(admin, "admin-authz", ValidPassword)).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync("/api/health/details")).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync("/api/usuario")).StatusCode);
        }

        using (var caja = Anonymous(handleCookies: true))
        {
            Assert.Equal(HttpStatusCode.OK, (await Login(caja, "caja-authz", ValidPassword)).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await caja.GetAsync("/api/health/details")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await caja.GetAsync("/api/usuario")).StatusCode);
        }
    }

    [Fact]
    public async Task Logout_InvalidatesTheReusedCookie()
    {
        _factory.SeedUser("logout-user", ValidPassword, rolId: 1);
        using var client = Anonymous();

        var login = await Login(client, "logout-user", ValidPassword);
        var cookie = CookiePair(login);

        var firstProbe = new HttpRequestMessage(HttpMethod.Get, "/api/auth/me");
        firstProbe.Headers.Add("Cookie", cookie);
        Assert.Equal(HttpStatusCode.OK, (await client.SendAsync(firstProbe)).StatusCode);

        var logout = new HttpRequestMessage(HttpMethod.Post, "/api/auth/logout");
        logout.Headers.Add("Cookie", cookie);
        Assert.Equal(HttpStatusCode.NoContent, (await client.SendAsync(logout)).StatusCode);

        var reused = new HttpRequestMessage(HttpMethod.Get, "/api/auth/me");
        reused.Headers.Add("Cookie", cookie);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.SendAsync(reused)).StatusCode);
    }

    [Fact]
    public async Task ChangePassword_RotatesStamp_AndReplacesPassword()
    {
        _factory.SeedUser("change-user", ValidPassword, rolId: 1);
        const string newPassword = "Zyx123456789";
        using var client = Anonymous();

        var login = await Login(client, "change-user", ValidPassword);
        var oldCookie = CookiePair(login);

        var change = new HttpRequestMessage(HttpMethod.Post, "/api/auth/change-password")
        {
            Content = JsonContent.Create(new { currentPassword = ValidPassword, newPassword })
        };
        change.Headers.Add("Cookie", oldCookie);
        Assert.Equal(HttpStatusCode.OK, (await client.SendAsync(change)).StatusCode);

        var reused = new HttpRequestMessage(HttpMethod.Get, "/api/auth/me");
        reused.Headers.Add("Cookie", oldCookie);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.SendAsync(reused)).StatusCode);

        Assert.Equal(HttpStatusCode.Unauthorized, (await Login(client, "change-user", ValidPassword)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await Login(client, "change-user", newPassword)).StatusCode);
    }

    [Fact]
    public async Task HealthAndWebhook_AreReachableWithoutSession()
    {
        using var client = Anonymous();

        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/health")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/health/details")).StatusCode);

        var webhook = await client.GetAsync(
            "/api/webhook?hub.mode=subscribe&hub.verify_token=YOUR_VERIFY_TOKEN&hub.challenge=abc123");
        Assert.Equal(HttpStatusCode.OK, webhook.StatusCode);
        Assert.Equal("abc123", await webhook.Content.ReadAsStringAsync());
    }
}
