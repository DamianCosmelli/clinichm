using clinichm_api.Services;
using clinichm_api.Services.Import;
using clinichm_api.Utils;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace clinichm_api.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Policy = AuthPolicies.StockManage)]
    public class ImportDataController : ControllerBase
    {
        private readonly IExcelService _excelService;
        private readonly ILogger<ImportDataController> _logger;

        public ImportDataController(IExcelService excelService, ILogger<ImportDataController> logger)
        {
            _excelService = excelService;
            _logger = logger;
        }

        // Genera un archivo Excel con la estructura del modelo especificado.

        [HttpGet("modelexcel/{modelo}")]
        public IActionResult GenerarExcelModelo(string modelo)
        {
            try
            {
                return _excelService.GenerarExcelModelo(modelo);
            }
            catch (ImportValidationException ex)
            {
                return StatusCode(ex.StatusCode, new { message = ex.Message });
            }
        }

        /// Carga datos masivamente desde un archivo Excel y los guarda en la base de datos.
        [HttpPost("import/{modelo}")]
        [RequestSizeLimit(ImportLimits.MaxRequestSizeBytes)]
        public async Task<IActionResult> CargarMasivo(string modelo, IFormFile file)
        {
            try
            {
                var datos = await _excelService.CargarMasivoExcel(modelo, file);
                return Ok(new { message = $"{datos.Item1} registros cargados en {modelo} con éxito.", Error = datos.Item2 });
            }
            catch (ImportValidationException ex)
            {
                _logger.LogWarning("Importación rechazada ({Status}) para el modelo {Modelo}: {Motivo}",
                    ex.StatusCode, modelo, ex.Message);
                return StatusCode(ex.StatusCode, new { message = ex.Message });
            }
        }
    }
}
