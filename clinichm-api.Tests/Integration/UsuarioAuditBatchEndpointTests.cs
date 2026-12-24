using System;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Json;
using System.Text.Json;
using System.Threading.Tasks;
using clinichm_api.Data;
using clinichm_api.Models;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace clinichm_api.Tests.Integration;

/// <summary>
/// S7 / M-FE-04: la pantalla de Usuarios resuelve las auditorías en una sola petición.
/// La prueba cubre la ruta literal, el binding del listado repetido en la query, la
/// autorización por política y la forma de la respuesta.
/// </summary>
public class UsuarioAuditBatchEndpointTests : IClassFixture<ApiFactory>
{
    private const string Password = "Abcdefgh1234";
    private readonly ApiFactory _factory;

    public UsuarioAuditBatchEndpointTests(ApiFactory factory)
    {
        _factory = factory;
    }

    private HttpClient Client(bool handleCookies) =>
        _factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false,
            HandleCookies = handleCookies
        });

    private const int FirstUser = 101;
    private const int SecondUser = 102;
    private const int ThirdUser = 103;

    private void SeedAudits()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        db.Database.EnsureCreated();

        // El login también escribe una auditoría, así que el guard mira solo las filas del lote
        // y los usuarios sembrados no colisionan con el usuario de la sesión.
        if (db.UsuarioAudit.Any(auditoria => auditoria.UsuarioId == FirstUser))
        {
            return;
        }

        db.UsuarioAudit.AddRange(
            new UsuarioAudit{LoginTime=DateTime.UtcNow.AddDays(-2), LogoutTime=DateTime.UtcNow.AddDays(-2), Ip="10.0.0.1", Navegador="FireFox", UsuarioId=FirstUser},
            new UsuarioAudit{LoginTime=DateTime.UtcNow.AddDays(-1), LogoutTime=DateTime.UtcNow.AddDays(-1), Ip="10.0.0.2", Navegador="FireFox", UsuarioId=SecondUser},
            new UsuarioAudit{LoginTime=DateTime.UtcNow.AddDays(-3), LogoutTime=DateTime.UtcNow.AddDays(-3), Ip="10.0.0.3", Navegador="FireFox", UsuarioId=ThirdUser},
            new UsuarioAudit{LoginTime=DateTime.UtcNow.AddDays(-2), LogoutTime=DateTime.UtcNow.AddDays(-2), Ip="10.0.0.3", Navegador="FireFox", UsuarioId=ThirdUser},
            new UsuarioAudit{LoginTime=DateTime.UtcNow, LogoutTime=null, Ip="10.0.0.3", Navegador="FireFox", UsuarioId=ThirdUser}
        );
        db.SaveChanges();
    }

    /// <summary>Id de la sesión más reciente de cada usuario del lote, leído de la base.</summary>
    private Dictionary<int, int> LatestSessionIds()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        return db.UsuarioAudit
            .Where(auditoria =>
                auditoria.UsuarioId == FirstUser ||
                auditoria.UsuarioId == SecondUser ||
                auditoria.UsuarioId == ThirdUser)
            .Select(auditoria => new { auditoria.UsuarioId, auditoria.Id })
            .ToList()
            .GroupBy(fila => fila.UsuarioId)
            .ToDictionary(grupo => grupo.Key, grupo => grupo.Max(fila => fila.Id));
    }

    [Fact]
    public async Task WithoutSession_Returns401()
    {
        using var client = Client(handleCookies: false);

        var response = await client.GetAsync("/api/UsuarioAudit/sessions?userIds=1");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task WithSession_ReturnsOneRowPerUserFromOneBatchQuery()
    {
        _factory.SeedUser("audit-batch", Password, rolId: 1);
        SeedAudits();
        using var client = Client(handleCookies: true);

        var login = await client.PostAsJsonAsync("/api/auth/login", new { userName = "audit-batch", password = Password });
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);

        var response = await client.GetAsync(
            $"/api/UsuarioAudit/sessions?userIds={FirstUser}&userIds={SecondUser}&userIds={ThirdUser}");

        Assert.True(
            response.StatusCode == HttpStatusCode.OK,
            $"{(int)response.StatusCode} {response.StatusCode}: {await response.Content.ReadAsStringAsync()}");
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var rows = body.RootElement.EnumerateArray().ToList();
        var expectedIds = LatestSessionIds();

        Assert.Equal(3, rows.Count);
        Assert.Equal(3, expectedIds.Count);
        foreach (var row in rows)
        {
            var usuarioId = row.GetProperty("usuarioId").GetInt32();
            Assert.Equal(expectedIds[usuarioId], row.GetProperty("id").GetInt32());
        }
        Assert.Equal("Activa", rows.Single(row => row.GetProperty("usuarioId").GetInt32() == ThirdUser).GetProperty("sesion").GetString());
    }

    [Fact]
    public async Task WithSession_WithoutIds_Returns400()
    {
        _factory.SeedUser("audit-batch-empty", Password, rolId: 1);
        using var client = Client(handleCookies: true);

        var login = await client.PostAsJsonAsync("/api/auth/login", new { userName = "audit-batch-empty", password = Password });
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);

        var response = await client.GetAsync("/api/UsuarioAudit/sessions");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }
}
