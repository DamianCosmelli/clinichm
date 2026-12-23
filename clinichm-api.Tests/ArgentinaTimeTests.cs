using System;
using System.Linq;
using System.Threading.Tasks;
using clinichm_api.Data;
using clinichm_api.DTOs;
using clinichm_api.Models;
using clinichm_api.Repositories;
using clinichm_api.Services;
using clinichm_api.Tests.Support;
using clinichm_api.Utils;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace clinichm_api.Tests;

/// <summary>
/// T3.4: la zona horaria de negocio se resuelve con TimeProvider en Argentina, sin tocar la
/// caché global de TimeZoneInfo, y los valores persistidos conservan el mismo reloj de negocio.
/// </summary>
public class ArgentinaTimeTests
{
    private static readonly DateTimeOffset UtcAtArgentinaLateEvening = new(2026, 12, 23, 2, 30, 0, TimeSpan.Zero);

    private sealed class FixedTimeProvider : TimeProvider
    {
        private readonly DateTimeOffset _utcNow;

        public FixedTimeProvider(DateTimeOffset utcNow) => _utcNow = utcNow;

        public override DateTimeOffset GetUtcNow() => _utcNow;
    }

    private static AppDbContext NewContext() => new(
        new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options);

    [Fact]
    public void NowAndToday_AtUtcCrossingMidnight_UseArgentineClock()
    {
        var timeProvider = new FixedTimeProvider(UtcAtArgentinaLateEvening);

        Assert.Equal(new DateTime(2026, 12, 22, 23, 30, 0), ArgentinaTime.Now(timeProvider));
        Assert.Equal(new DateTime(2026, 12, 22), ArgentinaTime.Today(timeProvider));
    }

    [Fact]
    public async Task PacienteServices_GetEstadisticasAsync_UsesArgentineToday()
    {
        using var context = NewContext();
        context.Pacientes.Add(new Pacientes
        {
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
        await context.SaveChangesAsync();

        var beforeArgentinaMidnight = new PacienteServices(
            new Repository<Pacientes>(context),
            new PacienteRepository(context),
            new FixedTimeProvider(UtcAtArgentinaLateEvening));
        var result = await beforeArgentinaMidnight.GetEstadisticasAsync();

        Assert.Equal(1, result.PorEdad.Single(e => e.Rango == "0-18").Cantidad);
        Assert.Equal(0, result.PorEdad.Single(e => e.Rango == "19-30").Cantidad);

        var afterArgentinaMidnight = new PacienteServices(
            new Repository<Pacientes>(context),
            new PacienteRepository(context),
            new FixedTimeProvider(new DateTimeOffset(2026, 12, 23, 3, 30, 0, TimeSpan.Zero)));
        var resultAfter = await afterArgentinaMidnight.GetEstadisticasAsync();

        Assert.Equal(0, resultAfter.PorEdad.Single(e => e.Rango == "0-18").Cantidad);
        Assert.Equal(1, resultAfter.PorEdad.Single(e => e.Rango == "19-30").Cantidad);
    }

    [Fact]
    public async Task TurnoRepository_GetTurnosAusentesAsync_UsesArgentineToday()
    {
        using var context = NewContext();
        context.Turnos.AddRange(
            new Turnos { Id = 1, PacienteId = 1, Asistio = false, FechaHora = new DateTime(2026, 12, 22, 12, 0, 0) },
            new Turnos { Id = 2, PacienteId = 2, Asistio = false, FechaHora = new DateTime(2026, 12, 23, 10, 0, 0) });
        await context.SaveChangesAsync();

        var repository = new TurnoRepository(context, new FixedTimeProvider(UtcAtArgentinaLateEvening));
        var result = (await repository.GetTurnosAusentesAsync()).ToList();

        var turno = Assert.Single(result);
        Assert.Equal(new DateTime(2026, 12, 22, 12, 0, 0), turno.FechaHora);
    }

    [Fact]
    public async Task CierreCajaRepository_ProcesarCierreDiario_UsesArgentineNowForFechaDePago()
    {
        using var database = new SqliteTestDatabase();
        var request = new CierreCajaRequestDTO
        {
            FechaHora = new DateTime(2026, 1, 15, 20, 0, 0),
            IdSucursal = 1
        };

        await using (var seed = database.CreateContext())
        {
            seed.Tratamientos.Add(new Tratamientos
            {
                Id = 1,
                NombreTratamiento = "Limpieza",
                Comision = 100,
                ComisionEncargado = 150,
                Descripcion = "Limpieza"
            });
            seed.Medicos.Add(new Medicos
            {
                Id = 2,
                Nombre = "Uno",
                Apellido = "Uno",
                Matricula = "M1",
                SucursalId = 1,
                RoleId = 1
            });
            seed.MovimientosCaja.Add(new MovimientoCaja
            {
                FechaHora = request.FechaHora,
                IdSucursal = 1,
                IdMedioPago = 1,
                Monto = 1000,
                TipoMovimiento = "Ingreso",
                IdMedico = 2,
                IdPaciente = 1
            });
            await seed.SaveChangesAsync();

            var movimiento = await seed.MovimientosCaja.SingleAsync();
            movimiento.MovRelation = movimiento.Id;
            await seed.SaveChangesAsync();

            seed.CobroTratamientos.Add(new CobroTratamientos
            {
                TratamientoId = 1,
                Precio = 500,
                conComision = true,
                MovId = movimiento.Id,
                MedicoId = 2
            });
            await seed.SaveChangesAsync();
        }

        await using (var context = database.CreateContext())
        {
            var repository = new CierreCajaRepository(context, new FixedTimeProvider(UtcAtArgentinaLateEvening));
            await repository.ProcesarCierreDiarioAsync(request);
        }

        await using var reader = database.CreateContext();
        var pago = await reader.PagoDeComisiones.SingleAsync();
        Assert.Equal(new DateTime(2026, 12, 22, 23, 30, 0), pago.FechaDePago);
    }
}
