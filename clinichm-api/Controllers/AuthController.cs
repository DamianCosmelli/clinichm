using System.Security.Claims;
using clinichm_api.DTOs;
using clinichm_api.Services;
using clinichm_api.Utils;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;

namespace clinichm_api.Controllers;

/// <summary>
/// Ciclo de vida de la sesión (ADR-001 §9.7). El login emite la cookie; el resto de
/// acciones trabajan sobre la sesión ya autenticada. La autorización de negocio vive
/// en las políticas por capacidad aplicadas a cada controlador.
/// </summary>
[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly IUsuarioService _usuarioService;
    private readonly IRolService _rolService;
    private readonly IUsuarioAuditService _usuarioAuditService;
    private readonly ISucursalService _sucursalService;
    private readonly IMemoryCache _memoryCache;
    private readonly LoginAttemptLimiter _loginAttempts;

    public AuthController(
        IUsuarioService usuarioService,
        IRolService rolService,
        IUsuarioAuditService usuarioAuditService,
        ISucursalService sucursalService,
        IMemoryCache memoryCache,
        LoginAttemptLimiter loginAttempts)
    {
        _usuarioService = usuarioService;
        _rolService = rolService;
        _usuarioAuditService = usuarioAuditService;
        _sucursalService = sucursalService;
        _memoryCache = memoryCache;
        _loginAttempts = loginAttempts;
    }

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<IActionResult> Login([FromBody] LoginRequest request)
    {
        if (request is null ||
            string.IsNullOrWhiteSpace(request.UserName) ||
            string.IsNullOrEmpty(request.Password))
        {
            return BadRequest(new { message = "Debe proporcionar un nombre de usuario y contraseña." });
        }

        var ipAddress = HttpContext.Connection.RemoteIpAddress?.ToString();
        if (_loginAttempts.IsBlocked(request.UserName, ipAddress))
        {
            return StatusCode(
                StatusCodes.Status429TooManyRequests,
                new { message = "Demasiados intentos fallidos. Intente nuevamente en un minuto." });
        }

        var usuario = await _usuarioService.ValidateCredentialsAsync(new UsuarioAuthDTO
        {
            UserName = request.UserName,
            Password = request.Password
        });

        // Mismo 401 para usuario inexistente y contraseña incorrecta: no se revela
        // si la cuenta existe.
        if (usuario is null)
        {
            _loginAttempts.RegisterFailure(request.UserName, ipAddress);
            return Unauthorized(new { message = "Usuario o contraseña incorrectos." });
        }

        _loginAttempts.Reset(request.UserName);

        var rol = await ResolveRoleAsync(usuario.RolId);
        var principal = BuildPrincipal(usuario, rol);

        await HttpContext.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            principal,
            new AuthenticationProperties { IsPersistent = true });

        _memoryCache.Remove(CookieAuthEvents.SecurityStateCacheKey(usuario.Id));

        await _usuarioAuditService.AddAsync(new UsuarioAuditReqDTO { UsuarioId = usuario.Id }, HttpContext);

        return Ok(await BuildMeAsync(usuario.Id, usuario.UserName, usuario.Nombre, usuario.Apellido, rol, usuario.RolId, usuario.SucursalID));
    }

    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        if (TryGetUserId(out var userId))
        {
            await _usuarioAuditService.UpdateAsync(new UsuarioAuditReqDTO { UsuarioId = userId });
            // La cookie es autocontenida: rotar el stamp invalida cualquier copia
            // reutilizada después del logout.
            await _usuarioService.RevokeSessionsAsync(userId);
            _memoryCache.Remove(CookieAuthEvents.SecurityStateCacheKey(userId));
        }

        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return NoContent();
    }

    [HttpGet("me")]
    public async Task<IActionResult> Me()
    {
        if (!TryGetUserId(out var userId))
        {
            return Unauthorized();
        }

        var rol = User.FindFirstValue(ClaimTypes.Role) ?? "Guest";
        var rolId = int.TryParse(User.FindFirstValue("rol_id"), out var parsedRol)
            ? parsedRol
            : 0;
        var sucursalId = int.TryParse(User.FindFirstValue("sucursal_id"), out var parsedSucursal)
            ? parsedSucursal
            : 0;

        return Ok(await BuildMeAsync(
            userId,
            User.FindFirstValue(ClaimTypes.Name),
            User.FindFirstValue("nombre"),
            User.FindFirstValue("apellido"),
            rol,
            rolId,
            sucursalId));
    }

    [HttpPost("change-password")]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordRequest request)
    {
        if (!TryGetUserId(out var userId))
        {
            return Unauthorized();
        }

        if (request is null || string.IsNullOrEmpty(request.CurrentPassword))
        {
            return BadRequest(new { message = "Debe proporcionar la contraseña actual y la nueva." });
        }

        if (!PasswordPolicy.IsValid(request.NewPassword))
        {
            return BadRequest(new { message = PasswordPolicy.Message });
        }

        var changed = await _usuarioService.ChangePasswordAsync(
            userId,
            request.CurrentPassword,
            request.NewPassword!);

        if (!changed)
        {
            return BadRequest(new { message = "La contraseña actual no coincide." });
        }

        _memoryCache.Remove(CookieAuthEvents.SecurityStateCacheKey(userId));

        var usuario = await _usuarioService.GetAuthUserByIdAsync(userId);
        if (usuario is null)
        {
            await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return Unauthorized();
        }

        // Reemite la sesión actual con el stamp rotado; las cookies anteriores quedan inválidas.
        var rol = await ResolveRoleAsync(usuario.RolId);
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        await HttpContext.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            BuildPrincipal(usuario, rol),
            new AuthenticationProperties { IsPersistent = true });

        return Ok(await BuildMeAsync(usuario.Id, usuario.UserName, usuario.Nombre, usuario.Apellido, rol, usuario.RolId, usuario.SucursalID));
    }

    [HttpPost("users/{id:int}/reset-password")]
    [Authorize(Policy = AuthPolicies.UsersManage)]
    public async Task<IActionResult> ResetPassword(int id, [FromBody] ResetPasswordRequest request)
    {
        if (request is null || !PasswordPolicy.IsValid(request.NewPassword))
        {
            return BadRequest(new { message = PasswordPolicy.Message });
        }

        var reset = await _usuarioService.ResetPasswordAsync(id, request.NewPassword!);
        if (!reset)
        {
            return NotFound();
        }

        _memoryCache.Remove(CookieAuthEvents.SecurityStateCacheKey(id));
        return NoContent();
    }

    private async Task<string> ResolveRoleAsync(int rolId)
    {
        var rol = await _rolService.GetByIdAsync(rolId);
        return rol?.Nombre ?? "Guest";
    }

    private bool TryGetUserId(out int userId) =>
        int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out userId);

    private static ClaimsPrincipal BuildPrincipal(UsuarioFullDTO usuario, string role)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, usuario.Id.ToString()),
            new(ClaimTypes.Name, usuario.UserName ?? string.Empty),
            new(ClaimTypes.Role, role),
            new("nombre", usuario.Nombre ?? string.Empty),
            new("apellido", usuario.Apellido ?? string.Empty),
            new("rol_id", usuario.RolId.ToString()),
            new("sucursal_id", usuario.SucursalID.ToString()),
            new(CookieAuthEvents.AuthTimeClaim, DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString()),
            new(CookieAuthEvents.StampClaim, usuario.SecurityStamp ?? string.Empty)
        };

        return new ClaimsPrincipal(new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme));
    }

    /// <summary>
    /// Datos de sesión que consume la UI. Incluye el nombre de la sucursal porque
    /// <c>GET /api/Sucursales</c> exige <c>Catalog.Manage</c> y los roles operativos
    /// igual necesitan mostrarla.
    /// </summary>
    private async Task<object> BuildMeAsync(
        int id,
        string? userName,
        string? nombre,
        string? apellido,
        string role,
        int rolId,
        int sucursalId)
    {
        var sucursal = sucursalId > 0
            ? await _sucursalService.GetByIdAsync(sucursalId)
            : null;

        return new
        {
            id,
            userName,
            nombre,
            apellido,
            role,
            rolId,
            sucursalId,
            sucursal = sucursal?.Nombre ?? string.Empty,
            permissions = AuthPolicies.PermissionsFor(role)
        };
    }
}
