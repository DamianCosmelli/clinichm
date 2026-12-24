using System;
using System.Linq;
using System.Threading.Tasks;
using clinichm_api.Data;
using clinichm_api.Models;
using clinichm_api.Repositories;
using clinichm_api.Services;
using clinichm_api.Services.Implements;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace clinichm_api.Tests;

/// <summary>
/// S1 — Turnos y AuditStock tenían el mismo listado sin techo que Pacientes y MovimientoCaja:
/// devolvían la tabla completa desde el repositorio. Ahora pagan siempre y ordenan de forma
/// determinista; el único filtro que el código pedía (turnos por paciente) se resuelve en el
/// servidor.
/// </summary>
public class TurnosAuditPaginationTests
{
    private static AppDbContext NewContext() => new(
        new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options);

    private static TurnoServices NewTurnoService(AppDbContext context) =>
        new(new Repository<Turnos>(context), new TurnoRepository(context), context);

    private static AuditStockService NewAuditService(AppDbContext context) =>
        new(new Repository<AuditStock>(context));

    private static Turnos Turno(int id, int pacienteId, DateTime fechaHora) => new()
    {
        Id = id,
        MedicoId = 1,
        SucursalId = 1,
        PacienteId = pacienteId,
        TratamientoId = 1,
        UsuarioRegistroId = 1,
        FechaHora = fechaHora
    };

    private static AuditStock Audit(int id, DateTime fecha, string tipo) => new()
    {
        Id = id,
        Fecha = fecha,
        IdRegistro = id,
        CantPrevia = 10,
        CantNueva = 8,
        TipoMovimiento = tipo,
        UsuarioId = 1
    };

    [Fact]
    public async Task Turnos_GetPagedAsync_ReturnsOnePageAndTheTotalNewestFirst()
    {
        using var context = NewContext();
        var baseFecha = new DateTime(2026, 12, 10, 9, 0, 0);

        for (var i = 1; i <= 30; i++)
        {
            context.Turnos.Add(Turno(i, pacienteId: 1, baseFecha.AddHours(i)));
        }

        await context.SaveChangesAsync();

        var result = await NewTurnoService(context).GetPagedAsync(page: 2, pageSize: 10, pacienteId: null);

        Assert.Equal(30, result.Total);
        Assert.Equal(2, result.Page);
        Assert.Equal(10, result.PageSize);
        Assert.Equal(10, result.Items.Count);
        // Descendente: la página 2 es 20..11.
        Assert.Equal(20, result.Items.First().Id);
        Assert.Equal(11, result.Items.Last().Id);
    }

    [Fact]
    public async Task Turnos_GetPagedAsync_PatientFilterRunsOnTheServer()
    {
        using var context = NewContext();
        var baseFecha = new DateTime(2026, 12, 10, 9, 0, 0);

        context.Turnos.AddRange(
            Turno(1, pacienteId: 1, baseFecha.AddHours(1)),
            Turno(2, pacienteId: 1, baseFecha.AddHours(2)),
            Turno(3, pacienteId: 2, baseFecha.AddHours(3)));
        await context.SaveChangesAsync();

        var result = await NewTurnoService(context).GetPagedAsync(page: 1, pageSize: 10, pacienteId: 1);

        Assert.Equal(2, result.Total);
        Assert.All(result.Items, t => Assert.Equal(1, t.PacienteId));
        Assert.Equal(2, result.Items.First().Id);
    }

    [Fact]
    public async Task Turnos_GetPagedAsync_PageSizeAboveTheCeiling_IsClampedByTheServer()
    {
        using var context = NewContext();
        context.Turnos.Add(Turno(1, pacienteId: 1, new DateTime(2026, 12, 10, 9, 0, 0)));
        await context.SaveChangesAsync();

        var result = await NewTurnoService(context).GetPagedAsync(page: 1, pageSize: 5000, pacienteId: null);

        Assert.Equal(100, result.PageSize);
    }

    [Fact]
    public async Task AuditStock_GetPagedAsync_ReturnsOnePageAndTheTotalNewestFirst()
    {
        using var context = NewContext();
        var baseFecha = new DateTime(2026, 12, 10, 9, 0, 0);

        for (var i = 1; i <= 30; i++)
        {
            context.AuditStock.Add(Audit(i, baseFecha.AddHours(i), "Descuento"));
        }

        await context.SaveChangesAsync();

        var result = await NewAuditService(context).GetPagedAsync(page: 2, pageSize: 10);

        Assert.Equal(30, result.Total);
        Assert.Equal(10, result.Items.Count);
        Assert.Equal(20, result.Items.First().Id);
        Assert.Equal(11, result.Items.Last().Id);
    }

    [Fact]
    public async Task AuditStock_GetPagedAsync_MapsTheAuditFields()
    {
        using var context = NewContext();
        context.AuditStock.Add(Audit(1, new DateTime(2026, 12, 10, 9, 0, 0), "Actualización"));
        await context.SaveChangesAsync();

        var result = await NewAuditService(context).GetPagedAsync(page: 1, pageSize: 10);

        var item = Assert.Single(result.Items);
        Assert.Equal(1, item.IdRegistro);
        Assert.Equal(10m, item.CantPrevia);
        Assert.Equal(8m, item.CantNueva);
        Assert.Equal("Actualización", item.TipoMovimiento);
    }
}
