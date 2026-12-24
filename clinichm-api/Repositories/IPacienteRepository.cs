using clinichm_api.DTOs;
using clinichm_api.Models;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace clinichm_api.Repositories
{
    public interface IPacienteRepository : IRepository<Pacientes>
    {
        Task<IEnumerable<PacientesPorMedicoDTO>> GetPacientesPorMedicoAsync();
        Task<PacienteResponseDTO?> GetByDNIAsync(string dni);
        Task<IEnumerable<PacienteResponseDTO>> GetPacientesSoloConsultoAsync();
        Task<IEnumerable<PacienteUltVisitaRespDTO>> GetPacientesSinVisitaEnUltimosMesesAsync(int meses = 1);

        /// <summary>Conteo de pacientes por medio de publicidad, agrupado en el motor.</summary>
        Task<List<(string? Medio, int Cantidad)>> ContarPorMedioPublicidadAsync();

        /// <summary>Solo la columna de fecha de nacimiento, para calcular los rangos de edad.</summary>
        Task<List<DateOnly?>> ObtenerFechasNacimientoAsync();
    }
}
