using clinichm_api.DTOs;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace clinichm_api.Services
{
    public interface IPacienteService
    {
        Task<IEnumerable<PacienteResponseDTO>> GetAllAsync();

        /// <summary>Página de pacientes con búsqueda por texto resuelta en el servidor.</summary>
        Task<PagedResult<PacienteResponseDTO>> GetPagedAsync(int? page, int? pageSize, string? search);

        /// <summary>Totales del reporte de captación, calculados en el servidor.</summary>
        Task<PacienteEstadisticasDTO> GetEstadisticasAsync();
        Task<PacienteResponseDTO?> GetByIdAsync(int id);
        Task<PacienteResponseDTO> AddAsync(PacienteDTO pacienteDto);
        Task<PacienteResponseDTO> UpdateAsync(int id, PacienteDTO pacienteDto);
        Task<bool> DeleteAsync(int id);
        Task<IEnumerable<PacientesPorMedicoDTO>> GetPacientesPorMedicoAsync();
        Task<PacienteResponseDTO?> GetByDNIAsync(string dni);
        Task<IEnumerable<PacienteResponseDTO>> GetPacientesSoloConsultoAsync();
        Task<IEnumerable<PacienteUltVisitaRespDTO>> GetPacientesSinVisitaEnUltimosMesesAsync(int meses = 1);
    }
}
