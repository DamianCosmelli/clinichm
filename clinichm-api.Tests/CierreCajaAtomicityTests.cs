using System;
using System.Threading;
using System.Threading.Tasks;
using clinichm_api.Data;
using clinichm_api.DTOs;
using clinichm_api.Models;
using clinichm_api.Repositories;
using clinichm_api.Tests.Support;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace clinichm_api.Tests;

/// <summary>
/// S2 — el cierre diario toca el cierre, los movimientos, los cobros y los vouchers: si una parte
/// falla, no puede quedar un cierre a medias con los movimientos sin cerrar.
/// </summary>
public class CierreCajaAtomicityTests
{
    private static CierreCajaRequestDTO Request() => new()
    {
        FechaHora = new DateTime(2026, 1, 15, 20, 0, 0),
        IdSucursal = 1
    };

    private static async Task SeedAsync(AppDbContext context)
    {
        // MedioDePago 1 ("Efectivo Peso") viene en el seed del modelo: insertarlo otra vez rompe la
        // clave primaria en un motor relacional.
        context.MovimientosCaja.Add(new MovimientoCaja
        {
            FechaHora = Request().FechaHora,
            IdSucursal = 1,
            IdMedioPago = 1,
            Monto = 1000,
            NumeroFactura = "FAC001",
            TipoMovimiento = "Ingreso",
            IdMedico = 1,
            IdPaciente = 1
        });
        await context.SaveChangesAsync();
    }

    [Fact]
    public async Task ProcesarCierreDiario_FailureWhileTaggingMovements_LeavesNeitherCierreNorTaggedMovement()
    {
        using var database = new SqliteTestDatabase();

        await using (var seed = database.CreateContext())
        {
            await SeedAsync(seed);
        }

        // El segundo SaveChanges es el que marca los movimientos con el cierre. Si falla, el cierre
        // insertado antes tiene que desaparecer: es el mismo trabajo o ninguno.
        await using (var failing = new FailingSaveDbContext(database.Options, failOnSave: 2))
        {
            var repository = new CierreCajaRepository(failing);

            await Assert.ThrowsAsync<DbUpdateException>(() => repository.ProcesarCierreDiarioAsync(Request()));
        }

        await using var reader = database.CreateContext();
        Assert.Equal(0, await reader.CierreCaja.CountAsync());
        Assert.Equal(0, (await reader.MovimientosCaja.SingleAsync()).IdCierreCaja);
    }

    [Fact]
    public async Task ProcesarCierreDiario_ClosesTheMovementAndRecordsTheCierre()
    {
        using var database = new SqliteTestDatabase();

        await using (var seed = database.CreateContext())
        {
            await SeedAsync(seed);
        }

        int cierreId;
        await using (var context = database.CreateContext())
        {
            var repository = new CierreCajaRepository(context);
            var result = await repository.ProcesarCierreDiarioAsync(Request());
            cierreId = result.Id;

            Assert.Equal("Proceso Ejecutado Exitosamente", result.Mensaje);
        }

        await using var reader = database.CreateContext();
        var cierre = await reader.CierreCaja.SingleAsync();
        Assert.Equal(cierreId, cierre.Id);
        Assert.Equal(1000m, cierre.MontoEfectivo);
        Assert.Equal(cierreId, (await reader.MovimientosCaja.SingleAsync()).IdCierreCaja);
    }

    [Fact]
    public async Task ProcesarCierreDiario_TwoBranchesInARow_KeepTheirOwnCommissions()
    {
        using var database = new SqliteTestDatabase();

        var primera = Request();
        var segunda = new CierreCajaRequestDTO { FechaHora = primera.FechaHora, IdSucursal = 2 };

        await using (var seed = database.CreateContext())
        {
            // Medios de pago, roles de comisión y sucursales 1 y 2 vienen del seed del modelo.
            seed.Tratamientos.Add(new Tratamientos
            {
                Id = 1,
                NombreTratamiento = "Limpieza",
                Comision = 100,
                ComisionEncargado = 150,
                Descripcion = "Limpieza"
            });
            seed.Medicos.AddRange(
                new Medicos { Id = 2, Nombre = "Uno", Apellido = "Uno", Matricula = "M1", SucursalId = 1, RoleId = 1 },
                new Medicos { Id = 3, Nombre = "Dos", Apellido = "Dos", Matricula = "M2", SucursalId = 2, RoleId = 2 });
            seed.MovimientosCaja.AddRange(
                new MovimientoCaja
                {
                    FechaHora = primera.FechaHora, IdSucursal = 1, IdMedioPago = 1, Monto = 1000,
                    TipoMovimiento = "Ingreso", IdMedico = 2, IdPaciente = 1
                },
                new MovimientoCaja
                {
                    FechaHora = segunda.FechaHora, IdSucursal = 2, IdMedioPago = 1, Monto = 2000,
                    TipoMovimiento = "Ingreso", IdMedico = 3, IdPaciente = 2
                });
            await seed.SaveChangesAsync();

            // Un cobro real deja MovRelation apuntando a su propio movimiento.
            var movimientos = await seed.MovimientosCaja.OrderBy(m => m.IdSucursal).ToListAsync();
            var primerMov = movimientos.Single(m => m.IdSucursal == 1);
            var segundoMov = movimientos.Single(m => m.IdSucursal == 2);
            primerMov.MovRelation = primerMov.Id;
            segundoMov.MovRelation = segundoMov.Id;
            await seed.SaveChangesAsync();

            // Cada sucursal cobra un tratamiento con comisión: 100 para el médico, 150 para el encargado.
            seed.CobroTratamientos.AddRange(
                new CobroTratamientos
                {
                    TratamientoId = 1, Precio = 500, conComision = true,
                    MovId = primerMov.Id, MedicoId = 2
                },
                new CobroTratamientos
                {
                    TratamientoId = 1, Precio = 800, conComision = true,
                    MovId = segundoMov.Id, MedicoId = 3
                });
            await seed.SaveChangesAsync();
        }

        await using (var context = database.CreateContext())
        {
            var repository = new CierreCajaRepository(context);
            await repository.ProcesarCierreDiarioAsync(primera);
        }

        await using (var context = database.CreateContext())
        {
            var repository = new CierreCajaRepository(context);
            await repository.ProcesarCierreDiarioAsync(segunda);
        }

        await using var reader = database.CreateContext();
        var cierres = await reader.CierreCaja.OrderBy(c => c.IdSucursal).ToListAsync();
        var comisiones = await reader.PagoDeComisiones.ToListAsync();

        Assert.Equal(2, cierres.Count);
        Assert.Equal(2, comisiones.Count);
        Assert.Equal(100m, comisiones.Single(c => c.MedicoId == 2).Monto);
        Assert.Equal(150m, comisiones.Single(c => c.MedicoId == 3).Monto);
        Assert.Equal(
            cierres.Single(c => c.IdSucursal == 1).Id,
            comisiones.Single(c => c.MedicoId == 2).CierreDeCajaId);
        Assert.Equal(
            cierres.Single(c => c.IdSucursal == 2).Id,
            comisiones.Single(c => c.MedicoId == 3).CierreDeCajaId);
    }

    /// <summary>Contexto que falla en un guardado concreto, como lo haría el motor.</summary>
    private sealed class FailingSaveDbContext : AppDbContext
    {
        private readonly int _failOnSave;
        private int _saves;

        public FailingSaveDbContext(DbContextOptions<AppDbContext> options, int failOnSave)
            : base(options)
        {
            _failOnSave = failOnSave;
        }

        public override async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
        {
            _saves++;
            if (_saves == _failOnSave)
            {
                throw new DbUpdateException("Fallo simulado del motor al confirmar el cierre.");
            }

            return await base.SaveChangesAsync(cancellationToken);
        }
    }
}
