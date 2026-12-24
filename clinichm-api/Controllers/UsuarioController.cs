using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using System.Collections.Generic;
using System.Threading.Tasks;
using clinichm_api.DTOs;
using clinichm_api.Services;
using clinichm_api.Utils;

namespace clinichm_api.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Policy = AuthPolicies.UsersManage)]
    public class UsuarioController : ControllerBase
    {
        private readonly IUsuarioService _usuarioService;

        public UsuarioController(IUsuarioService usuarioService)
        {
            _usuarioService = usuarioService;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<UsuarioResponseDTO>>> GetAll() => Ok(await _usuarioService.GetAllAsync());

        [HttpGet("{id}")]
        public async Task<ActionResult<UsuarioDTO>> GetById(int id)
        {
            var usuario = await _usuarioService.GetByIdAsync(id);
            return usuario == null ? NotFound() : Ok(usuario);
        }

        [HttpPost]
        public async Task<ActionResult<UsuarioResponseDTO>> Create(UsuarioDTO UsuarioDTO)
        {
            PasswordPolicy.EnsureValid(UsuarioDTO.Password);
            var newUsuario = await _usuarioService.AddAsync(UsuarioDTO);
            return CreatedAtAction(nameof(GetAll), new { id = newUsuario!.Id }, newUsuario);
        }

        [HttpPut("{id}")]
        public async Task<ActionResult<UsuarioResponseDTO>> Update(int id, UsuarioDTO UsuarioDTO)
        {
            if (!string.IsNullOrEmpty(UsuarioDTO.Password))
            {
                PasswordPolicy.EnsureValid(UsuarioDTO.Password);
            }

            var updateUsuario = await _usuarioService.UpdateAsync(id, UsuarioDTO);
            return updateUsuario == null ? NotFound() : Ok(updateUsuario);
        }

        [HttpDelete("{id}")]
        public async Task<ActionResult> Delete(int id) =>
            await _usuarioService.DeleteAsync(id) ? NoContent() : NotFound();

        // El ciclo de sesión (login/logout/cambio de contraseña) vive en AuthController.
    }
}
