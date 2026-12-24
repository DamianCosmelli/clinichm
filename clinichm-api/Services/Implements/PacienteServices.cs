using clinichm_api.DTOs;
using clinichm_api.Models;
using clinichm_api.Data;
using clinichm_api.Repositories;
using clinichm_api.Utils;
using Microsoft.EntityFrameworkCore;
using System.Linq.Expressions;

namespace clinichm_api.Services
{
    public class PacienteServices : IPacienteService
    {
        private readonly IRepository<Pacientes> _repository;
        private readonly IPacienteRepository _pacienteRepository;
        private readonly TimeProvider _timeProvider;

        public PacienteServices(IRepository<Pacientes> repository, IPacienteRepository pacienteRepository, TimeProvider? timeProvider = null)
        {
            _repository = repository;
            _pacienteRepository = pacienteRepository;
            _timeProvider = timeProvider ?? TimeProvider.System;
        }

        public async Task<IEnumerable<PacienteResponseDTO>> GetAllAsync()
        {
            try
            {
                return (await _repository.GetAllAsync()).Select(p => new PacienteResponseDTO
                {
                    Id=p.Id,
                    Nombre = p.Nombre,
                    Apellido = p.Apellido,
                    Celular = p.Celular,
                    Email = p.Email,
                    DNI = p.DNI,
                    Direccion = p.Direccion,
                    CodigoPostal = p.CodigoPostal,
                    MedioPublicidad = p.MedioPublicidad,
                    SoloConsulto = p.SoloConsulto,
                    FechaNac = p.FechaNac,
                    FechaDeRecontacto = p.FechaDeRecontacto

                }).ToList();
            }
            catch (DbUpdateException dbEx)
            {
                throw new Exception("Error en la base de datos", dbEx);
            }
            catch (Exception ex)
            {
                // Manejo de la excepción
                throw new Exception("Error al obtener todos los pacientes", ex);
            }
        }

        /// <summary>
        /// Página de pacientes. La búsqueda viaja al servidor: si se quedara en el cliente, el
        /// usuario solo encontraría coincidencias dentro de la página que tiene delante.
        /// </summary>
        public async Task<PagedResult<PacienteResponseDTO>> GetPagedAsync(int? page, int? pageSize, string? search)
        {
            try
            {
                var (normalizedPage, normalizedSize) = Pagination.Normalize(page, pageSize);

                Expression<Func<Pacientes, bool>>? predicate = null;
                var term = search?.Trim();
                if (!string.IsNullOrEmpty(term))
                {
                    var pattern = $"%{term}%";
                    // La pantalla filtraba sobre el nombre armado ("Nombre Apellido") y el DNI.
                    // Comparar columna por columna pierde la búsqueda de nombre completo
                    // ("Ana Perez") porque el espacio no está en ninguna columna; y el celular
                    // nunca formó parte del filtro.
                    predicate = p =>
                        EF.Functions.Like(p.Nombre + " " + p.Apellido, pattern) ||
                        EF.Functions.Like(p.DNI, pattern);
                }

                var (items, total) = await _repository.GetPagedAsync(
                    normalizedPage,
                    normalizedSize,
                    predicate,
                    // Id descendente reproduce el orden que la pantalla mostraba (la lista llegaba
                    // en orden de inserción y el cliente la invertía) y es determinista, que es lo
                    // que el paginado necesita.
                    q => q.OrderByDescending(p => p.Id));

                return new PagedResult<PacienteResponseDTO>
                {
                    Items = items.Select(ToResponse).ToList(),
                    Total = total,
                    Page = normalizedPage,
                    PageSize = normalizedSize
                };
            }
            catch (DbUpdateException dbEx)
            {
                throw new Exception("Error en la base de datos", dbEx);
            }
            catch (Exception ex)
            {
                throw new Exception("Error al obtener los pacientes paginados", ex);
            }
        }

        /// <summary>
        /// Totales del reporte de captación. El medio de publicidad se agrupa en el motor; los rangos
        /// de edad se calculan sobre la fecha de nacimiento, que es la única columna que se lee.
        /// </summary>
        public async Task<PacienteEstadisticasDTO> GetEstadisticasAsync()
        {
            try
            {
                var porMedio = await _pacienteRepository.ContarPorMedioPublicidadAsync();
                var fechasNacimiento = await _pacienteRepository.ObtenerFechasNacimientoAsync();
                var hoy = ArgentinaTime.Today(_timeProvider);

                var conteoEdad = new int[EdadRangos.Length];
                foreach (var fechaNac in fechasNacimiento)
                {
                    if (fechaNac is null)
                    {
                        continue;
                    }

                    var edad = CalcularEdad(fechaNac.Value, hoy);
                    for (var i = 0; i < EdadRangos.Length; i++)
                    {
                        if (EdadRangos[i].MaxInclusive is null || edad <= EdadRangos[i].MaxInclusive)
                        {
                            conteoEdad[i]++;
                            break;
                        }
                    }
                }

                return new PacienteEstadisticasDTO
                {
                    Total = fechasNacimiento.Count,
                    PorEdad = EdadRangos
                        .Select((rango, index) => new PacienteEdadDTO
                        {
                            Rango = rango.Rango,
                            Cantidad = conteoEdad[index]
                        })
                        .ToList(),
                    PorMedioPublicidad = porMedio
                        // El motor agrupa por el valor crudo: null y cadena vacía son claves
                        // distintas. La pantalla las mostraba juntas como "No especificado".
                        .GroupBy(fila => string.IsNullOrWhiteSpace(fila.Medio) ? "No especificado" : fila.Medio!)
                        .Select(grupo => new PacienteMedioDTO
                        {
                            Medio = grupo.Key,
                            Cantidad = grupo.Sum(fila => fila.Cantidad)
                        })
                        .OrderByDescending(m => m.Cantidad)
                        .ThenBy(m => m.Medio)
                        .ToList()
                };
            }
            catch (DbUpdateException dbEx)
            {
                throw new Exception("Error en la base de datos", dbEx);
            }
            catch (Exception ex)
            {
                throw new Exception("Error al calcular las estadísticas de pacientes", ex);
            }
        }

        private static readonly (string Rango, int? MaxInclusive)[] EdadRangos =
        {
            ("0-18", 18),
            ("19-30", 30),
            ("31-40", 40),
            ("41-50", 50),
            ("51-60", 60),
            ("61+", null)
        };

        private static int CalcularEdad(DateOnly fechaNac, DateTime hoy)
        {
            var edad = hoy.Year - fechaNac.Year;
            if (fechaNac.Month > hoy.Month || (fechaNac.Month == hoy.Month && fechaNac.Day > hoy.Day))
            {
                edad--;
            }

            return edad;
        }

        private static PacienteResponseDTO ToResponse(Pacientes p) => new PacienteResponseDTO
        {
            Id = p.Id,
            Nombre = p.Nombre,
            Apellido = p.Apellido,
            Celular = p.Celular,
            Email = p.Email,
            DNI = p.DNI,
            Direccion = p.Direccion,
            CodigoPostal = p.CodigoPostal,
            MedioPublicidad = p.MedioPublicidad,
            SoloConsulto = p.SoloConsulto,
            FechaNac = p.FechaNac,
            FechaDeRecontacto = p.FechaDeRecontacto
        };

        public async Task<PacienteResponseDTO?> GetByIdAsync(int id)
        {
            try
            {
                var paciente = await _repository.GetByIdAsync(id);
                return paciente == null ? null : new PacienteResponseDTO
                {
                    Id=paciente.Id,
                    Nombre = paciente.Nombre,
                    Apellido = paciente.Apellido,
                    Celular = paciente.Celular,
                    Email = paciente.Email,
                    DNI = paciente.DNI,
                    Direccion = paciente.Direccion,
                    CodigoPostal = paciente.CodigoPostal,
                    MedioPublicidad = paciente.MedioPublicidad,
                    FechaNac = paciente.FechaNac,
                    SoloConsulto = paciente.SoloConsulto,
                    FechaDeRecontacto = paciente.FechaDeRecontacto
                };
            }
            catch (DbUpdateException dbEx)
            {
                throw new Exception("Error en la base de datos", dbEx);
            }
            catch (Exception ex)
            {
                // Manejo de la excepción
                throw new Exception($"Error al obtener el paciente con ID {id}", ex);
            }
        }

        public async Task<PacienteResponseDTO> AddAsync(PacienteDTO pacienteDto)
        {
            try
            {
                var paciente = new Pacientes
                {
                    Nombre = pacienteDto.Nombre,
                    Apellido = pacienteDto.Apellido,
                    Celular = pacienteDto.Celular,
                    Email = pacienteDto.Email,
                    DNI = pacienteDto.DNI,
                    Direccion = pacienteDto.Direccion,
                    CodigoPostal = pacienteDto.CodigoPostal,
                    MedioPublicidad = pacienteDto.MedioPublicidad,
                    SoloConsulto = pacienteDto.SoloConsulto,
                    FechaNac = pacienteDto.FechaNac,
                    FechaDeRecontacto = pacienteDto.FechaDeRecontacto
                };
                await _repository.AddAsync(paciente);
                await _repository.SaveAsync();

                return new PacienteResponseDTO
                {
                    Id=paciente.Id,  
                    Nombre = paciente.Nombre,
                    Apellido = paciente.Apellido,
                    Celular = paciente.Celular,
                    Email = paciente.Email,
                    DNI = paciente.DNI,
                    Direccion = paciente.Direccion,
                    CodigoPostal = paciente.CodigoPostal,
                    MedioPublicidad = paciente.MedioPublicidad,
                    FechaNac = paciente.FechaNac,
                    SoloConsulto = paciente.SoloConsulto,
                    FechaDeRecontacto = paciente.FechaDeRecontacto 
                };
            }
            catch (DbUpdateException dbEx)
            {
                throw new Exception("Error en la base de datos", dbEx);
            }
            catch (Exception ex)
            {
                // Manejo de la excepción
                throw new Exception("Error al agregar un nuevo paciente", ex);
            }
        }

        public async Task<PacienteResponseDTO> UpdateAsync(int id, PacienteDTO pacienteDto)
        {
            try
            {
                var paciente = await _repository.GetByIdAsync(id);
                if (paciente == null) return null!;
                paciente.Nombre = pacienteDto.Nombre;
                paciente.Apellido = pacienteDto.Apellido;
                paciente.Celular = pacienteDto.Celular;
                paciente.Email = pacienteDto.Email;
                paciente.DNI = pacienteDto.DNI;
                paciente.Direccion = pacienteDto.Direccion;
                paciente.CodigoPostal = pacienteDto.CodigoPostal;
                paciente.MedioPublicidad = pacienteDto.MedioPublicidad;
                paciente.SoloConsulto = pacienteDto.SoloConsulto;
                paciente.FechaNac = pacienteDto.FechaNac;
                paciente.FechaDeRecontacto = pacienteDto.FechaDeRecontacto;
                await _repository.UpdateAsync(paciente);
                await _repository.SaveAsync();
                
                return new PacienteResponseDTO
                {
                    Id=paciente.Id,  
                    Nombre = paciente.Nombre,
                    Apellido = paciente.Apellido,
                    Celular = paciente.Celular,
                    Email = paciente.Email,
                    DNI = paciente.DNI,
                    Direccion = paciente.Direccion,
                    CodigoPostal = paciente.CodigoPostal,
                    MedioPublicidad = paciente.MedioPublicidad,
                    FechaNac = paciente.FechaNac,
                    SoloConsulto = paciente.SoloConsulto,
                    FechaDeRecontacto = paciente.FechaDeRecontacto
                };
            }
            catch (DbUpdateException dbEx)
            {
                throw new Exception("Error en la base de datos", dbEx);
            }
            catch (Exception ex)
            {
                // Manejo de la excepción
                throw new Exception($"Error al actualizar el paciente con ID {id}", ex);
            }
        }

        public async Task<bool> DeleteAsync(int id)
        {
            try
            {
                var paciente = await _repository.GetByIdAsync(id);
                if (paciente == null) return false;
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
                // Manejo de la excepción
                throw new Exception($"Error al eliminar el paciente con ID {id}", ex);
            }
        }

        public async Task<IEnumerable<PacientesPorMedicoDTO>> GetPacientesPorMedicoAsync()
        {
            try
            {
                return await _pacienteRepository.GetPacientesPorMedicoAsync();
            }
            catch (DbUpdateException dbEx)
            {
                throw new Exception("Error en la base de datos", dbEx);
            }
            catch (Exception ex)
            {
                // Manejo de la excepción
                throw new Exception("Error al obtener los pacientes por médico", ex);
            }
        }

        public async Task<PacienteResponseDTO?> GetByDNIAsync(string dni)
        {
            try
            {
                return await _pacienteRepository.GetByDNIAsync(dni);
            }
            catch (DbUpdateException dbEx)
            {
                throw new Exception("Error en la base de datos", dbEx);
            }
            catch (Exception ex)
            {
                // Manejo de la excepción
                throw new Exception($"Error al obtener el paciente con DNI {dni}", ex);
            }
        }

        public async Task<IEnumerable<PacienteResponseDTO>> GetPacientesSoloConsultoAsync()
        {
            try
            {
                return await _pacienteRepository.GetPacientesSoloConsultoAsync();
            }
            catch (DbUpdateException dbEx)
            {
                throw new Exception("Error en la base de datos", dbEx);
            }
            catch (Exception ex)
            {
                throw new Exception("Error al obtener los pacientes que solo consultaron", ex);
            }
        }

        public async Task<IEnumerable<PacienteUltVisitaRespDTO>> GetPacientesSinVisitaEnUltimosMesesAsync(int meses = 1)
        {
            try
            {
                return await _pacienteRepository.GetPacientesSinVisitaEnUltimosMesesAsync(meses);
            }
            catch (DbUpdateException dbEx)
            {
                throw new Exception("Error en la base de datos", dbEx);
            }
            catch (Exception ex)
            {
                throw new Exception($"Error al obtener los pacientes sin visita en los últimos {meses} meses", ex);
            }
        }
    }
}
