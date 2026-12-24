using System.ComponentModel.DataAnnotations.Schema;
namespace clinichm_api.Models;

public class Usuario
{
    public int Id {get; set;}

    public string? UserName {get; set;}

    public string? Nombre {get; set;}

    public string? Apellido {get; set;}

    // BCrypt hash (workFactor 12, prefijo $2). Nunca se descifra en lectura.
    public string? PasswordHash {get; set;}

    // GUID que rota al cambiar contraseña, rol o al forzar el cierre de sesiones.
    // OnValidatePrincipal compara este valor con el claim "stamp" de la cookie.
    public string SecurityStamp {get; set;} = string.Empty;

    // Una cuenta inactiva conserva sus datos pero no puede iniciar sesión ni
    // seguir usando una cookie emitida antes de la desactivación.
    public bool Activo {get; set;} = true;

    public int RolId {get; set;}

    public string? Celular {get; set;}

    public int SucursalID {get; set;}
}