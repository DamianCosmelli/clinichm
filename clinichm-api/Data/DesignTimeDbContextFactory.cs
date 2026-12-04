using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace clinichm_api.Data;

/// <summary>
/// Permite generar migraciones con <c>dotnet ef</c> sin una base de datos viva ni
/// variables de entorno de producción. El runtime sigue usando la cadena de conexión
/// real desde Program.cs; esto solo aplica en tiempo de diseño.
/// </summary>
public class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<AppDbContext>
{
    private const string FallbackConnectionString =
        "Server=localhost;Port=3306;Database=clinichmdb;User=root;Password=root;";

    public AppDbContext CreateDbContext(string[] args)
    {
        var connectionString =
            Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection")
            ?? FallbackConnectionString;

        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseMySql(connectionString, new MySqlServerVersion(new Version(8, 0, 30)))
            .Options;

        return new AppDbContext(options);
    }
}
