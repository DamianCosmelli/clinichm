using clinichm_api.Utils;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using System.Text.Json;

[ApiController]
[Route("api/health")]
public class HealthCheckController : ControllerBase
{
    private readonly HealthCheckService _healthCheckService;

    public HealthCheckController(HealthCheckService healthCheckService)
    {
        _healthCheckService = healthCheckService;
    }

    /// <summary>
    /// Liveness anónimo: confirma que el proceso responde, sin exponer el detalle
    /// de los chequeos ni sus mensajes de error.
    /// </summary>
    [HttpGet]
    [AllowAnonymous]
    public IActionResult CheckHealth()
    {
        return Ok(new { status = HealthStatus.Healthy.ToString() });
    }

    /// <summary>
    /// Salud detallada, restringida a Admin.Health.
    /// </summary>
    [HttpGet("details")]
    [Authorize(Policy = AuthPolicies.AdminHealth)]
    public async Task<IActionResult> CheckHealthDetails()
    {
        var report = await _healthCheckService.CheckHealthAsync();

        var response = new
        {
            status = report.Status.ToString(),
            checks = report.Entries.Select(e => new
            {
                name = e.Key,
                status = e.Value.Status.ToString(),
                description = e.Value.Exception?.Message,
                duration = e.Value.Duration.TotalMilliseconds
            }),
            totalDuration = report.TotalDuration.TotalMilliseconds
        };

        var jsonResponse = JsonSerializer.Serialize(response, new JsonSerializerOptions { WriteIndented = true });

        return report.Status == HealthStatus.Healthy ? Ok(jsonResponse) : StatusCode(503, jsonResponse);
    }
}
