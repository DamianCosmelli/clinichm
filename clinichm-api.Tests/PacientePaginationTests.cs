using System;
using System.Linq;
using System.Threading.Tasks;
using clinichm_api.Data;
using clinichm_api.Models;
using clinichm_api.Repositories;
using clinichm_api.Services;
using clinichm_api.Tests.Support;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace clinichm_api.Tests;

/// <summary>
/// S1 — el listado de pacientes pone techo en el servidor y la búsqueda viaja con la página, así
/// que un paciente de la página 2 no desaparece al buscar. El reporte de captación deja de pedir
/// todas las filas y consume los totales ya calculados.
/// </summary>
public class PacientePaginationTests
{
    private static AppDbContext NewContext() => new(
        new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options);

    private static PacienteServices NewService(AppDbContext context) =>
        new(new Repository<Pacientes>(context), new PacienteRepository(context));

    private static Pacientes Paciente(int index) => new()
    {
        Nombre = $"Nombre{index:D2}",
        Apellido = $"Apellido{index:D2}",
        Celular = $"110000{index:D4}",
        Email = $"paciente{index}@test.com",
        DNI = $"3000{index:D4}",
        Direccion = "Calle 1",
        CodigoPostal = "1000",
        MedioPublicidad = "Instagram"
    };

    private static async Task SeedAsync(AppDbContext context, int count)
    {
        for (var i = 0; i < count; i++)
        {
            context.Pacientes.Add(Paciente(i));
        }

        await context.SaveChangesAsync();
    }

    [Fact]
    public async Task GetPagedAsync_SecondPage_ReturnsThatPageAndTheRealTotal()
    {
        using var context = NewContext();
        await SeedAsync(context, 30);

        var result = await NewService(context).GetPagedAsync(page: 2, pageSize: 10, search: null);

        Assert.Equal(30, result.Total);
        Assert.Equal(2, result.Page);
        Assert.Equal(10, result.PageSize);
        Assert.Equal(10, result.Items.Count);
        // Id descendente: la segunda página son los pacientes 19..10, igual que la pantalla los
        // mostraba antes de mover el paginado al servidor.
        Assert.Equal("Apellido19", result.Items.First().Apellido);
        Assert.Equal("Apellido10", result.Items.Last().Apellido);
    }

    [Fact]
    public async Task GetPagedAsync_SearchReachesPatientsOutsideTheFirstPage()
    {
        using var context = NewContext();
        await SeedAsync(context, 30);

        var result = await NewService(context).GetPagedAsync(page: 1, pageSize: 10, search: "Apellido25");

        Assert.Equal(1, result.Total);
        Assert.Single(result.Items);
        Assert.Equal("Apellido25", result.Items[0].Apellido);
    }

    [Fact]
    public async Task GetPagedAsync_SearchMatchesPartialTextIgnoringCase()
    {
        using var context = NewContext();
        await SeedAsync(context, 30);

        var result = await NewService(context).GetPagedAsync(page: 1, pageSize: 10, search: "apellido25");

        Assert.Equal(1, result.Total);
        Assert.Equal("Apellido25", result.Items[0].Apellido);
    }

    [Fact]
    public async Task GetPagedAsync_SearchByFullName_MatchesNameAndSurnameTogether()
    {
        using var context = NewContext();
        var paciente = Paciente(0);
        paciente.Nombre = "Ana";
        paciente.Apellido = "Perez";
        context.Pacientes.Add(paciente);
        context.Pacientes.Add(Paciente(1));
        await context.SaveChangesAsync();

        // La pantalla filtraba sobre "Nombre Apellido": buscar cada columna por separado pierde
        // el término con espacio.
        var result = await NewService(context).GetPagedAsync(page: 1, pageSize: 10, search: "Ana Perez");

        Assert.Equal(1, result.Total);
        Assert.Single(result.Items);
        Assert.Equal("Ana", result.Items[0].Nombre);
        Assert.Equal("Perez", result.Items[0].Apellido);
    }

    [Fact]
    public async Task GetPagedAsync_SearchByFullName_IsTranslatedByARelationalProvider()
    {
        using var database = new SqliteTestDatabase();
        await using var context = database.CreateContext();
        var paciente = Paciente(0);
        paciente.Nombre = "Ana";
        paciente.Apellido = "Perez";
        context.Pacientes.Add(paciente);
        await context.SaveChangesAsync();

        // Contra InMemory la expresión se evalúa en memoria y ocultaría un predicado que el motor
        // relacional no sabe traducir; SQLite obliga a generar SQL.
        var result = await NewService(context).GetPagedAsync(page: 1, pageSize: 10, search: "Ana Perez");

        Assert.Equal(1, result.Total);
        Assert.Equal("Ana", result.Items[0].Nombre);
    }

    [Fact]
    public async Task GetPagedAsync_PageSizeAboveTheCeiling_IsClampedByTheServer()
    {
        using var context = NewContext();
        await SeedAsync(context, 30);

        var result = await NewService(context).GetPagedAsync(page: 1, pageSize: 5000, search: null);

        Assert.Equal(100, result.PageSize);
        Assert.Equal(30, result.Items.Count);
    }

    [Theory]
    [InlineData(null)]
    [InlineData(0)]
    [InlineData(-7)]
    public async Task GetPagedAsync_InvalidPage_FallsBackToTheFirstPage(int? page)
    {
        using var context = NewContext();
        await SeedAsync(context, 5);

        var result = await NewService(context).GetPagedAsync(page, pageSize: 10, search: null);

        Assert.Equal(1, result.Page);
        Assert.Equal(5, result.Items.Count);
    }

    [Fact]
    public async Task GetEstadisticasAsync_BucketsByAgeAndByChannelWithoutTheClientAggregating()
    {
        using var context = NewContext();
        var hoy = DateTime.Today;

        void Add(int index, int edad, string? medio)
        {
            var paciente = Paciente(index);
            paciente.FechaNac = DateOnly.FromDateTime(hoy.AddYears(-edad));
            paciente.MedioPublicidad = medio!;
            context.Pacientes.Add(paciente);
        }

        Add(0, 10, "Instagram");
        Add(1, 25, "Instagram");
        Add(2, 35, "Facebook");
        Add(3, 45, "Facebook");
        Add(4, 55, "Radio");
        Add(5, 70, "");
        Add(6, 30, "  ");
        await context.SaveChangesAsync();

        var result = await NewService(context).GetEstadisticasAsync();

        Assert.Equal(7, result.Total);
        Assert.Equal(
            new[] { 1, 2, 1, 1, 1, 1 },
            result.PorEdad.Select(e => e.Cantidad).ToArray());
        Assert.Equal(
            new[] { "0-18", "19-30", "31-40", "41-50", "51-60", "61+" },
            result.PorEdad.Select(e => e.Rango).ToArray());

        Assert.Equal(2, result.PorMedioPublicidad.Single(m => m.Medio == "Instagram").Cantidad);
        // La cadena vacía y solo espacios son claves distintas en el motor; el reporte las
        // muestra juntas como "No especificado".
        var sinEspecificar = Assert.Single(result.PorMedioPublicidad, m => m.Medio == "No especificado");
        Assert.Equal(2, sinEspecificar.Cantidad);
    }

    [Fact]
    public async Task GetEstadisticasAsync_PatientWithoutBirthDate_CountsInTotalButNotInAnAgeRange()
    {
        using var context = NewContext();

        var conFecha = Paciente(0);
        conFecha.FechaNac = DateOnly.FromDateTime(DateTime.Today.AddYears(-30));
        context.Pacientes.Add(conFecha);
        context.Pacientes.Add(Paciente(1)); // sin FechaNac
        await context.SaveChangesAsync();

        var result = await NewService(context).GetEstadisticasAsync();

        Assert.Equal(2, result.Total);
        Assert.Equal(1, result.PorEdad.Sum(e => e.Cantidad));
    }
}
