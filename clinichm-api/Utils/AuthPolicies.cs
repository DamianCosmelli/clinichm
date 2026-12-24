using System;
using System.Collections.Generic;
using System.Linq;

namespace clinichm_api.Utils;

/// <summary>
/// Única fuente de verdad de las políticas de capacidad y de los roles que las
/// satisfacen. Los nombres de política son código; los roles siguen siendo datos
/// (<c>Rol.Nombre</c>), de modo que la matriz se mantiene en un solo lugar.
/// </summary>
public static class AuthPolicies
{
    public const string UsersManage = "Users.Manage";
    public const string CatalogManage = "Catalog.Manage";
    public const string AppointmentsManage = "Appointments.Manage";
    public const string ReceptionManage = "Reception.Manage";
    public const string CashOperate = "Cash.Operate";
    public const string StockManage = "Stock.Manage";
    public const string ReportsRead = "Reports.Read";
    public const string AdminHealth = "Admin.Health";

    public static readonly IReadOnlyDictionary<string, string[]> Roles =
        new Dictionary<string, string[]>(StringComparer.Ordinal)
        {
            [UsersManage] = new[] { "Admin" },
            [CatalogManage] = new[] { "Admin" },
            [AppointmentsManage] = new[] { "Admin", "Turnos", "Recepcion" },
            [ReceptionManage] = new[] { "Admin", "Recepcion" },
            [CashOperate] = new[] { "Admin", "Caja" },
            [StockManage] = new[] { "Admin", "Stock" },
            [ReportsRead] = new[] { "Admin", "Recepcion", "Turnos", "Caja", "Stock" },
            [AdminHealth] = new[] { "Admin" },
        };

    public static IReadOnlyList<string> All => Roles.Keys.ToArray();

    /// <summary>
    /// Políticas efectivas de un rol. La UI las recibe desde <c>GET /api/auth/me</c>
    /// para no duplicar la matriz, pero la decisión real siempre la toma el servidor.
    /// </summary>
    public static IReadOnlyList<string> PermissionsFor(string? role)
    {
        if (string.IsNullOrEmpty(role))
        {
            return Array.Empty<string>();
        }

        return Roles
            .Where(pair => pair.Value.Contains(role, StringComparer.Ordinal))
            .Select(pair => pair.Key)
            .ToArray();
    }
}
