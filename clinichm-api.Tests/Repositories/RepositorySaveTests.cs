using System;
using System.Threading.Tasks;
using clinichm_api.Data;
using clinichm_api.Models;
using clinichm_api.Repositories;
using clinichm_api.Tests.Support;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace clinichm_api.Tests.Repositories;

/// <summary>
/// S2 — ninguna operación del repositorio confirma por su cuenta: el cambio se hace visible cuando
/// la unidad de trabajo lo confirma, y una transacción sin confirmar deja la base como estaba.
/// </summary>
public class RepositorySaveTests
{
    private static DbContextOptions<AppDbContext> InMemoryOptions() =>
        new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase($"repository-save-{Guid.NewGuid()}")
            .Options;

    private static CierreCaja NuevoCierre(int sucursal = 1) => new()
    {
        FechaHora = new DateTime(2026, 1, 15, 10, 0, 0),
        IdSucursal = sucursal
    };

    [Fact]
    public async Task AddAsync_DoesNotPersistUntilSaveAsync()
    {
        var options = InMemoryOptions();
        await using var writer = new AppDbContext(options);
        var repository = new Repository<CierreCaja>(writer);

        await repository.AddAsync(NuevoCierre());

        // Otro contexto sobre la misma base: si el repositorio hubiera confirmado, ya lo vería.
        await using (var reader = new AppDbContext(options))
        {
            Assert.Equal(0, await reader.CierreCaja.CountAsync());
        }

        await repository.SaveAsync();

        await using (var reader = new AppDbContext(options))
        {
            Assert.Equal(1, await reader.CierreCaja.CountAsync());
        }
    }

    [Fact]
    public async Task UpdateAsync_DoesNotPersistUntilSaveAsync()
    {
        var options = InMemoryOptions();
        await using var writer = new AppDbContext(options);
        var repository = new Repository<CierreCaja>(writer);

        var cierre = NuevoCierre();
        await repository.AddAsync(cierre);
        await repository.SaveAsync();

        cierre.MontoEfectivo = 1500;
        await repository.UpdateAsync(cierre);

        await using (var reader = new AppDbContext(options))
        {
            Assert.Equal(0m, (await reader.CierreCaja.SingleAsync()).MontoEfectivo);
        }

        await repository.SaveAsync();

        await using (var reader = new AppDbContext(options))
        {
            Assert.Equal(1500m, (await reader.CierreCaja.SingleAsync()).MontoEfectivo);
        }
    }

    [Fact]
    public async Task DeleteAsync_DoesNotPersistUntilSaveAsync()
    {
        var options = InMemoryOptions();
        await using var writer = new AppDbContext(options);
        var repository = new Repository<CierreCaja>(writer);

        var cierre = NuevoCierre();
        await repository.AddAsync(cierre);
        await repository.SaveAsync();
        var id = cierre.Id;

        await repository.DeleteAsync(id);

        await using (var reader = new AppDbContext(options))
        {
            Assert.Equal(1, await reader.CierreCaja.CountAsync());
        }

        await repository.SaveAsync();

        await using (var reader = new AppDbContext(options))
        {
            Assert.Equal(0, await reader.CierreCaja.CountAsync());
        }
    }

    [Fact]
    public async Task SaveAsync_ConfirmsEveryPendingChangeInOneRoundTrip()
    {
        var options = InMemoryOptions();
        await using var writer = new AppDbContext(options);
        var repository = new Repository<CierreCaja>(writer);

        await repository.AddAsync(NuevoCierre(1));
        await repository.AddAsync(NuevoCierre(2));

        Assert.Equal(2, await repository.SaveAsync());

        await using var reader = new AppDbContext(options);
        Assert.Equal(2, await reader.CierreCaja.CountAsync());
    }

    [Fact]
    public async Task TransactionWithoutCommit_RollsBackTheSavedChanges()
    {
        using var database = new SqliteTestDatabase();

        await using (var context = database.CreateContext())
        {
            var repository = new Repository<CierreCaja>(context);
            await using var transaction = await repository.BeginTransactionAsync();

            await repository.AddAsync(NuevoCierre());
            await repository.SaveAsync();
            // Sin Commit: al liberar la transacción, el motor deshace lo escrito.
        }

        await using var reader = database.CreateContext();
        Assert.Equal(0, await reader.CierreCaja.CountAsync());
    }

    [Fact]
    public async Task TransactionWithCommit_PersistsTheChanges()
    {
        using var database = new SqliteTestDatabase();

        await using (var context = database.CreateContext())
        {
            var repository = new Repository<CierreCaja>(context);
            await using var transaction = await repository.BeginTransactionAsync();

            await repository.AddAsync(NuevoCierre());
            await repository.SaveAsync();
            await transaction!.CommitAsync();
        }

        await using var reader = database.CreateContext();
        Assert.Equal(1, await reader.CierreCaja.CountAsync());
    }
}
