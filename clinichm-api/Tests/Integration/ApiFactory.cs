using System;
using System.Linq;
using clinichm_api.Data;
using clinichm_api.Models;
using clinichm_api.Utils;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace clinichm_api.Tests.Integration;

/// <summary>
/// Arranca la API real en memoria para las pruebas de integración (T0.6).
/// Cada instancia usa su propia base InMemory para no compartir estado entre clases
/// de prueba. El entorno se fuerza a Development para que la cookie se emita sin
/// la restricción Secure que rompería el HttpClient sobre http.
/// </summary>
public class ApiFactory : WebApplicationFactory<Program>
{
    /// <summary>Secreto HMAC conocido por las pruebas del webhook (ADR-001 §12.10).</summary>
    public const string AppSecret = "test-app-secret";

    private readonly string _databaseName = $"clinichm-test-{Guid.NewGuid():N}";
    private readonly InMemoryDatabaseRoot _databaseRoot = new();

    static ApiFactory()
    {
        // Program construye su configuración a partir de variables de entorno.
        Environment.SetEnvironmentVariable("ASPNETCORE_ENVIRONMENT", "Development");
        Environment.SetEnvironmentVariable("Database__Provider", "InMemory");
        Environment.SetEnvironmentVariable("WhatsAppApi__AppSecret", AppSecret);
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<AppDbContext>();
            services.RemoveAll<DbContextOptions<AppDbContext>>();
            services.AddDbContext<AppDbContext>(options =>
                options.UseInMemoryDatabase(_databaseName, _databaseRoot));
        });
    }

    /// <summary>
    /// Asegura el esquema y crea un usuario con contraseña BCrypt conocida. Idempotente
    /// por nombre de usuario para poder llamarlo desde cualquier prueba.
    /// </summary>
    public void SeedUser(string userName, string password, int rolId, bool activo = true)
    {
        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        db.Database.EnsureCreated();

        if (db.Usuario.Any(u => u.UserName == userName))
        {
            return;
        }

        db.Usuario.Add(new Usuario
        {
            UserName = userName,
            Nombre = "Test",
            Apellido = "User",
            PasswordHash = PasswordHasher.Hash(password),
            SecurityStamp = Guid.NewGuid().ToString(),
            Activo = activo,
            RolId = rolId,
            Celular = "1100000000",
            SucursalID = 1
        });
        db.SaveChanges();
    }
}
