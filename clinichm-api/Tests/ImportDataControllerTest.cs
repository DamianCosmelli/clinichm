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
using System.IO;
using System.Threading.Tasks;
using Xunit;

namespace clinichm_api.Tests
{
    public class ImportDataControllerTest
    {
        private AppDbContext CreateNewContext()
        {
            var options = new DbContextOptionsBuilder<AppDbContext>()
                .UseInMemoryDatabase(Guid.NewGuid().ToString()) // Base de datos única por test
                .Options;

            return new AppDbContext(options);
        }

        private static ImportDataController CreateController(AppDbContext context) =>
            new ImportDataController(
                new ExcelServices(context, NullLogger<ExcelServices>.Instance),
                NullLogger<ImportDataController>.Instance);

        private static Stream BuildWorkbook(string[] headers, params string[][] rows)
        {
            using var workbook = new XLWorkbook();
            var sheet = workbook.Worksheets.Add("Datos");
            for (int col = 0; col < headers.Length; col++)
                sheet.Cell(1, col + 1).Value = headers[col];
            for (int row = 0; row < rows.Length; row++)
                for (int col = 0; col < rows[row].Length; col++)
                    sheet.Cell(row + 2, col + 1).Value = rows[row][col];

            var stream = new MemoryStream();
            workbook.SaveAs(stream);
            stream.Position = 0;
            return stream;
        }

        private static FormFile BuildFile(Stream stream, string fileName, string contentType = ImportLimits.XlsxContentType) =>
            new FormFile(stream, 0, stream.Length, "file", fileName)
            {
                Headers = new HeaderDictionary { ["Content-Type"] = new StringValues(contentType) }
            };

        private static readonly string[] MedicosHeaders = { "Nombre", "Apellido", "Matricula", "SucursalId", "RoleId" };

        [Fact]
        public async Task CargarMasivo_ValidFile_PersistsRows()
        {
            using var context = CreateNewContext();
            var controller = CreateController(context);
            using var stream = BuildWorkbook(MedicosHeaders,
                new[] { "Ana", "Perez", "MP-001", "1", "1" },
                new[] { "Luis", "Gomez", "MP-002", "1", "1" });

            var result = await controller.CargarMasivo("Medicos", BuildFile(stream, "Medicos.xlsx"));

            var okResult = Assert.IsType<OkObjectResult>(result);
            Assert.Contains("2 registros cargados en Medicos con éxito.", okResult.Value?.ToString());
            Assert.Equal(2, context.Medicos.Count());
        }

        [Fact]
        public async Task CargarMasivo_ModelOutsideWhitelist_Returns400()
        {
            using var context = CreateNewContext();
            var controller = CreateController(context);
            using var stream = BuildWorkbook(MedicosHeaders, new[] { "Ana", "Perez", "MP-001", "1", "1" });

            var result = await controller.CargarMasivo("Usuario", BuildFile(stream, "Usuarios.xlsx"));

            var objectResult = Assert.IsType<ObjectResult>(result);
            Assert.Equal(StatusCodes.Status400BadRequest, objectResult.StatusCode);
            Assert.Empty(context.Usuario);
        }

        [Fact]
        public async Task CargarMasivo_FileOverLimit_Returns413()
        {
            using var context = CreateNewContext();
            var controller = CreateController(context);
            using var stream = BuildWorkbook(MedicosHeaders);
            var oversized = new FormFile(Stream.Null, 0, ImportLimits.MaxFileSizeBytes + 1, "file", "Medicos.xlsx")
            {
                Headers = new HeaderDictionary { ["Content-Type"] = new StringValues(ImportLimits.XlsxContentType) }
            };

            var result = await controller.CargarMasivo("Medicos", oversized);

            var objectResult = Assert.IsType<ObjectResult>(result);
            Assert.Equal(StatusCodes.Status413PayloadTooLarge, objectResult.StatusCode);
        }

        [Fact]
        public async Task CargarMasivo_UnsupportedExtension_Returns400()
        {
            using var context = CreateNewContext();
            var controller = CreateController(context);
            using var stream = BuildWorkbook(MedicosHeaders, new[] { "Ana", "Perez", "MP-001", "1", "1" });

            var result = await controller.CargarMasivo("Medicos", BuildFile(stream, "Medicos.csv", "text/csv"));

            var objectResult = Assert.IsType<ObjectResult>(result);
            Assert.Equal(StatusCodes.Status400BadRequest, objectResult.StatusCode);
        }

        [Fact]
        public async Task CargarMasivo_UnsupportedContentType_Returns400()
        {
            using var context = CreateNewContext();
            var controller = CreateController(context);
            using var stream = BuildWorkbook(MedicosHeaders, new[] { "Ana", "Perez", "MP-001", "1", "1" });

            var result = await controller.CargarMasivo("Medicos", BuildFile(stream, "Medicos.xlsx", "application/pdf"));

            var objectResult = Assert.IsType<ObjectResult>(result);
            Assert.Equal(StatusCodes.Status400BadRequest, objectResult.StatusCode);
        }

        [Fact]
        public async Task CargarMasivo_TooManyRows_Returns400()
        {
            using var context = CreateNewContext();
            var controller = CreateController(context);
            using var workbookStream = new MemoryStream();
            using (var workbook = new XLWorkbook())
            {
                var sheet = workbook.Worksheets.Add("Datos");
                for (int col = 0; col < MedicosHeaders.Length; col++)
                    sheet.Cell(1, col + 1).Value = MedicosHeaders[col];

                // Mark the last row as used beyond the row limit without materialising every row.
                sheet.Cell(ImportLimits.MaxRows + 2, 1).Value = "Ana";
                workbook.SaveAs(workbookStream);
            }
            workbookStream.Position = 0;

            var result = await controller.CargarMasivo("Medicos", BuildFile(workbookStream, "Medicos.xlsx"));

            var objectResult = Assert.IsType<ObjectResult>(result);
            Assert.Equal(StatusCodes.Status400BadRequest, objectResult.StatusCode);
        }

        [Fact]
        public void GenerarExcelModelo_ModelOutsideWhitelist_Returns400()
        {
            using var context = CreateNewContext();
            var controller = CreateController(context);

            var result = controller.GenerarExcelModelo("Usuario");

            var objectResult = Assert.IsType<ObjectResult>(result);
            Assert.Equal(StatusCodes.Status400BadRequest, objectResult.StatusCode);
        }
    }
}
