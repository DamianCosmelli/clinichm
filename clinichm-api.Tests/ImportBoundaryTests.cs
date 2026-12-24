using clinichm_api.Controllers;
using clinichm_api.Data;
using clinichm_api.Services;
using clinichm_api.Services.Import;
using ClosedXML.Excel;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Primitives;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using Xunit;

namespace clinichm_api.Tests
{
    /// <summary>
    /// Boundary and allow-list regression tests for the Excel import endpoint.
    /// </summary>
    public class ImportBoundaryTests
    {
        private static AppDbContext CreateNewContext()
        {
            var options = new DbContextOptionsBuilder<AppDbContext>()
                .UseInMemoryDatabase(System.Guid.NewGuid().ToString())
                .Options;
            return new AppDbContext(options);
        }

        private static ImportDataController CreateController(AppDbContext context) =>
            new ImportDataController(
                new ExcelServices(context, NullLogger<ExcelServices>.Instance),
                NullLogger<ImportDataController>.Instance);

        private static FormFile BuildFile(Stream stream, string fileName) =>
            new FormFile(stream, 0, stream.Length, "file", fileName)
            {
                Headers = new HeaderDictionary { ["Content-Type"] = new StringValues(ImportLimits.XlsxContentType) }
            };

        [Theory]
        [InlineData("Usuario")]
        [InlineData("UsuarioAudit")]
        [InlineData("AuditStock")]
        [InlineData("MovimientoCaja")]
        [InlineData("CierreCaja")]
        [InlineData("PagoDeComisiones")]
        [InlineData("Vouchers")]
        [InlineData("CobroProductos")]
        [InlineData("Stock")]
        [InlineData("Turnos")]
        public void Catalog_DoesNotAllowSensitiveOrTransactionalModels(string modelo)
        {
            Assert.False(ImportModelCatalog.TryGetFactory(modelo, out _));
        }

        [Fact]
        public void Catalog_AllowsTheThirteenDeclaredModels()
        {
            var expected = new[]
            {
                "Medicos", "Pacientes", "Tratamientos", "Producto", "CategoriaProd", "MedioDePago",
                "Sucursales", "Rol", "Empleado", "RoleComision", "MedicoTratamiento", "TipoMovimiento",
                "EstadosTurnos"
            };

            Assert.Equal(expected.Length, ImportModelCatalog.AllowedNames.Count);
            foreach (var modelo in expected)
                Assert.True(ImportModelCatalog.TryGetFactory(modelo, out _), modelo);
        }

        [Fact]
        public void Limits_RequestCapLeavesRoomForMultipartOverhead()
        {
            Assert.True(ImportLimits.MaxRequestSizeBytes > ImportLimits.MaxFileSizeBytes);
        }

        [Fact]
        public async Task CargarMasivo_RowsAtTheLimit_IsAccepted()
        {
            using var context = CreateNewContext();
            var controller = CreateController(context);
            var headers = new[] { "Nombre", "Apellido", "Matricula", "SucursalId", "RoleId" };

            using var workbookStream = new MemoryStream();
            using (var workbook = new XLWorkbook())
            {
                var sheet = workbook.Worksheets.Add("Datos");
                for (int col = 0; col < headers.Length; col++)
                    sheet.Cell(1, col + 1).Value = headers[col];

                for (int row = 0; row < ImportLimits.MaxRows; row++)
                {
                    sheet.Cell(row + 2, 1).Value = $"Nombre{row}";
                    sheet.Cell(row + 2, 2).Value = "Apellido";
                    sheet.Cell(row + 2, 3).Value = $"MP-{row}";
                    sheet.Cell(row + 2, 4).Value = 1;
                    sheet.Cell(row + 2, 5).Value = 1;
                }

                workbook.SaveAs(workbookStream);
            }
            workbookStream.Position = 0;

            var result = await controller.CargarMasivo("Medicos", BuildFile(workbookStream, "Medicos.xlsx"));

            var okResult = Assert.IsType<OkObjectResult>(result);
            Assert.Contains($"{ImportLimits.MaxRows} registros cargados", okResult.Value?.ToString());
            Assert.Equal(ImportLimits.MaxRows, context.Medicos.Count());
        }
    }
}
