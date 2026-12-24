using System;
using System.Security.Claims;
using System.Threading.Tasks;
using clinichm_api.Data;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.DependencyInjection;

namespace clinichm_api.Utils;

/// <summary>
/// Validación de la cookie de sesión. La cookie es autocontenida; en cada request
/// se compara su claim <c>stamp</c> contra <c>Usuario.SecurityStamp</c> y se exige
/// que la cuenta siga activa. El estado se cachea 60 s para no consultar la base en
/// cada llamada; quien rota el stamp invalida esa entrada explícitamente.
/// </summary>
public static class CookieAuthEvents
{
    public const string StampClaim = "stamp";
    public const string AuthTimeClaim = "auth_time";

    public static readonly TimeSpan AbsoluteSessionLifetime = TimeSpan.FromHours(12);
    public static readonly TimeSpan SecurityStateCacheDuration = TimeSpan.FromSeconds(60);

    public static string SecurityStateCacheKey(int userId) => $"auth-security-state:{userId}";

    public static async Task ValidatePrincipal(CookieValidatePrincipalContext context)
    {
        var principal = context.Principal;
        var idValue = principal?.FindFirstValue(ClaimTypes.NameIdentifier);
        var stamp = principal?.FindFirstValue(StampClaim);
        var authTimeValue = principal?.FindFirstValue(AuthTimeClaim);

        if (!int.TryParse(idValue, out var userId) ||
            string.IsNullOrEmpty(stamp) ||
            !long.TryParse(authTimeValue, out var authTimeUnix))
        {
            await Reject(context);
            return;
        }

        var issuedAt = DateTimeOffset.FromUnixTimeSeconds(authTimeUnix);
        if (DateTimeOffset.UtcNow - issuedAt > AbsoluteSessionLifetime)
        {
            await Reject(context);
            return;
        }

        var cache = context.HttpContext.RequestServices.GetRequiredService<IMemoryCache>();
        var state = await cache.GetOrCreateAsync(
            SecurityStateCacheKey(userId),
            async entry =>
            {
                entry.AbsoluteExpirationRelativeToNow = SecurityStateCacheDuration;
                var db = context.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
                return await db.Usuario
                    .AsNoTracking()
                    .Where(user => user.Id == userId)
                    .Select(user => new UserSecurityState(user.SecurityStamp, user.Activo))
                    .FirstOrDefaultAsync();
            });

        if (state is null ||
            !state.Activo ||
            !string.Equals(state.SecurityStamp, stamp, StringComparison.Ordinal))
        {
            await Reject(context);
        }
    }

    private static async Task Reject(CookieValidatePrincipalContext context)
    {
        context.RejectPrincipal();
        await context.HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
    }

    public sealed record UserSecurityState(string? SecurityStamp, bool Activo);
}
