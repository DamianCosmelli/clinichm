using clinichm_api.DTOs;
using clinichm_api.Models;
using clinichm_api.Repositories;
using clinichm_api.Utils;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Linq;

namespace clinichm_api.Services.Implements
{
    public class AuditStockService : IAuditStockService
    {
        private readonly IRepository<AuditStock> _auditStockRepository;

        public AuditStockService(IRepository<AuditStock> repository)
        {
            _auditStockRepository = repository;
        }

        public async Task<PagedResult<AuditStockResponseDTO>> GetPagedAsync(int? page, int? pageSize)
        {
            var (pageNumber, size) = Pagination.Normalize(page, pageSize);

            var (items, total) = await _auditStockRepository.GetPagedAsync(
                pageNumber,
                size,
                null,
                q => q.OrderByDescending(a => a.Fecha).ThenByDescending(a => a.Id));

            return new PagedResult<AuditStockResponseDTO>
            {
                Items = items.Select(a => new AuditStockResponseDTO
                {
                    Id = a.Id,
                    Fecha = a.Fecha,
                    IdRegistro = a.IdRegistro,
                    CantPrevia = a.CantPrevia,
                    CantNueva = a.CantNueva,
                    TipoMovimiento = a.TipoMovimiento,
                    UsuarioId = a.UsuarioId
                }).ToList(),
                Total = total,
                Page = pageNumber,
                PageSize = size
            };
        }
    }
}
