using clinichm_api.DTOs;

namespace clinichm_api.Services
{
    public interface IAuditStockService
    {
        /// <summary>
        /// Página de la auditoría de stock. El registro crece sin techo, así que no se devuelve la
        /// tabla completa.
        /// </summary>
        Task<PagedResult<AuditStockResponseDTO>> GetPagedAsync(int? page, int? pageSize);
    }
}
