using clinichm_api.DTOs;
using clinichm_api.Models;
using clinichm_api.Data;
using clinichm_api.Repositories;
using clinichm_api.Utils;
using Microsoft.EntityFrameworkCore;
using Serilog;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Linq.Expressions;

namespace clinichm_api.Services.Implements
{
    public class MovimientoCajaService : IMovimientoCajaService
    {
        private readonly IMovimientoCajaRepository _repository;
        private readonly IRepository<CobroNotas> _repositoryCobroNotas;
        private readonly IDolarService _dolarService;

        public MovimientoCajaService(IMovimientoCajaRepository repository,
        IDolarService dolarService,
        IRepository<CobroNotas> repositoryCobroNotas)
        {
            _repository = repository;
            _dolarService = dolarService;
            _repositoryCobroNotas = repositoryCobroNotas;
        }

        public async Task<PagedResult<MovimientoCajaResponseDTO>> GetPagedAsync(
            int? page,
            int? pageSize,
            string? tipoMovimiento,
            int? medioPago,
            int? sucursal,
            int? mes,
            int? idCierreCaja)
        {
            try
            {
                var (pageNumber, size) = Pagination.Normalize(page, pageSize);
                var filtro = BuildFilter(tipoMovimiento, medioPago, sucursal, mes, idCierreCaja);

                var (items, total) = await _repository.GetPagedAsync(
                    pageNumber,
                    size,
                    filtro,
                    q => q.OrderByDescending(m => m.FechaHora).ThenByDescending(m => m.Id));

                var notas = await GetNotasByMovRelationAsync(items.Select(m => m.MovRelation));

                return new PagedResult<MovimientoCajaResponseDTO>
                {
                    Items = items.Select(m => ToResponse(m, notas)).ToList(),
                    Total = total,
                    Page = pageNumber,
                    PageSize = size
                };
            }
            catch (DbUpdateException dbEx)
            {
                throw new Exception("Error en la base de datos", dbEx);
            }
            catch (Exception ex)
            {
                throw new Exception("Error al obtener los movimientos de caja paginados", ex);
            }
        }

        public async Task<MovimientoCajaResumenDTO> GetResumenAsync(
            string? tipoMovimiento,
            int? medioPago,
            int? sucursal,
            int? mes)
        {
            try
            {
                var filtro = BuildFilter(tipoMovimiento, medioPago, sucursal, mes, null);
                var filas = await _repository.GetAgregadoAsync(filtro);

                var totalesPorMedio = new Dictionary<int, decimal>();
                foreach (var fila in filas)
                {
                    var monto = EsEgreso(fila.TipoMovimiento) ? -Math.Abs(fila.Monto) : fila.Monto;
                    totalesPorMedio[fila.IdMedioPago] = totalesPorMedio.TryGetValue(fila.IdMedioPago, out var acumulado)
                        ? acumulado + monto
                        : monto;
                }

                return new MovimientoCajaResumenDTO
                {
                    TotalesPorMedio = totalesPorMedio
                        .Select(t => new MovimientoCajaTotalPorMedioDTO
                        {
                            IdMedioPago = t.Key,
                            Total = t.Value
                        })
                        .OrderBy(t => t.IdMedioPago)
                        .ToList(),
                    // Efectivo Dólar (2) y Sin Cargo (6) no suman a los ingresos: nunca entró plata
                    // por ellos. Es la misma regla que aplicaba la pantalla.
                    IngresosTotales = totalesPorMedio
                        .Where(t => t.Key != 2 && t.Key != 6)
                        .Sum(t => t.Value),
                    SerieMontos = filas
                        .Where(f => f.IdMedioPago != 2 && f.IdMedioPago != 6)
                        .Select(f => f.Monto)
                        .ToList()
                };
            }
            catch (DbUpdateException dbEx)
            {
                throw new Exception("Error en la base de datos", dbEx);
            }
            catch (Exception ex)
            {
                throw new Exception("Error al calcular el resumen de la caja", ex);
            }
        }

        public async Task<List<MovimientoCajaResponseDTO>> GetByCierreAsync(int idCierreCaja)
        {
            try
            {
                var movimientos = await _repository.GetByCierreAsync(idCierreCaja);
                var notas = await GetNotasByMovRelationAsync(movimientos.Select(m => m.MovRelation));

                return movimientos.Select(m => ToResponse(m, notas)).ToList();
            }
            catch (DbUpdateException dbEx)
            {
                throw new Exception("Error en la base de datos", dbEx);
            }
            catch (Exception ex)
            {
                throw new Exception($"Error al obtener los movimientos del cierre {idCierreCaja}", ex);
            }
        }

        /// <summary>
        /// Filtro del panel de caja. Las condiciones nulas se evalúan como constantes, así que el
        /// motor solo recibe los predicados que el usuario eligió.
        /// </summary>
        private static Expression<Func<MovimientoCaja, bool>> BuildFilter(
            string? tipoMovimiento,
            int? medioPago,
            int? sucursal,
            int? mes,
            int? idCierreCaja)
        {
            var tipo = string.IsNullOrWhiteSpace(tipoMovimiento) ? null : tipoMovimiento.Trim().ToLower();

            return m =>
                (tipo == null || m.TipoMovimiento.ToLower() == tipo) &&
                (medioPago == null || m.IdMedioPago == medioPago) &&
                (sucursal == null || m.IdSucursal == sucursal) &&
                (mes == null || m.FechaHora.Month == mes) &&
                (idCierreCaja == null || m.IdCierreCaja == idCierreCaja);
        }

        /// <summary>Retiro y vuelto restan; el resto suma. Misma regla que aplicaba la pantalla.</summary>
        private static bool EsEgreso(string tipoMovimiento) =>
            string.Equals(tipoMovimiento, "Retiro", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(tipoMovimiento, "Vuelto", StringComparison.OrdinalIgnoreCase);

        private static MovimientoCajaResponseDTO ToResponse(
            MovimientoCaja m,
            IReadOnlyDictionary<int, string?>? notas = null) => new MovimientoCajaResponseDTO
            {
                Id = m.Id,
                IdSucursal = m.IdSucursal,
                IdMedico = m.IdMedico,
                IdPaciente = m.IdPaciente,
                CotizacionDolar = m.CotizacionDolar,
                NumeroFactura = m.NumeroFactura,
                IdMedioPago = m.IdMedioPago,
                Monto = m.Monto,
                TipoMovimiento = m.TipoMovimiento,
                FechaHora = m.FechaHora,
                FechaHoraTransf = m.FechaHoraTransf,
                IdCierreCaja = m.IdCierreCaja,
                IdEmpleado = m.IdEmpleado,
                DescripcionRetiro = m.DescripcionRetiro,
                MovRelation = m.MovRelation,
                Notas = notas != null && notas.TryGetValue(m.MovRelation, out var nota) ? nota : null
            };

        /// <summary>
        /// Resuelve las notas de varios movimientos con una sola consulta y conserva el
        /// <c>FirstOrDefault</c> histórico por <c>MovId</c>.
        /// </summary>
        private async Task<Dictionary<int, string?>> GetNotasByMovRelationAsync(IEnumerable<int> movRelations)
        {
            var relaciones = movRelations.Distinct().ToList();
            if (relaciones.Count == 0) return new Dictionary<int, string?>();

            return (await _repositoryCobroNotas.FindAsync(n => relaciones.Contains(n.MovId)))
                .GroupBy(n => n.MovId)
                .ToDictionary(g => g.Key, g => g.First().Notas);
        }

        public async Task<MovimientoCajaResponseDTO?> GetByIdAsync(int id)
        {
            try
            {
                var movimientoCaja = await _repository.GetByIdAsync(id);
                if (movimientoCaja == null) return null;

                var nota = (await GetNotasByMovRelationAsync(new[] { movimientoCaja.MovRelation }))
                    .TryGetValue(movimientoCaja.MovRelation, out var notaTexto) ? notaTexto : null;

                return new MovimientoCajaResponseDTO
                {
                    Id = movimientoCaja.Id,
                    IdSucursal = movimientoCaja.IdSucursal,
                    IdMedico = movimientoCaja.IdMedico,
                    IdPaciente = movimientoCaja.IdPaciente,
                    CotizacionDolar = movimientoCaja.CotizacionDolar,
                    NumeroFactura = movimientoCaja.NumeroFactura,
                    IdMedioPago = movimientoCaja.IdMedioPago,
                    Monto = movimientoCaja.Monto,
                    TipoMovimiento = movimientoCaja.TipoMovimiento,
                    FechaHora = movimientoCaja.FechaHora,
                    FechaHoraTransf = movimientoCaja.FechaHoraTransf,
                    IdCierreCaja = movimientoCaja.IdCierreCaja,
                    IdEmpleado = movimientoCaja.IdEmpleado,
                    DescripcionRetiro = movimientoCaja.DescripcionRetiro,
                    MovRelation = movimientoCaja.MovRelation,
                    Notas = nota
                };
            }
            catch (DbUpdateException dbEx)
            {
                throw new Exception("Error en la base de datos", dbEx);
            }
            catch (Exception ex)
            {
                throw new Exception($"Error al obtener el movimiento de caja con ID {id}", ex);
            }
        }

        public async Task<MovimientoCajaResponseDTO> AddAsync(MovimientoCajaDTO movimientoCajaDto)
        {
            try
            {
                /*se obtiene el valor del dolar*/
                var dolar = await _dolarService.GetDolarAsync();
                var movimientoCaja = new MovimientoCaja
                {
                    IdSucursal = movimientoCajaDto.IdSucursal,
                    IdMedico = movimientoCajaDto.IdMedico,
                    IdPaciente = movimientoCajaDto.IdPaciente,
                    CotizacionDolar = movimientoCajaDto.CotizacionDolar,
                    NumeroFactura = movimientoCajaDto.NumeroFactura,
                    IdMedioPago = movimientoCajaDto.IdMedioPago,
                    Monto = movimientoCajaDto.Monto,
                    TipoMovimiento = movimientoCajaDto.TipoMovimiento,
                    FechaHora = movimientoCajaDto.FechaHora,
                    FechaHoraTransf = movimientoCajaDto.FechaHoraTransf,
                    IdCierreCaja = movimientoCajaDto.IdCierreCaja,
                    IdEmpleado = movimientoCajaDto.IdEmpleado,
                    DescripcionRetiro = movimientoCajaDto.DescripcionRetiro
                };
                await _repository.AddAsync(movimientoCaja);
                await _repository.SaveAsync();

                return new MovimientoCajaResponseDTO
                {
                    Id = movimientoCaja.Id,
                    IdSucursal = movimientoCaja.IdSucursal,
                    IdMedico = movimientoCaja.IdMedico,
                    IdPaciente = movimientoCaja.IdPaciente,
                    CotizacionDolar = movimientoCaja.CotizacionDolar,
                    NumeroFactura = movimientoCaja.NumeroFactura,
                    IdMedioPago = movimientoCaja.IdMedioPago,
                    Monto = movimientoCaja.Monto,
                    TipoMovimiento = movimientoCaja.TipoMovimiento,
                    FechaHora = movimientoCaja.FechaHora,
                    FechaHoraTransf = movimientoCaja.FechaHoraTransf,
                    IdCierreCaja = movimientoCaja.IdCierreCaja,
                    IdEmpleado = movimientoCaja.IdEmpleado,
                    DescripcionRetiro = movimientoCaja.DescripcionRetiro
                };
            }
            catch (DbUpdateException dbEx)
            {
                throw new Exception("Error en la base de datos", dbEx);
            }
            catch (Exception ex)
            {
                throw new Exception("Error al agregar un nuevo movimiento de caja", ex);
            }
        }

        public async Task<MovimientoCajaResponseDTO> UpdateAsync(int id, MovimientoCajaDTO movimientoCajaDto)
        {
            try
            {
                var movimientoCaja = await _repository.GetByIdAsync(id);
                if (movimientoCaja == null) return null!;

                //si el movimiento ya fue cerrado no se puede modificar
                if (movimientoCaja.IdCierreCaja > 0)
                {
                    Log.Error("[MovCaja-Update] No se puede modificar un movimiento de caja que ya fue cerrado");
                    throw new Exception("No se puede modificar un movimiento de caja que ya fue cerrado");
                }


                movimientoCaja.IdSucursal = movimientoCajaDto.IdSucursal;
                movimientoCaja.IdMedico = movimientoCajaDto.IdMedico;
                movimientoCaja.IdPaciente = movimientoCajaDto.IdPaciente;
                movimientoCaja.CotizacionDolar = movimientoCajaDto.CotizacionDolar;
                movimientoCaja.NumeroFactura = movimientoCajaDto.NumeroFactura;
                movimientoCaja.IdMedioPago = movimientoCajaDto.IdMedioPago;
                movimientoCaja.Monto = movimientoCajaDto.Monto;
                movimientoCaja.TipoMovimiento = movimientoCajaDto.TipoMovimiento;
                movimientoCaja.FechaHora = movimientoCajaDto.FechaHora;
                movimientoCaja.FechaHoraTransf = movimientoCajaDto.FechaHoraTransf;
                movimientoCaja.IdCierreCaja = movimientoCajaDto.IdCierreCaja;
                movimientoCaja.IdEmpleado = movimientoCajaDto.IdEmpleado;
                movimientoCaja.DescripcionRetiro = movimientoCajaDto.DescripcionRetiro;

                await _repository.UpdateAsync(movimientoCaja);
                await _repository.SaveAsync();
                return new MovimientoCajaResponseDTO
                {
                    Id = movimientoCaja.Id,
                    IdSucursal = movimientoCaja.IdSucursal,
                    IdMedico = movimientoCaja.IdMedico,
                    IdPaciente = movimientoCaja.IdPaciente,
                    CotizacionDolar = movimientoCaja.CotizacionDolar,
                    NumeroFactura = movimientoCaja.NumeroFactura,
                    IdMedioPago = movimientoCaja.IdMedioPago,
                    Monto = movimientoCaja.Monto,
                    TipoMovimiento = movimientoCaja.TipoMovimiento,
                    FechaHora = movimientoCaja.FechaHora,
                    FechaHoraTransf = movimientoCaja.FechaHoraTransf,
                    IdCierreCaja = movimientoCaja.IdCierreCaja,
                    IdEmpleado = movimientoCaja.IdEmpleado,
                    DescripcionRetiro = movimientoCaja.DescripcionRetiro
                };
            }
            catch (DbUpdateException dbEx)
            {
                throw new Exception("Error en la base de datos", dbEx);
            }
            catch (Exception ex)
            {
                throw new Exception($"Error al actualizar el movimiento de caja con ID {id}", ex);
            }
        }

        public async Task<bool> DeleteAsync(int id)
        {
            try
            {
                var movimientoCaja = await _repository.GetByIdAsync(id);
                if (movimientoCaja == null) return false;
                await _repository.DeleteAsync(id);
                await _repository.SaveAsync();
                return true;
            }
            catch (DbUpdateException dbEx)
            {
                throw new Exception("Error en la base de datos", dbEx);
            }
            catch (Exception ex)
            {
                throw new Exception($"Error al eliminar el movimiento de caja con ID {id}", ex);
            }
        }
        public async Task<MovimientosYComisionesDTO> MovimientosyComisiones(int sucursal)
        {
            try
            {
                return await _repository.GetMovimientosYComisionesHoy(sucursal);
            }
            catch (DbUpdateException dbEx)
            {
                throw new Exception("Error en la base de datos", dbEx);
            }
            catch (Exception ex)
            {
                throw new Exception($"Error al consultar movimientos y comisiones", ex);
            }
        }
    }
}
