using System;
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
/// S2 — <see cref="AgendaMedicaServices"/> escribe en dos repositorios (agenda médica y turnos
/// afectados). Si falla el segundo guardado no puede quedar el primero confirmado.
/// </summary>
public class AgendaMedicaAtomicityTests
{
    private const int AgendaId = 100;

    private static async Task SeedAsync(DbContextOptions<AppDbContext> options)
    {
        await using var seed = new AppDbContext(options);

        seed.AgendaMedica.Add(new AgendaMedica
        {
            Id = AgendaId,
            FechaInicio = new DateTime(2026, 1, 15, 9, 0, 0),
            FechaFin = new DateTime(2026, 1, 15, 18, 0, 0),
            MedicoId = 1,
            SucursalId = 1
        });

        // Un turno del mismo médico ese día: es el que queda afectado al mover o borrar la agenda.
        seed.Turnos.Add(new Turnos
        {
            Id = 200,
            FechaHora = new DateTime(2026, 1, 15, 10, 0, 0),
            MedicoId = 1,
            SucursalId = 1,
            PacienteId = 1,
            TratamientoId = 1,
            UsuarioRegistroId = 1
        });

        await seed.SaveChangesAsync();
    }

    private static AgendaMedicaServices Build(AppDbContext context) => new(
        new AgendaMedicaRepository(context),
        new TurnoRepository(context),
        new Repository<TurnosAfectados>(context),
        context);

    [Fact]
    public async Task UpdateAsync_FailureWhileSavingTheAgenda_LeavesNoOrphanAffectedTurn()
    {
        using var database = new SqliteTestDatabase();
        await SeedAsync(database.Options);

        // El primer guardado inserta el turno afectado; el segundo actualiza la agenda y falla.
        await using (var failing = new FailingSaveDbContext(database.Options, failOnSave: 2))
        {
            var service = Build(failing);
            var cambio = new AgendaMedicaDTO
            {
                // Otra fecha: dispara la verificación de turnos afectados del día anterior.
                FechaInicio = new DateTime(2026, 1, 16, 9, 0, 0),
                FechaFin = new DateTime(2026, 1, 16, 18, 0, 0),
                MedicoId = 1,
                SucursalId = 1
            };

            await Assert.ThrowsAnyAsync<Exception>(() => service.UpdateAsync(AgendaId, cambio));
        }

        await using var reader = database.CreateContext();
        Assert.Equal(0, await reader.TurnosAfectados.CountAsync());
        Assert.Equal(
            new DateTime(2026, 1, 15, 9, 0, 0),
            (await reader.AgendaMedica.SingleAsync()).FechaInicio);
    }

    [Fact]
    public async Task DeleteAsync_FailureWhileSavingAffectedTurns_DoesNotDeleteTheAgenda()
    {
        using var database = new SqliteTestDatabase();
        await SeedAsync(database.Options);

        // El primer guardado borra la agenda; el segundo registra el turno afectado y falla.
        await using (var failing = new FailingSaveDbContext(database.Options, failOnSave: 2))
        {
            var service = Build(failing);
            await Assert.ThrowsAnyAsync<Exception>(() => service.DeleteAsync(AgendaId));
        }

        await using var reader = database.CreateContext();
        Assert.Equal(1, await reader.AgendaMedica.CountAsync());
        Assert.Equal(0, await reader.TurnosAfectados.CountAsync());
    }

    [Fact]
    public async Task UpdateAsync_MovesTheAgendaAndRegistersTheAffectedTurn()
    {
        using var database = new SqliteTestDatabase();
        await SeedAsync(database.Options);

        await using (var context = database.CreateContext())
        {
            var service = Build(context);
            var cambio = new AgendaMedicaDTO
            {
                FechaInicio = new DateTime(2026, 1, 16, 9, 0, 0),
                FechaFin = new DateTime(2026, 1, 16, 18, 0, 0),
                MedicoId = 1,
                SucursalId = 1
            };

            var response = await service.UpdateAsync(AgendaId, cambio);
            Assert.Equal(new DateTime(2026, 1, 16, 9, 0, 0), response!.FechaInicio);
        }

        await using var reader = database.CreateContext();
        var afectado = await reader.TurnosAfectados.SingleAsync();

        Assert.Equal(200, afectado.TurnoId);
        // El convertidor global de strings (CapitalizeStringConverter) normaliza el valor al
        // guardarlo: "Delete_UpdateDate" se persiste como "Delete_Updatedate".
        Assert.Equal("Delete_Updatedate", afectado.Accion);
        Assert.False(afectado.ConResolucion);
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
                throw new DbUpdateException("Fallo simulado del motor al confirmar la agenda.");
            }

            return await base.SaveChangesAsync(cancellationToken);
        }
    }
}
