using Microsoft.AspNetCore.Http;

namespace clinichm_api.Utils;

/// <summary>
/// Regla única de contraseña, aplicada en el servidor. No restringe el juego de
/// caracteres a propósito: cualquier combinación de 12 a 128 caracteres es válida.
/// </summary>
public static class PasswordPolicy
{
    public const int MinLength = 12;
    public const int MaxLength = 128;
    public const string Message = "La contraseña debe tener entre 12 y 128 caracteres.";

    public static bool IsValid(string? password) =>
        password is not null && password.Length >= MinLength && password.Length <= MaxLength;

    public static void EnsureValid(string? password)
    {
        if (!IsValid(password))
        {
            throw new BadHttpRequestException(Message);
        }
    }
}
