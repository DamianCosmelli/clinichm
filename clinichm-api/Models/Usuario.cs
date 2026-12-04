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

    public int RolId {get; set;}

    public string? Celular {get; set;}

    public int SucursalID {get; set;}
}