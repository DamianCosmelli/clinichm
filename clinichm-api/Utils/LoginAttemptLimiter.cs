using System;
using Microsoft.Extensions.Caching.Memory;

namespace clinichm_api.Utils;

/// <summary>
/// Ventana de un minuto sobre intentos fallidos de login (ADR-001 §9.9). Cuenta por
/// usuario y por IP; al superar el máximo el controlador responde 429 antes de validar
/// credenciales. El contador se reinicia al autenticar correctamente.
/// </summary>
public sealed class LoginAttemptLimiter
{
    public const int MaxFailures = 5;

    private static readonly TimeSpan Window = TimeSpan.FromMinutes(1);
    private readonly IMemoryCache _cache;

    public LoginAttemptLimiter(IMemoryCache cache)
    {
        _cache = cache;
    }

    public bool IsBlocked(string? userName, string? ipAddress) =>
        Read(UserKey(userName)) >= MaxFailures || Read(IpKey(ipAddress)) >= MaxFailures;

    public void RegisterFailure(string? userName, string? ipAddress)
    {
        Increment(UserKey(userName));
        Increment(IpKey(ipAddress));
    }

    public void Reset(string? userName) => _cache.Remove(UserKey(userName));

    private int Read(string key) => _cache.TryGetValue(key, out int count) ? count : 0;

    private void Increment(string key)
    {
        var count = Read(key) + 1;
        _cache.Set(key, count, DateTimeOffset.UtcNow.Add(Window));
    }

    private static string UserKey(string? userName) =>
        $"login:user:{userName?.Trim().ToLowerInvariant()}";

    private static string IpKey(string? ipAddress) => $"login:ip:{ipAddress}";
}
