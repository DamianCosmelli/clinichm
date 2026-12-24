namespace clinichm_api.Utils;

/// <summary>
/// Hash de contraseñas con BCrypt y workFactor 12 (prefijo <c>$2</c>).
/// </summary>
public static class PasswordHasher
{
    public const int WorkFactor = 12;

    public static string Hash(string password) =>
        BCrypt.Net.BCrypt.HashPassword(password, WorkFactor);

    public static bool IsBcryptHash(string? value) =>
        !string.IsNullOrEmpty(value) && value.StartsWith("$2", StringComparison.Ordinal);

    public static bool Verify(string password, string hash) =>
        BCrypt.Net.BCrypt.Verify(password, hash);
}
