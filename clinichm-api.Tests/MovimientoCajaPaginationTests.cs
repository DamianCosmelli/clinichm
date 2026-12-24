using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using clinichm_api.Data;
using clinichm_api.Models;
using clinichm_api.Repositories;
using clinichm_api.Services;
using clinichm_api.Services.Implements;
using Microsoft.EntityFrameworkCore;
using Moq;
using Xunit;

namespace clinichm_api.Tests;

/// <summary>
/// S1 — el panel de caja deja de descargar la tabla completa. La página lleva sus filtros al
/// servidor y los totales llegan ya sumados; el cierre de caja sigue leyendo todos sus movimientos,
/// que están acotados por clave y no por un listado creciente.
/// </summary>
public class MovimientoCajaPaginationTests
{
    private static AppDbContext NewContext() => new(
        new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options);

    private static IMovimientoCajaService NewService(AppDbContext context)
    {
        var dolar = new Mock<IDolarService>();
        dolar.Setup(s => s.GetDolarAsync()).ReturnsAsync(new clinichm_api.DTOs.DolarDTO
        {
            FechaActualizacion = DateTime.Now,
            Compra = 100
        });

        return new MovimientoCajaService(
            new MovimientoCajaRepository(context),
            dolar.Object,
            new Repository<CobroNotas>(context));
    }

    private static MovimientoCaja Movimiento(
        int id,
        string tipo,
        int medioPago,
        decimal monto,
        DateTime fechaHora,
        int sucursal = 1,
        int cierre = 0) => new()
    {
        Id = id,
        IdMedico = 1,
        IdPaciente = 1,
        CotizacionDolar = 100,
        NumeroFactura = $"F{id}",
        IdMedioPago = medioPago,
        Monto = monto,
        TipoMovimiento = tipo,
        FechaHora = fechaHora,
        IdSucursal = sucursal,
        IdCierreCaja = cierre,
        MovRelation = id
    };

    private static async Task SeedAsync(AppDbContext context)
    {
        var baseFecha = new DateTime(2026, 12, 10, 9, 0, 0);

        context.MovimientosCaja.AddRange(
            Movimiento(1, "Cobro", 1, 1000m, baseFecha.AddHours(1)),
            Movimiento(2, "Retiro", 1, 200m, baseFecha.AddHours(2)),
            Movimiento(3, "Cobro", 2, 500m, baseFecha.AddHours(3)),
            Movimiento(4, "Cobro", 6, 300m, baseFecha.AddHours(4)),
            Movimiento(5, "Vuelto", 5, 50m, baseFecha.AddHours(5)),
            Movimiento(6, "Cobro", 3, 700m, baseFecha.AddMonths(-1), sucursal: 2, cierre: 9));

        await context.SaveChangesAsync();
    }

    [Fact]
    public async Task GetPagedAsync_ReturnsOnePageAndTheRealTotalNewestFirst()
    {
        using var context = NewContext();
        await SeedAsync(context);

        var result = await NewService(context).GetPagedAsync(1, 3, null, null, null, null, null);

        Assert.Equal(6, result.Total);
        Assert.Equal(3, result.Items.Count);
        Assert.Equal(new[] { 5, 4, 3 }, result.Items.Select(m => m.Id).ToArray());
    }

    [Theory]
    [InlineData("cobro")]
    [InlineData("Cobro")]
    [InlineData("COBRO")]
    public async Task GetPagedAsync_TypeFilterIgnoresCase(string tipo)
    {
        using var context = NewContext();
        await SeedAsync(context);

        var result = await NewService(context).GetPagedAsync(1, 50, tipo, null, null, null, null);

        Assert.Equal(4, result.Total);
        Assert.All(result.Items, m => Assert.Equal("Cobro", m.TipoMovimiento));
    }

    [Fact]
    public async Task GetPagedAsync_CombinesTheFiltersTheScreenUsedToApplyInTheBrowser()
    {
        using var context = NewContext();
        await SeedAsync(context);

        var result = await NewService(context).GetPagedAsync(1, 50, null, 3, 2, null, null);

        Assert.Equal(1, result.Total);
        Assert.Equal(6, result.Items.Single().Id);
    }

    [Fact]
    public async Task GetPagedAsync_MonthFilterKeepsOnlyThatMonth()
    {
        using var context = NewContext();
        await SeedAsync(context);

        var result = await NewService(context).GetPagedAsync(1, 50, null, null, null, 12, null);

        Assert.Equal(5, result.Total);
        Assert.DoesNotContain(result.Items, m => m.Id == 6);
    }

    [Fact]
    public async Task GetPagedAsync_ClosureFilterReturnsOnlyThatClosure()
    {
        using var context = NewContext();
        await SeedAsync(context);

        var result = await NewService(context).GetPagedAsync(1, 50, null, null, null, null, 9);

        Assert.Equal(1, result.Total);
        Assert.Equal(6, result.Items.Single().Id);
    }

    [Fact]
    public async Task GetPagedAsync_PageSizeAboveTheCeiling_IsClampedByTheServer()
    {
        using var context = NewContext();
        await SeedAsync(context);

        var result = await NewService(context).GetPagedAsync(1, 5000, null, null, null, null, null);

        Assert.Equal(100, result.PageSize);
    }

    [Fact]
    public async Task GetResumenAsync_AddsWithSignAndLeavesDollarAndNoChargeOutOfTheIncome()
    {
        using var context = NewContext();
        await SeedAsync(context);

        var resumen = await NewService(context).GetResumenAsync(null, null, null, null);

        // Retiro resta con valor absoluto: 1000 - 200 = 800.
        Assert.Equal(800m, resumen.TotalesPorMedio.Single(t => t.IdMedioPago == 1).Total);
        // Efectivo Dólar y Sin Cargo aparecen en el detalle pero no en el total de ingresos.
        Assert.Equal(500m, resumen.TotalesPorMedio.Single(t => t.IdMedioPago == 2).Total);
        Assert.Equal(300m, resumen.TotalesPorMedio.Single(t => t.IdMedioPago == 6).Total);
        // 800 + (-50 del vuelto) + 700 del cobro del mes anterior, que sin filtro de mes entra.
        Assert.Equal(1450m, resumen.IngresosTotales);

        // La serie conserva el orden por fecha y excluye dólar y sin cargo. El cobro de noviembre
        // va primero porque es el movimiento más viejo.
        Assert.Equal(new[] { 700m, 1000m, 200m, 50m }, resumen.SerieMontos.ToArray());
    }

    [Fact]
    public async Task GetResumenAsync_RespectsTheFilterSoTheTotalsMatchTheVisibleRows()
    {
        using var context = NewContext();
        await SeedAsync(context);

        var resumen = await NewService(context).GetResumenAsync("Retiro", null, null, null);

        // Un retiro resta, así que el total del medio y el de ingresos quedan negativos.
        Assert.Equal(-200m, resumen.TotalesPorMedio.Single().Total);
        Assert.Equal(-200m, resumen.IngresosTotales);
    }

    [Fact]
    public async Task GetByCierreAsync_ReturnsEveryMovementOfTheClosure()
    {
        using var context = NewContext();
        var baseFecha = new DateTime(2026, 12, 10, 9, 0, 0);

        context.MovimientosCaja.AddRange(
            Movimiento(1, "Cobro", 1, 100m, baseFecha, cierre: 7),
            Movimiento(2, "Cobro", 1, 200m, baseFecha.AddHours(1), cierre: 7),
            Movimiento(3, "Cobro", 1, 300m, baseFecha.AddHours(2), cierre: 8));
        await context.SaveChangesAsync();

        var movimientos = await NewService(context).GetByCierreAsync(7);

        Assert.Equal(2, movimientos.Count);
        Assert.Equal(new[] { 2, 1 }, movimientos.Select(m => m.Id).ToArray());
    }
}
