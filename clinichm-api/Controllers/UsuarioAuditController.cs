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
    [Authorize(Policy = AuthPolicies.UsersManage)]
    public class UsuarioAuditController : ControllerBase
    {
        private readonly IUsuarioAuditService _usuarioAuditService;

        /// <summary>Máximo de usuarios por petición del endpoint por lote.</summary>
        public const int MaxUsersPerRequest = 200;

        public UsuarioAuditController(IUsuarioAuditService usuarioAuditService)
        {
            _usuarioAuditService = usuarioAuditService;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<UsuarioAuditDTO>>> GetAll() => Ok(await _usuarioAuditService.GetAllAsync());

        [HttpGet("{UsuarioId}")]
        public async Task<ActionResult<IEnumerable<UsuarioAuditRespDTO>>> GetSessionByUsuarioId(int UsuarioId) => Ok(await _usuarioAuditService.GetSessionByUserIdAsync(UsuarioId));

        /// <summary>
        /// Última sesión de cada usuario del lote, en una sola petición.
        /// `userIds=1&amp;userIds=2`.
        /// </summary>
        [HttpGet("sessions")]
        public async Task<ActionResult<IEnumerable<UsuarioAuditRespDTO>>> GetSessionsByUserIds([FromQuery] int[]? userIds)
        {
            if (userIds == null || userIds.Length == 0)
            {
                return BadRequest("El parámetro userIds es obligatorio.");
            }

            if (userIds.Length > MaxUsersPerRequest)
            {
                return BadRequest($"userIds admite hasta {MaxUsersPerRequest} ids por petición.");
            }

            return Ok(await _usuarioAuditService.GetLatestSessionsByUserIdsAsync(userIds));
        }


    }
}
