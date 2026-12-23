using clinichm_api.DTOs;
using clinichm_api.Models;
using clinichm_api.Data;
using Microsoft.EntityFrameworkCore;
using System;
using System.Threading.Tasks;
using clinichm_api.Repositories;

public class UsuarioAuditRepository : Repository<UsuarioAudit>, IUsuarioAuditRepository
{
    private readonly AppDbContext _context;

    public UsuarioAuditRepository(AppDbContext context) : base(context)
    {
        _context = context;
    }
    /*
    * Toma el ultimo registro de login del usuario indicado
    */
    public async Task<UsuarioAudit?> GetByUserIdAsync(UsuarioAuditReqDTO auditoriaDTO)
    {
        try
        {

            return await _context.UsuarioAudit
            .Where(u => u.UsuarioId == auditoriaDTO.UsuarioId)
            .OrderByDescending(u => u.LoginTime) // Ordena por fecha de más reciente a más antigua
            .FirstOrDefaultAsync(); // Toma el primer registro después del ordenamiento
            //.LastOrDefaultAsync();

        }
        catch (Exception ex)
        {
            throw new Exception("Error al obtener el usuario", ex);
        }
    }

    public async Task<List<UsuarioAudit>> GetSessionByUserIdAsync(int usuarioId)
    {
        try
        {

            return await _context.UsuarioAudit
            .Where(u => u.UsuarioId == usuarioId)
            .OrderByDescending(u => u.Id)
            .Take(5)
            .ToListAsync();

        }
        catch (Exception ex)
        {
            throw new Exception("Error al obtener la auditoria del usuario", ex);
        }
    }

    /*
    * Ultima sesion de cada usuario del lote. Dos consultas: una agregada para el Id mas alto
    * por usuario y otra para traer esas filas. El costo depende del tamano del lote, no de la
    * cantidad de sesiones historicas, y no crece con la plantilla como la serie de peticiones
    * por usuario que reemplaza.
    */
    public async Task<List<UsuarioAudit>> GetLatestSessionByUserIdsAsync(IReadOnlyCollection<int> usuarioIds)
    {
        try
        {
            var ids = usuarioIds as IList<int> ?? usuarioIds.ToList();
            if (ids.Count == 0)
            {
                return new List<UsuarioAudit>();
            }

            var latestIds = await _context.UsuarioAudit
            .Where(u => ids.Contains(u.UsuarioId))
            .GroupBy(u => u.UsuarioId)
            .Select(grupo => grupo.Max(u => u.Id))
            .ToListAsync();

            if (latestIds.Count == 0)
            {
                return new List<UsuarioAudit>();
            }

            return await _context.UsuarioAudit
            .Where(u => latestIds.Contains(u.Id))
            .OrderByDescending(u => u.Id)
            .ToListAsync();
        }
        catch (Exception ex)
        {
            throw new Exception("Error al obtener las sesiones de los usuarios", ex);
        }
    }
}