using System;
using clinichm_api.Data;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace clinichm_api.Tests.Support;

/// <summary>
/// Base SQLite en memoria para las pruebas que necesitan transacciones reales. El proveedor
/// InMemory no las soporta: lanza <see cref="InvalidOperationException"/> al abrir una.
/// </summary>
public sealed class SqliteTestDatabase : IDisposable
{
    private readonly SqliteConnection _connection;

    public SqliteTestDatabase()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();
        Options = new DbContextOptionsBuilder<AppDbContext>().UseSqlite(_connection).Options;

        using var context = CreateContext();
        context.Database.EnsureCreated();
    }

    public DbContextOptions<AppDbContext> Options { get; }

    public AppDbContext CreateContext() => new(Options);

    public void Dispose()
    {
        _connection.Close();
        _connection.Dispose();
    }
}
