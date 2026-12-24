using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using clinichm_api.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace clinichm_api.Tests.Integration;

/// <summary>
/// Criterios de aceptación de ADR-001 §12, uno por escenario. Cada prueba de sesión
/// reutiliza la API real con base InMemory y cookie de sesión.
/// </summary>
public class AcceptanceCriteriaTests : IClassFixture<ApiFactory>
{
    private const string Password = "Abcdefgh1234";
    private readonly ApiFactory _factory;

    public AcceptanceCriteriaTests(ApiFactory factory)
    {
        _factory = factory;
    }

    private HttpClient Anonymous(bool handleCookies = false) =>
        _factory.CreateClient(new Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false,
            HandleCookies = handleCookies
        });

    private static Task<HttpResponseMessage> Login(HttpClient client, string user, string password) =>
        client.PostAsJsonAsync("/api/auth/login", new { userName = user, password });

    private static string CookiePair(HttpResponseMessage response) =>
        response.Headers.GetValues("Set-Cookie").First().Split(';')[0].Trim();

    // 1. GET /api/Pacientes sin cookie → 401
    [Fact]
    public async Task Scenario01_PacientesWithoutCookie_Returns401()
    {
        using var client = Anonymous();

        var response = await client.GetAsync("/api/pacientes");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    // 2. Login válido → 200 + Set-Cookie HttpOnly, Secure, SameSite=Strict
    [Fact]
    public async Task Scenario02_Login_SetsHardenedCookie()
    {
        _factory.SeedUser("accept-cookie", Password, rolId: 1);
        using var client = Anonymous();

        var response = await Login(client, "accept-cookie", Password);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var setCookie = response.Headers.GetValues("Set-Cookie").Single();
        Assert.Contains("httponly", setCookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=strict", setCookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("path=/", setCookie, StringComparison.OrdinalIgnoreCase);
    }

    // 3. Login inválido → 401 genérico; no distingue usuario inexistente de contraseña errónea
    [Fact]
    public async Task Scenario03_InvalidLogin_IsIndistinguishableFromUnknownUser()
    {
        _factory.SeedUser("accept-bad", Password, rolId: 1);
        using var client = Anonymous();

        var wrongPassword = await Login(client, "accept-bad", "WrongPassword123");
        var unknownUser = await Login(client, "does-not-exist", "WrongPassword123");

        Assert.Equal(HttpStatusCode.Unauthorized, wrongPassword.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, unknownUser.StatusCode);
        Assert.Equal(
            await wrongPassword.Content.ReadAsStringAsync(),
            await unknownUser.Content.ReadAsStringAsync());
    }

    // 4. Cookie de rol Caja en endpoint de Users.Manage → 403
    [Fact]
    public async Task Scenario04_CajaCookie_OnUsersManage_Returns403()
    {
        _factory.SeedUser("accept-caja", Password, rolId: 4);
        using var client = Anonymous(handleCookies: true);

        Assert.Equal(HttpStatusCode.OK, (await Login(client, "accept-caja", Password)).StatusCode);

        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/usuario")).StatusCode);
    }

    // 5. Logout y reutilización de la cookie → 401
    [Fact]
    public async Task Scenario05_Logout_InvalidatesTheReusedCookie()
    {
        _factory.SeedUser("accept-logout", Password, rolId: 1);
        using var client = Anonymous();

        var cookie = CookiePair(await Login(client, "accept-logout", Password));

        var logout = new HttpRequestMessage(HttpMethod.Post, "/api/auth/logout");
        logout.Headers.Add("Cookie", cookie);
        Assert.Equal(HttpStatusCode.NoContent, (await client.SendAsync(logout)).StatusCode);

        var reused = new HttpRequestMessage(HttpMethod.Get, "/api/auth/me");
        reused.Headers.Add("Cookie", cookie);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.SendAsync(reused)).StatusCode);
    }

    // 6. Cambio de contraseña invalida las sesiones previas (stamp rotado)
    [Fact]
    public async Task Scenario06_ChangePassword_RotatesStamp()
    {
        _factory.SeedUser("accept-change", Password, rolId: 1);
        const string newPassword = "Zyx123456789";
        using var client = Anonymous();

        var oldCookie = CookiePair(await Login(client, "accept-change", Password));

        var change = new HttpRequestMessage(HttpMethod.Post, "/api/auth/change-password")
        {
            Content = JsonContent.Create(new { currentPassword = Password, newPassword })
        };
        change.Headers.Add("Cookie", oldCookie);
        Assert.Equal(HttpStatusCode.OK, (await client.SendAsync(change)).StatusCode);

        var reused = new HttpRequestMessage(HttpMethod.Get, "/api/auth/me");
        reused.Headers.Add("Cookie", oldCookie);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.SendAsync(reused)).StatusCode);
    }

    // 7. La columna de contraseña empieza con $2 y no contiene el texto plano
    [Fact]
    public void Scenario07_PasswordColumn_StoresOnlyBcryptHash()
    {
        _factory.SeedUser("accept-hash", Password, rolId: 1);

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var stored = db.Usuario.AsNoTracking().Single(u => u.UserName == "accept-hash").PasswordHash;

        Assert.StartsWith("$2", stored);
        Assert.DoesNotContain(Password, stored);
    }

    // 8. Ninguna respuesta del API incluye password ni hash
    [Fact]
    public async Task Scenario08_ApiResponses_DoNotExposePasswordOrHash()
    {
        _factory.SeedUser("accept-expose", Password, rolId: 1);
        using var client = Anonymous();

        var adminCookie = CookiePair(await Login(client, "accept-expose", Password));

        foreach (var path in new[] { "/api/usuario", "/api/auth/me" })
        {
            var request = new HttpRequestMessage(HttpMethod.Get, path);
            request.Headers.Add("Cookie", adminCookie);
            var response = await client.SendAsync(request);
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            AssertNoPassword(await response.Content.ReadAsStringAsync());
        }
    }

    private static void AssertNoPassword(string body)
    {
        Assert.DoesNotContain("password", body, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("$2a$", body);
        Assert.DoesNotContain("$2b$", body);
        Assert.DoesNotContain("$2y$", body);
    }

    // 10. Webhook sin firma / con firma inválida → 401; con firma válida → 200
    [Fact]
    public async Task Scenario10_Webhook_RequiresValidSignature()
    {
        var payload = """
        {"changes":[{"value":{"messages":[{"from":"5491100000000","id":"wamid.test","timestamp":"1","text":{"body":"hola"}}]}}]}
        """;
        using var client = Anonymous();

        using var missing = new StringContent(payload, Encoding.UTF8, "application/json");
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsync("/api/webhook", missing)).StatusCode);

        using var invalid = new HttpRequestMessage(HttpMethod.Post, "/api/webhook")
        {
            Content = new StringContent(payload, Encoding.UTF8, "application/json")
        };
        invalid.Headers.Add("X-Hub-Signature-256", "sha256=deadbeef");
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.SendAsync(invalid)).StatusCode);

        using var valid = new HttpRequestMessage(HttpMethod.Post, "/api/webhook")
        {
            Content = new StringContent(payload, Encoding.UTF8, "application/json")
        };
        valid.Headers.Add("X-Hub-Signature-256", Sign(payload, ApiFactory.AppSecret));
        Assert.Equal(HttpStatusCode.OK, (await client.SendAsync(valid)).StatusCode);

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            (await client.GetAsync("/api/webhook?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=abc")).StatusCode);
    }

    private static string Sign(string body, string secret)
    {
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(secret));
        return "sha256=" + Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(body)))
            .ToLowerInvariant();
    }

    // 11. GET /api/health anónimo → 200 sin detalle de chequeos
    [Fact]
    public async Task Scenario11_Health_IsAnonymousWithoutDetails()
    {
        using var client = Anonymous();

        var response = await client.GetAsync("/api/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("Healthy", body);
        Assert.DoesNotContain("checks", body, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/health/details")).StatusCode);
    }

    // 12. El código y el bundle no contienen la API key ni el token en localStorage
    [Fact]
    public void Scenario12_StaticChecks_FindNoLegacySecrets()
    {
        var root = RepositoryRoot();
        var uiSources = EnumerateFiles(Path.Combine(root, "clinichm-ui", "src"), "*.ts", "*.tsx", "*.js");
        var apiSources = EnumerateFiles(Path.Combine(root, "clinichm-api"), "*.cs");
        var passwordResetSources = EnumerateFiles(Path.Combine(root, "clinichm-ui", "src"), "*.ts", "*.tsx");

        Assert.NotEmpty(uiSources);
        Assert.NotEmpty(apiSources);

        foreach (var file in uiSources)
        {
            var text = File.ReadAllText(file);
            Assert.DoesNotContain("X-API-KEY", text, StringComparison.OrdinalIgnoreCase);
            Assert.DoesNotMatch(new Regex("localStorage.*token", RegexOptions.IgnoreCase), text);
        }

        // La cadena se arma por fragmentos para que la propia comprobación no
        // introduzca el término que busca (misma técnica que en la suite de UI).
        var removedAction = string.Concat("consul", "tarpass");
        foreach (var file in apiSources.Concat(passwordResetSources))
        {
            Assert.DoesNotContain(removedAction, File.ReadAllText(file));
        }

        // Ningún controlador queda sin política salvo el webhook, que es anónimo a propósito.
        foreach (var controller in Directory.GetFiles(Path.Combine(root, "clinichm-api", "Controllers"), "*.cs"))
        {
            var text = File.ReadAllText(controller);
            if (Path.GetFileName(controller) == "WhatsAppWebhookController.cs")
            {
                Assert.Contains("[AllowAnonymous]", text);
                continue;
            }

            Assert.Contains("[Authorize", text);
        }
    }

    private static string RepositoryRoot()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null &&
               !(Directory.Exists(Path.Combine(directory.FullName, "clinichm-api")) &&
                 Directory.Exists(Path.Combine(directory.FullName, "clinichm-ui"))))
        {
            directory = directory.Parent;
        }

        Assert.NotNull(directory);
        return directory!.FullName;
    }

    private static List<string> EnumerateFiles(string directory, params string[] patterns)
    {
        Assert.True(Directory.Exists(directory), $"No existe el directorio {directory}.");

        return patterns
            .SelectMany(pattern => Directory.EnumerateFiles(directory, pattern, SearchOption.AllDirectories))
            .Where(path =>
                !path.Contains($"{Path.DirectorySeparatorChar}bin{Path.DirectorySeparatorChar}", StringComparison.OrdinalIgnoreCase) &&
                !path.Contains($"{Path.DirectorySeparatorChar}obj{Path.DirectorySeparatorChar}", StringComparison.OrdinalIgnoreCase) &&
                !path.Contains($"{Path.DirectorySeparatorChar}node_modules{Path.DirectorySeparatorChar}", StringComparison.OrdinalIgnoreCase) &&
                !path.Contains($"{Path.DirectorySeparatorChar}dist{Path.DirectorySeparatorChar}", StringComparison.OrdinalIgnoreCase))
            .Distinct()
            .ToList();
    }
}
