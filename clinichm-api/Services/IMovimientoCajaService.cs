using clinichm_api.DTOs;

namespace clinichm_api.Services
{
    public interface IMovimientoCajaService
    {
        /// <summary>
        /// Página de movimientos. El listado crece sin techo, así que nunca devuelve la tabla
        /// completa: los filtros de la pantalla viajan al servidor junto con la página.
        /// </summary>
        Task<PagedResult<MovimientoCajaResponseDTO>> GetPagedAsync(
            int? page,
            int? pageSize,
            string? tipoMovimiento,
            int? medioPago,
            int? sucursal,
            int? mes,
            int? idCierreCaja);

        /// <summary>Totales del panel de caja para el filtro vigente, calculados en el servidor.</summary>
        Task<MovimientoCajaResumenDTO> GetResumenAsync(
            string? tipoMovimiento,
            int? medioPago,
            int? sucursal,
            int? mes);

        /// <summary>
        /// Movimientos de un cierre. Está acotado por clave y no por un listado creciente, así que
        /// devuelve el conjunto completo: el cierre necesita sus totales, no una página.
        /// </summary>
        Task<List<MovimientoCajaResponseDTO>> GetByCierreAsync(int idCierreCaja);

        Task<MovimientoCajaResponseDTO?> GetByIdAsync(int id);
        Task<MovimientoCajaResponseDTO> AddAsync(MovimientoCajaDTO movimientoCajaDto);
        Task<MovimientoCajaResponseDTO> UpdateAsync(int id, MovimientoCajaDTO movimientoCajaDto);
        Task<bool> DeleteAsync(int id);
        Task<MovimientosYComisionesDTO> MovimientosyComisiones(int sucursal);
    }
}
