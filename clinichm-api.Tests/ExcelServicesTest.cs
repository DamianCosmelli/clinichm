using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading;
using System.Threading.Tasks;
using clinichm_api.Data;
using clinichm_api.Services;
using Microsoft.Extensions.Logging.Abstractions;
using ClosedXML.Excel;
using DocumentFormat.OpenXml.InkML;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace clinichm_api.Tests
{
    public class ExcelServicesTest
    {
        private readonly ExcelServices _excelServices;

        private AppDbContext CreateNewContext()
        {
            var options = new DbContextOptionsBuilder<AppDbContext>()
                .UseInMemoryDatabase(Guid.NewGuid().ToString()) // Base de datos única por test
                .Options;

            return new AppDbContext(options);
        }
        

        public ExcelServicesTest()
        {
            using var context = CreateNewContext();
            _excelServices = new ExcelServices(context, NullLogger<ExcelServices>.Instance);
        }

        [Fact]
        public void GenerarExcelModelo_ModeloValido_GeneraArchivoExcel()
        {
            // Arrange
            string modelo = "Medicos";
            // Act
            var result = _excelServices.GenerarExcelModelo(modelo);

            // Assert
            Assert.NotNull(result);
            Assert.Equal("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", result.ContentType);
            Assert.Equal($"{modelo}_Plantilla.xlsx", result.FileDownloadName);
        }

        [Fact]
        public async Task CargarMasivoExcel_ArchivoValido_CargaDatosCorrectamente()
        {
            using var context = CreateNewContext();
            context.Database.EnsureCreated();
            var _excelServicesFile=new ExcelServices(context, NullLogger<ExcelServices>.Instance);

            // Arrange
            string modelo = "Medicos";
            var filePath = Path.Combine(AppContext.BaseDirectory, "Mocks", "Medicos_TestPlantilla.xlsx");
            using var stream = new FileStream(filePath, FileMode.Open, FileAccess.Read);
            // FormFile solo expone ContentType si trae la cabecera; el parser de multipart
            // siempre la agrega, así que el doble de prueba también debe hacerlo.
            var file = new FormFile(stream, 0, stream.Length, "file", Path.GetFileName(filePath))
            {
                Headers = new HeaderDictionary
                {
                    ["Content-Type"] = new Microsoft.Extensions.Primitives.StringValues(
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
                }
            };
        
            // Act
            var (registrosExitosos, errores) = await _excelServicesFile.CargarMasivoExcel(modelo, file);

            // Assert
            Assert.Equal(4, registrosExitosos);
            Assert.Empty(errores);
        }

        [Fact]
        public async Task CargarMasivoExcel_ErrorDeGuardado_NoDevuelveElMensajeDelMotor()
        {
            using var context = new FailingSaveDbContext(
                new DbContextOptionsBuilder<AppDbContext>()
                    .UseInMemoryDatabase(Guid.NewGuid().ToString())
                    .Options);
            var excelServices = new ExcelServices(context, NullLogger<ExcelServices>.Instance);

            var filePath = Path.Combine(AppContext.BaseDirectory, "Mocks", "Medicos_TestPlantilla.xlsx");
            using var stream = new FileStream(filePath, FileMode.Open, FileAccess.Read);
            var file = new FormFile(stream, 0, stream.Length, "file", Path.GetFileName(filePath))
            {
                Headers = new HeaderDictionary
                {
                    ["Content-Type"] = new Microsoft.Extensions.Primitives.StringValues(
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
                }
            };

            var (registrosExitosos, errores) = await excelServices.CargarMasivoExcel("Medicos", file);

            Assert.Equal(0, registrosExitosos);
            Assert.Equal(4, errores.Count);

            // El detalle del motor solo vive en el log: ni tabla, ni clave, ni mensaje de MySQL.
            foreach (var error in errores)
            {
                var payload = System.Text.Json.JsonSerializer.Serialize(error);

                Assert.DoesNotContain("MySql", payload, StringComparison.OrdinalIgnoreCase);
                Assert.DoesNotContain("Duplicate entry", payload);
                Assert.DoesNotContain("PRIMARY", payload);
                Assert.Contains("No se pudo guardar", payload);
            }
        }

        /// <summary>Contexto que falla al guardar, como lo haría MySQL ante una clave duplicada.</summary>
        private sealed class FailingSaveDbContext : AppDbContext
        {
            public FailingSaveDbContext(DbContextOptions<AppDbContext> options) : base(options)
            {
            }

            public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default) =>
                Task.FromException<int>(new DbUpdateException(
                    "An error occurred while saving the entity changes.",
                    new Exception("MySqlException: Duplicate entry '1' for key 'PRIMARY'")));
        }

    }
}
