using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using System;
using System.Collections.Generic;
using Xunit;

namespace clinichm_api.Tests;

public class HealthCheckControllerTests
{
    [Fact]
    public void CheckHealth_ReturnsHealthy_WithoutDetail()
    {
        // El liveness anónimo no consulta el HealthCheckService ni expone detalle:
        // solo confirma que el proceso responde.
        var entries = new Dictionary<string, HealthReportEntry>
        {
            { "Service", new HealthReportEntry(HealthStatus.Healthy, null, TimeSpan.Zero, null, null) }
        };
        var report = new HealthReport(entries, TimeSpan.Zero);
        var controller = new HealthCheckController(new FakeHealthCheckService(report));

        var result = controller.CheckHealth() as OkObjectResult;

        Assert.NotNull(result);
        Assert.Equal(200, result!.StatusCode);
        Assert.Contains("Healthy", result.Value?.ToString());
        Assert.DoesNotContain("MySQL", result.Value?.ToString());
    }

    [Fact]
    public async Task CheckHealthDetails_ReturnsHealthy_WhenAllChecksPass()
    {
        var entries = new Dictionary<string, HealthReportEntry>
        {
            { "Service", new HealthReportEntry(HealthStatus.Healthy, null, TimeSpan.Zero, null, null) },
            { "MySQL", new HealthReportEntry(HealthStatus.Healthy, null, TimeSpan.FromMilliseconds(50), null, null) }
        };
        var report = new HealthReport(entries, TimeSpan.FromMilliseconds(50));
        var controller = new HealthCheckController(new FakeHealthCheckService(report));

        var result = await controller.CheckHealthDetails() as ObjectResult;

        Assert.NotNull(result);
        Assert.Equal(200, result!.StatusCode);
    }

    [Fact]
    public async Task CheckHealthDetails_ReturnsUnhealthy_WhenAServiceFails()
    {
        var exception = new Exception("Database connection failed");
        var entries = new Dictionary<string, HealthReportEntry>
        {
            { "Service", new HealthReportEntry(HealthStatus.Healthy, null, TimeSpan.Zero, null, null) },
            { "MySQL", new HealthReportEntry(HealthStatus.Unhealthy, null, TimeSpan.FromMilliseconds(50), exception, null) }
        };
        var report = new HealthReport(entries, TimeSpan.FromMilliseconds(50));
        var controller = new HealthCheckController(new FakeHealthCheckService(report));

        var result = await controller.CheckHealthDetails() as ObjectResult;

        Assert.NotNull(result);
        Assert.Equal(503, result!.StatusCode);
        // El cuerpo debe ser el objeto de respuesta, no un string JSON que obligue a parsear dos veces.
        Assert.IsNotType<string>(result.Value);
        var jsonResponse = System.Text.Json.JsonSerializer.Serialize(result.Value);
        Assert.Contains("Database connection failed", jsonResponse);
        Assert.Contains("Unhealthy", jsonResponse);
    }
}

// Implementación de un servicio de HealthCheck falso SIN MOQ
public class FakeHealthCheckService : HealthCheckService
{
    private readonly HealthReport _healthReport;

    public FakeHealthCheckService(HealthReport healthReport)
    {
        _healthReport = healthReport;
    }

    public override Task<HealthReport> CheckHealthAsync(Func<HealthCheckRegistration, bool>? predicate = null, System.Threading.CancellationToken cancellationToken = default)
    {
        return Task.FromResult(_healthReport);
    }
}
