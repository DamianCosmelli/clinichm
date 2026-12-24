using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using clinichm_api.Data;
using clinichm_api.DTOs;
using clinichm_api.Models;
using clinichm_api.Repositories;
using clinichm_api.Services;
using clinichm_api.Tests.Support;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace clinichm_api.Tests;

/// <summary>
/// S2 — un cobro escribe el movimiento, su vuelto, el voucher, las notas, los tratamientos y los
/// productos. Si una parte falla, no puede quedar un cobro a medias.
/// </summary>
public class CobrosAtomicityTests
{
    private static CobrosDTO Cobro(decimal monto = 1000) => new()
    {
        IdPaciente = 1,
        IdSucursal = 1,
        IdMedico = 1,
        CotizacionDolar = 1,
        NumeroFactura = "FAC001",
        FechaHora = new DateTime(2026, 1, 15, 10, 0, 0),
        MediosDePago = new List<PagoMedioDePagoDTO>
        {
            new() { Id = 1, Nombre = "Efectivo Peso", Monto = monto }
        },
        Tratamientos = new List<PagoTratamientoDTO>(),
        Productos = new List<PagoProductoDTO>(),
        Total = monto
    };

    private static CobrosServices Build(AppDbContext context) => new(
        new MovimientoCajaRepository(context),
        new Repository<CobroProductos>(context),
        new Repository<CobroTratamientos>(context),
        new Repository<Vouchers>(context),
        new Repository<CobroNotas>(context),
        new StockRepository(context));

    [Fact]
    public async Task ProcesarCobro_FailureAfterTheFirstMovement_LeavesNoMovement()
    {
        using var database = new SqliteTestDatabase();

        // El primer guardado inserta el movimiento; el segundo lo actualiza con su propia
        // referencia. Si ese segundo falla, el movimiento insertado tiene que desaparecer.
        await using (var failing = new FailingSaveDbContext(database.Options, failOnSave: 2))
        {
            var service = Build(failing);

            await Assert.ThrowsAnyAsync<Exception>(() => service.ProcesarCobro(Cobro()));
        }

        await using var reader = database.CreateContext();
        Assert.Equal(0, await reader.MovimientosCaja.CountAsync());
    }

    [Fact]
    public async Task ProcesarCobro_OnePayment_RecordsTheMovementAndItsOwnReference()
    {
        using var database = new SqliteTestDatabase();

        int movimientoId;
        await using (var context = database.CreateContext())
        {
            var service = Build(context);
            var response = await service.ProcesarCobro(Cobro());

            movimientoId = response.Id;
            Assert.Equal("Cobro Ejecutado", response.Resultado);
        }

        await using var reader = database.CreateContext();
        var movimiento = await reader.MovimientosCaja.SingleAsync();

        Assert.Equal(movimientoId, movimiento.Id);
        Assert.Equal(movimiento.Id, movimiento.MovRelation);
        Assert.Equal(1000m, movimiento.Monto);
        Assert.Equal("Cobro", movimiento.TipoMovimiento);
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
                throw new DbUpdateException("Fallo simulado del motor al confirmar el cobro.");
            }

            return await base.SaveChangesAsync(cancellationToken);
        }
    }
}
