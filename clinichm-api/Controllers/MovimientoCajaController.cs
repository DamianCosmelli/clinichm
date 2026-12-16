using clinichm_api.Data;
using clinichm_api.DTOs;
using clinichm_api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using clinichm_api.Utils;

namespace clinichm_api.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Policy = AuthPolicies.CashOperate)]
    public class MovimientoCajaController : ControllerBase
    {
        private readonly IMovimientoCajaService _service;
        private readonly ICobrosService _cobroService;
        private readonly IExcelService _excelService;

        public MovimientoCajaController(IMovimientoCajaService service, ICobrosService cobroService, IExcelService excelService)
        {
            _service = service;
            _cobroService = cobroService;
            _excelService = excelService;
        }

        /// <summary>
        /// Página de movimientos. Los filtros del panel de caja se resuelven acá y no en el
        /// navegador: filtrar en el cliente obligaría a descargar la tabla completa, que es
        /// justamente lo que este listado deja de hacer.
        /// </summary>
        [HttpGet]
        public async Task<ActionResult<PagedResult<MovimientoCajaResponseDTO>>> GetAll(
            [FromQuery] int? page,
            [FromQuery] int? pageSize,
            [FromQuery] string? tipoMovimiento,
            [FromQuery] int? medioPago,
            [FromQuery] int? sucursal,
            [FromQuery] int? mes,
            [FromQuery] int? idCierreCaja) =>
            Ok(await _service.GetPagedAsync(page, pageSize, tipoMovimiento, medioPago, sucursal, mes, idCierreCaja));

        /// <summary>Totales del panel de caja para el filtro vigente, ya sumados por el servidor.</summary>
        [HttpGet("resumen")]
        public async Task<ActionResult<MovimientoCajaResumenDTO>> GetResumen(
            [FromQuery] string? tipoMovimiento,
            [FromQuery] int? medioPago,
            [FromQuery] int? sucursal,
            [FromQuery] int? mes) =>
            Ok(await _service.GetResumenAsync(tipoMovimiento, medioPago, sucursal, mes));

        /// <summary>
        /// Movimientos de un cierre. Está acotado por clave, así que devuelve el conjunto completo:
        /// el cierre calcula sus totales sobre todos sus movimientos, no sobre una página.
        /// </summary>
        [HttpGet("cierre/{idCierreCaja:int}")]
        public async Task<ActionResult<IEnumerable<MovimientoCajaResponseDTO>>> GetByCierre(int idCierreCaja) =>
            Ok(await _service.GetByCierreAsync(idCierreCaja));

        [HttpGet("{id:int}")]
        public async Task<ActionResult<MovimientoCajaResponseDTO>> GetById(int id)
        {
            var movimientoCaja = await _service.GetByIdAsync(id);
            return movimientoCaja == null ? NotFound() : Ok(movimientoCaja);
        }

        [HttpPost]
        public async Task<ActionResult<MovimientoCajaResponseDTO>> Create(MovimientoCajaDTO movimientoCajaDto)
        {
            var newMovimiento = await _service.AddAsync(movimientoCajaDto);
            return CreatedAtAction(nameof(GetById), new { id = newMovimiento.Id }, newMovimiento);
        }

        [HttpPut("{id}")]
        public async Task<ActionResult<MovimientoCajaResponseDTO>> Update(int id, MovimientoCajaDTO movimientoCajaDto)
        {
            var updateMovimiento = await _service.UpdateAsync(id, movimientoCajaDto);
            return updateMovimiento == null ? NotFound() : Ok(updateMovimiento);
        }

        [HttpDelete("{id}")]
        public async Task<ActionResult> Delete(int id) =>
            await _service.DeleteAsync(id) ? NoContent() : NotFound();

        [HttpPost("procesar-pago")]
        public async Task<ActionResult<CobrosRespDto>> ProcesarPago(CobrosDTO cobro)
        {
            var newCobro = await _cobroService.ProcesarCobro(cobro);
            return CreatedAtAction(nameof(GetById), new { id = newCobro.Id }, newCobro);
        }

        // si se pasa sucarsal = 0 trae todas las sucursales
        [HttpGet("hoy")]
        public async Task<IActionResult> MovimientosyComisiones([FromQuery] int sucursal=0)
        {
            var movYcom = await _service.MovimientosyComisiones(sucursal);
            return _excelService.GenerarExcelMovientosYcomisiones(movYcom);
        }
    }
}
