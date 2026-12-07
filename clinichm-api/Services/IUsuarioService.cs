using clinichm_api.DTOs;

namespace clinichm_api.Services
{
    public interface IUsuarioService
    {
        Task<IEnumerable<UsuarioResponseDTO>> GetAllAsync();
        Task<UsuarioResponseDTO?> GetByIdAsync(int id);
        Task<UsuarioResponseDTO?> AddAsync(UsuarioDTO usuarioDTO);
        Task<UsuarioResponseDTO> UpdateAsync(int id, UsuarioDTO usuarioDTO);
        Task<bool> DeleteAsync(int id);
        Task<UsuarioFullDTO?> ValidateCredentialsAsync(UsuarioAuthDTO usuarioRequest);
        Task<UsuarioFullDTO?> GetAuthUserByIdAsync(int id);
        Task<UsuarioAuthDTO?> ChangePassAsync(UsuarioCambioPassDTO usuarioRequest);
        Task<bool> ChangePasswordAsync(int userId, string currentPassword, string newPassword);
        Task<bool> ResetPasswordAsync(int userId, string newPassword);
        Task<bool> RevokeSessionsAsync(int userId);
    }
}