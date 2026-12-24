namespace clinichm_api.DTOs;

public class LoginRequest
{
    public string? UserName { get; set; }
    public string? Password { get; set; }
}

public class ChangePasswordRequest
{
    public string? CurrentPassword { get; set; }
    public string? NewPassword { get; set; }
}

public class ResetPasswordRequest
{
    public string? NewPassword { get; set; }
}
