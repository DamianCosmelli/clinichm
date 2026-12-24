using clinichm_api.DTOs;
using clinichm_api.Models;
using System;
using System.Collections.Generic;
using System.Linq.Expressions;
using System.Threading.Tasks;

namespace clinichm_api.Repositories
{
    public interface IMovimientoCajaRepository : IRepository<MovimientoCaja>
    {
        Task<MovimientosYComisionesDTO> GetMovimientosYComisionesHoy(int sucursal);

        /// <summary>
        /// Columnas mínimas de los movimientos que cumplen el filtro, para calcular los totales del
        /// panel de caja sin descargar las filas completas.
        /// </summary>
        Task<List<MovimientoCajaAgregadoDTO>> GetAgregadoAsync(
            Expression<Func<MovimientoCaja, bool>> filtro);

        /// <summary>Movimientos de un cierre. Están acotados por clave, no por un listado creciente.</summary>
        Task<List<MovimientoCaja>> GetByCierreAsync(int idCierreCaja);
    }
}
