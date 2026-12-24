using clinichm_api.Models;

namespace clinichm_api.Services.Import
{
    /// <summary>
    /// Explicit allow-list of models accepted by the Excel import endpoints.
    /// The model name received from the client is only ever looked up here, so the
    /// endpoint can never resolve an arbitrary type by free name (for example Usuario).
    /// </summary>
    public static class ImportModelCatalog
    {
        private static readonly Dictionary<string, Func<object>> AllowedModels = new(StringComparer.OrdinalIgnoreCase)
        {
            ["Medicos"] = () => new Medicos(),
            ["Pacientes"] = () => new Pacientes(),
            ["Tratamientos"] = () => new Tratamientos(),
            ["Producto"] = () => new Producto(),
            ["CategoriaProd"] = () => new CategoriaProd(),
            ["MedioDePago"] = () => new MedioDePago(),
            ["Sucursales"] = () => new Sucursales(),
            ["Rol"] = () => new Rol(),
            ["Empleado"] = () => new Empleado(),
            ["RoleComision"] = () => new RoleComision(),
            ["MedicoTratamiento"] = () => new MedicoTratamiento(),
            ["TipoMovimiento"] = () => new TipoMovimiento(),
            ["EstadosTurnos"] = () => new EstadosTurnos()
        };

        public static IReadOnlyCollection<string> AllowedNames => AllowedModels.Keys;

        public static bool TryGetFactory(string? nombre, out Func<object> factory)
        {
            factory = null!;
            return !string.IsNullOrWhiteSpace(nombre) && AllowedModels.TryGetValue(nombre.Trim(), out factory!);
        }
    }
}
