using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;
using ClosedXML.Excel;
using clinichm_api.Data;
using clinichm_api.DTOs;
using clinichm_api.Models;
using clinichm_api.Repositories;
using clinichm_api.Services;
using clinichm_api.Tests.Integration;
using clinichm_api.Tests.Support;
using clinichm_api.Utils;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace clinichm_api.Tests;

public class ArgentinaTimeBoundaryTests
{
    private static readonly DateTimeOffset UtcMinus3Early = new(2026, 12, 23, 0, 0, 0, TimeSpan.Zero); // ARG Dec 22 21:00
    private static readonly DateTimeOffset BeforeArgMidnightUtc = new(2026, 12, 23, 2, 30, 0, TimeSpan.Zero); // ARG Dec 22 23:30
    private static readonly DateTimeOffset JustBeforeArgMidnightUtc = new(2026, 12, 23, 2, 59, 59, TimeSpan.Zero);
    private static readonly DateTimeOffset AtArgMidnightUtc = new(2026, 12, 23, 3, 0, 0, TimeSpan.Zero);
    private static readonly DateTimeOffset AfterArgMidnightUtc = new(2026, 12, 23, 3, 30, 0, TimeSpan.Zero);

    private sealed class FixedTimeProvider : TimeProvider
    {
        private readonly DateTimeOffset _utcNow;
        public FixedTimeProvider(DateTimeOffset utcNow) => _utcNow = utcNow;
        public override DateTimeOffset GetUtcNow() => _utcNow;
    }

    private sealed class FixedClockApiFactory : ApiFactory
    {
        private readonly TimeProvider _timeProvider;
        public FixedClockApiFactory(TimeProvider timeProvider) => _timeProvider = timeProvider;
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);
            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<TimeProvider>();
                services.AddSingleton(_timeProvider);
            });
        }
    }

    private static object? InjectedTimeProvider(object instance) =>
        instance.GetType().GetField("_timeProvider", BindingFlags.Instance | BindingFlags.NonPublic)!.GetValue(instance);

    [Fact]
    public void ArgentinaTime_NowAndToday_UseArgentinaBoundary()
    {
        Assert.Equal(new DateTime(2026, 12, 22, 23, 30, 0), ArgentinaTime.Now(new FixedTimeProvider(BeforeArgMidnightUtc)));
        Assert.Equal(new DateTime(2026, 12, 22), ArgentinaTime.Today(new FixedTimeProvider(BeforeArgMidnightUtc)));
        Assert.Equal(new DateTime(2026, 12, 22, 23, 59, 59), ArgentinaTime.Now(new FixedTimeProvider(JustBeforeArgMidnightUtc)));
        Assert.Equal(new DateTime(2026, 12, 22), ArgentinaTime.Today(new FixedTimeProvider(JustBeforeArgMidnightUtc)));
        Assert.Equal(new DateTime(2026, 12, 23, 0, 0, 0), ArgentinaTime.Now(new FixedTimeProvider(AtArgMidnightUtc)));
        Assert.Equal(new DateTime(2026, 12, 23), ArgentinaTime.Today(new FixedTimeProvider(AtArgMidnightUtc)));
        Assert.Equal(new DateTime(2026, 12, 23, 0, 30, 0), ArgentinaTime.Now(new FixedTimeProvider(AfterArgMidnightUtc)));
        Assert.Equal(new DateTime(2026, 12, 23), ArgentinaTime.Today(new FixedTimeProvider(AfterArgMidnightUtc)));
    }

    [Fact]
    public void DependencyInjection_WiresRegisteredTimeProviderIntoAllSixConsumers()
    {
        var fixedProvider = new FixedTimeProvider(BeforeArgMidnightUtc);
        using var factory = new FixedClockApiFactory(fixedProvider);
        using var scope = factory.Services.CreateScope();
        var sp = scope.ServiceProvider;
        Assert.Same(fixedProvider, sp.GetRequiredService<TimeProvider>());
        var consumers = new object[]
        {
            sp.GetRequiredService<ICierreCajaRepository>(),
            sp.GetRequiredService<IMovimientoCajaRepository>(),
            sp.GetRequiredService<IPacienteRepository>(),
            sp.GetRequiredService<ITurnoRepository>(),
            sp.GetRequiredService<IPacienteService>(),
            sp.GetRequiredService<IExcelService>()
        };
        foreach (var consumer in consumers)
        {
            Assert.Same(fixedProvider, InjectedTimeProvider(consumer));
        }
    }

    [Fact]
    public void LegacyConstructors_DefaultToSystemTimeProvider()
    {
        using var ctx = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
        var consumers = new object[]
        {
            new CierreCajaRepository(ctx),
            new MovimientoCajaRepository(ctx),
            new PacienteRepository(ctx),
            new TurnoRepository(ctx),
            new PacienteServices(new Repository<Pacientes>(ctx), new PacienteRepository(ctx)),
            new ExcelServices(ctx, NullLogger<ExcelServices>.Instance)
        };
        foreach (var consumer in consumers)
        {
            Assert.Same(TimeProvider.System, InjectedTimeProvider(consumer));
        }
    }

    [Fact]
    public async Task CierreCaja_PersistedFechaDePago_MatchesArgentinaWallClock()
    {
        var cases = new[]
        {
            (Utc: BeforeArgMidnightUtc, Expected: new DateTime(2026, 12, 22, 23, 30, 0)),
            (Utc: AtArgMidnightUtc, Expected: new DateTime(2026, 12, 23, 0, 0, 0)),
            (Utc: AfterArgMidnightUtc, Expected: new DateTime(2026, 12, 23, 0, 30, 0))
        };
        foreach (var c in cases)
        {
            using var database = new SqliteTestDatabase();
            var request = new CierreCajaRequestDTO { FechaHora = new DateTime(2026, 1, 15, 20, 0, 0), IdSucursal = 1 };
            await using (var seed = database.CreateContext())
            {
                seed.Tratamientos.Add(new Tratamientos { Id = 1, NombreTratamiento = "Limpieza", Comision = 100, ComisionEncargado = 150, Descripcion = "Limpieza" });
                seed.Medicos.Add(new Medicos { Id = 2, Nombre = "Uno", Apellido = "Uno", Matricula = "M1", SucursalId = 1, RoleId = 1 });
                seed.MovimientosCaja.Add(new MovimientoCaja { FechaHora = request.FechaHora, IdSucursal = 1, IdMedioPago = 1, Monto = 1000, TipoMovimiento = "Ingreso", IdMedico = 2, IdPaciente = 1 });
                await seed.SaveChangesAsync();
                var movimiento = await seed.MovimientosCaja.SingleAsync();
                movimiento.MovRelation = movimiento.Id;
                await seed.SaveChangesAsync();
                seed.CobroTratamientos.Add(new CobroTratamientos { TratamientoId = 1, Precio = 500, conComision = true, MovId = movimiento.Id, MedicoId = 2 });
                await seed.SaveChangesAsync();
            }
            await using (var ctx = database.CreateContext())
            {
                var repo = new CierreCajaRepository(ctx, new FixedTimeProvider(c.Utc));
                await repo.ProcesarCierreDiarioAsync(request);
            }
            await using var read = database.CreateContext();
            var pago = await read.PagoDeComisiones.SingleAsync();
            Assert.Equal(c.Expected, pago.FechaDePago);
        }
    }

    [Fact]
    public async Task PacienteServices_GetEstadisticasAsync_SwitchesAtArgentinaMidnight()
    {
        await using var ctx = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
        ctx.Pacientes.Add(new Pacientes
        {
            Id = 1,
            Nombre = "Ana",
            Apellido = "Test",
            Celular = "1100000001",
            Email = "ana@test.com",
            DNI = "30000001",
            Direccion = "Calle 1",
            CodigoPostal = "1000",
            MedioPublicidad = "Instagram",
            FechaNac = new DateOnly(2007, 12, 23)
        });
        await ctx.SaveChangesAsync();

        async Task<string> RangoAsync(DateTimeOffset utc) =>
            (await new PacienteServices(
                new Repository<Pacientes>(ctx),
                new PacienteRepository(ctx),
                new FixedTimeProvider(utc)).GetEstadisticasAsync())
            .PorEdad.Single(e => e.Cantidad == 1).Rango;

        Assert.Equal("0-18", await RangoAsync(UtcMinus3Early));
        Assert.Equal("0-18", await RangoAsync(BeforeArgMidnightUtc));
        Assert.Equal("0-18", await RangoAsync(JustBeforeArgMidnightUtc));
        Assert.Equal("19-30", await RangoAsync(AtArgMidnightUtc));
        Assert.Equal("19-30", await RangoAsync(AfterArgMidnightUtc));
    }

    [Fact]
    public async Task TurnoRepository_GetTurnosAusentesAsync_SwitchesAtArgentinaMidnight()
    {
        await using var ctx = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
        ctx.Turnos.AddRange(
            new Turnos { Id = 1, PacienteId = 1, Asistio = false, FechaHora = new DateTime(2026, 12, 22, 10, 0, 0) },
            new Turnos { Id = 2, PacienteId = 2, Asistio = false, FechaHora = new DateTime(2026, 12, 23, 10, 0, 0) });
        await ctx.SaveChangesAsync();

        async Task<int[]> IdsAsync(DateTimeOffset utc) =>
            (await new TurnoRepository(ctx, new FixedTimeProvider(utc)).GetTurnosAusentesAsync())
            .Select(t => t.Id).OrderBy(id => id).ToArray();

        Assert.Equal(new[] { 1 }, await IdsAsync(UtcMinus3Early));
        Assert.Equal(new[] { 1 }, await IdsAsync(BeforeArgMidnightUtc));
        Assert.Equal(new[] { 1 }, await IdsAsync(JustBeforeArgMidnightUtc));
        Assert.Equal(new[] { 2 }, await IdsAsync(AtArgMidnightUtc));
        Assert.Equal(new[] { 2 }, await IdsAsync(AfterArgMidnightUtc));
    }

    [Fact]
    public async Task PacienteRepository_Cutoff_UsesArgentinaNow()
    {
        using var database = new SqliteTestDatabase();
        await using (var seed = database.CreateContext())
        {
            seed.Pacientes.AddRange(
                new Pacientes { Id = 1, Nombre = "Viejo", Apellido = "Uno", Celular = "1", Email = "1@x", DNI = "1", Direccion = "d", CodigoPostal = "1", MedioPublicidad = "Instagram", FechaNac = new DateOnly(1990, 1, 1) },
                new Pacientes { Id = 2, Nombre = "Reciente", Apellido = "Dos", Celular = "2", Email = "2@x", DNI = "2", Direccion = "d", CodigoPostal = "2", MedioPublicidad = "Instagram", FechaNac = new DateOnly(1990, 1, 1) });
            seed.RecepcionPacientes.AddRange(
                new RecepcionPacientes { Id = 1, PacienteId = 1, HoraIngreso = new DateTime(2026, 11, 22, 23, 0, 0), EstadoRecepcion = "Activo" },
                new RecepcionPacientes { Id = 2, PacienteId = 2, HoraIngreso = new DateTime(2026, 11, 23, 0, 0, 0), EstadoRecepcion = "Activo" });
            await seed.SaveChangesAsync();
        }
        await using var ctx = database.CreateContext();
        var repo = new PacienteRepository(ctx, new FixedTimeProvider(BeforeArgMidnightUtc));
        var result = (await repo.GetPacientesSinVisitaEnUltimosMesesAsync(1)).ToList();
        Assert.Equal(new[] { 1 }, result.Select(p => p.Id).OrderBy(id => id).ToArray());
    }

    [Fact]
    public async Task MovimientoCajaRepository_Hoy_SwitchesAtArgentinaMidnight()
    {
        using var database = new SqliteTestDatabase();
        await using (var seed = database.CreateContext())
        {
            seed.Pacientes.Add(new Pacientes { Id = 1, Nombre = "Pac", Apellido = "Uno", Celular = "1", Email = "p@x", DNI = "1", Direccion = "d", CodigoPostal = "1", MedioPublicidad = "Instagram", FechaNac = new DateOnly(1990, 1, 1) });
            seed.MovimientosCaja.AddRange(
                new MovimientoCaja { Id = 1, FechaHora = new DateTime(2026, 12, 22, 23, 0, 0), IdSucursal = 1, IdMedioPago = 1, Monto = 10, TipoMovimiento = "Ingreso", IdMedico = 1, IdPaciente = 1, MovRelation = 101 },
                new MovimientoCaja { Id = 2, FechaHora = new DateTime(2026, 12, 23, 0, 30, 0), IdSucursal = 1, IdMedioPago = 1, Monto = 20, TipoMovimiento = "Ingreso", IdMedico = 1, IdPaciente = 1, MovRelation = 102 });
            seed.CobroNotas.AddRange(
                new CobroNotas { Id = 1, MovId = 101, Notas = "n1" },
                new CobroNotas { Id = 2, MovId = 102, Notas = "n2" });
            await seed.SaveChangesAsync();
        }
        await using var ctx = database.CreateContext();
        async Task<int[]> IdsAsync(DateTimeOffset utc) =>
            (await new MovimientoCajaRepository(ctx, new FixedTimeProvider(utc)).GetMovimientosYComisionesHoy(1))
            .Movimientos!.Select(m => m.Id).OrderBy(id => id).ToArray();

        Assert.Equal(new[] { 1 }, await IdsAsync(UtcMinus3Early));
        Assert.Equal(new[] { 1 }, await IdsAsync(BeforeArgMidnightUtc));
        Assert.Equal(new[] { 1 }, await IdsAsync(JustBeforeArgMidnightUtc));
        Assert.Equal(new[] { 2 }, await IdsAsync(AtArgMidnightUtc));
        Assert.Equal(new[] { 2 }, await IdsAsync(AfterArgMidnightUtc));
    }

    [Fact]
    public void ExcelServices_ReportsUseArgentinaDate()
    {
        using var ctx = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
        var before = new ExcelServices(ctx, NullLogger<ExcelServices>.Instance, new FixedTimeProvider(BeforeArgMidnightUtc));
        var stockBefore = before.GenerarExcelReporteStock(Array.Empty<StockResponseDTO>());
        Assert.Equal("ReporteStock_20261222.xlsx", stockBefore.FileDownloadName);
        using (var wb = new XLWorkbook(new MemoryStream(stockBefore.FileContents)))
        {
            Assert.Equal("22-12-2026", wb.Worksheet("Resumen").Cell(3, 3).GetString());
            Assert.Equal("22-12-2026", wb.Worksheet("Detalle").Cell(3, 2).GetString());
        }
        var movBefore = before.GenerarExcelMovientosYcomisiones(new MovimientosYComisionesDTO
        {
            Movimientos = new List<MovimientoCajaResporteDTO>(),
            Comisiones = new List<ComisionesDTO>()
        });
        Assert.Equal("MovimientosYComisiones_20261222.xlsx", movBefore.FileDownloadName);

        var after = new ExcelServices(ctx, NullLogger<ExcelServices>.Instance, new FixedTimeProvider(AtArgMidnightUtc));
        var stockAfter = after.GenerarExcelReporteStock(Array.Empty<StockResponseDTO>());
        Assert.Equal("ReporteStock_20261223.xlsx", stockAfter.FileDownloadName);
        using (var wb = new XLWorkbook(new MemoryStream(stockAfter.FileContents)))
        {
            Assert.Equal("23-12-2026", wb.Worksheet("Resumen").Cell(3, 3).GetString());
            Assert.Equal("23-12-2026", wb.Worksheet("Detalle").Cell(3, 2).GetString());
        }
    }
}



