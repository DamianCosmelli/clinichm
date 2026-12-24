using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using clinichm_api.Utils;
using clinichm_api.DTOs;
using clinichm_api.Services;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace clinichm_api.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Policy = AuthPolicies.StockManage)]
    public class AuditStockController : ControllerBase
    {
        private readonly IAuditStockService _auditStockService;

        public AuditStockController(IAuditStockService auditStockService)
        {
            _auditStockService = auditStockService;
        }

        [HttpGet]
        public async Task<ActionResult<PagedResult<AuditStockResponseDTO>>> GetAll(
            [FromQuery] int? page,
            [FromQuery] int? pageSize)
        {
            var result = await _auditStockService.GetPagedAsync(page, pageSize);
            return Ok(result);
        }
    }
}
