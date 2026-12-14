using clinichm_api.DTOs;
using clinichm_api.Models;
using clinichm_api.Data;
using clinichm_api.Repositories;
using clinichm_api.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;
using Microsoft.AspNetCore.Http;

namespace clinichm_api.Tests;

public class UsuarioAuditServicesTests
{
    private AppDbContext CreateNewContext()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()) // Base de datos única por test
            .Options;

        return new AppDbContext(options);
    }

    [Fact]
    public async Task GetAllAsync_ReturnsListaDeAuditoria()
    {
        using var context = CreateNewContext();
        var service = new UsuarioAuditServices(new UsuarioAuditRepository(context));

        // Setup test
        context.UsuarioAudit.AddRange(
            new UsuarioAudit{Id=1, LoginTime=DateTime.Now , LogoutTime=DateTime.Now.AddHours(1), Ip="123.456.789.000", Navegador="FireFox", UsuarioId=1},
            new UsuarioAudit{Id=2, LoginTime=DateTime.Now , LogoutTime=DateTime.Now.AddHours(1), Ip="123.456.789.010", Navegador="FireFox", UsuarioId=2},
            new UsuarioAudit{Id=3, LoginTime=DateTime.Now , LogoutTime=DateTime.Now.AddHours(1), Ip="123.456.789.020", Navegador="FireFox", UsuarioId=3}
        );
        await context.SaveChangesAsync();

        // Act
        var result = await service.GetAllAsync();

        // Assert
        Assert.NotNull(result);
        Assert.Equal(3, result.Count());
    }

        [Fact]
    public async Task GetSessionByUserId_ReturnsListaDeAuditoria()
    {
        using var context = CreateNewContext();
        var service = new UsuarioAuditServices(new UsuarioAuditRepository(context));

        // Setup test
        context.UsuarioAudit.AddRange(
            new UsuarioAudit{Id=1, LoginTime=DateTime.Now , LogoutTime=DateTime.Now.AddHours(1), Ip="123.456.789.000", Navegador="FireFox", UsuarioId=1},
            new UsuarioAudit{Id=2, LoginTime=DateTime.Now , LogoutTime=DateTime.Now.AddHours(1), Ip="123.456.789.010", Navegador="FireFox", UsuarioId=2},
            new UsuarioAudit{Id=3, LoginTime=DateTime.Now , LogoutTime=DateTime.Now.AddHours(1), Ip="123.456.789.020", Navegador="FireFox", UsuarioId=3},
            new UsuarioAudit{Id=4, LoginTime=DateTime.Now.AddHours(1) , LogoutTime=DateTime.Now.AddHours(2), Ip="123.456.789.020", Navegador="FireFox", UsuarioId=3},
            new UsuarioAudit{Id=5, LoginTime=DateTime.Now.AddHours(2) , LogoutTime=DateTime.Now.AddHours(3), Ip="123.456.789.020", Navegador="FireFox", UsuarioId=3}
        );
        await context.SaveChangesAsync();

        // Act
        var result = await service.GetSessionByUserIdAsync(3);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(3, result.Count());
    }

           [Fact]
    public async Task AddAudutoria_DebeAgregarAuditoria()
    {
        using var context = CreateNewContext();
        var service = new UsuarioAuditServices(new UsuarioAuditRepository(context));

        // Setup test
        var auditoria = new UsuarioAuditReqDTO {UsuarioId=1};
        var httpContext = new DefaultHttpContext();
        httpContext.Connection.RemoteIpAddress = System.Net.IPAddress.Parse("123.233.123.1");
        httpContext.Request.Headers["User-Agent"] = "FireFox";

        // Act
        var result = await service.AddAsync(auditoria,httpContext);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(1, result.Id);
        Assert.Equal("123.233.123.1", result.Ip);
        Assert.Equal("FireFox", result.Navegador);
    } 

    [Fact]
    public async Task UpdateAudutoria_DebeActualizarAuditoria()
    {
        using var context = CreateNewContext();
        var service = new UsuarioAuditServices(new UsuarioAuditRepository(context));

        // Setup test
        var auditoria = new UsuarioAuditReqDTO {UsuarioId=1};

        context.UsuarioAudit.Add(
            new UsuarioAudit{Id=1, LoginTime=DateTime.Now.AddHours(-1) , Ip="123.456.789.000", Navegador="FireFox", UsuarioId=1});
        await context.SaveChangesAsync();

        // Act
        var beforeUpdate = DateTime.UtcNow;
        var resultUpdate = await service.UpdateAsync(auditoria);
        var afterUpdate = DateTime.UtcNow;

        // Assert
        Assert.NotNull(resultUpdate);
        Assert.InRange(resultUpdate.LogoutTime!.Value, beforeUpdate.AddSeconds(-1), afterUpdate.AddSeconds(1));
    } 
    [Fact]
    public async Task DeleteAsync_ExistingId_DeletesTurno()
    {
        using var context = CreateNewContext();
        var service = new UsuarioAuditServices(new UsuarioAuditRepository(context));

        // Setup test
        var auditoria = new UsuarioAudit {
            Id=1, LoginTime=DateTime.Now.AddHours(-1) , Ip="123.456.789.000", Navegador="FireFox", UsuarioId=1
        };
        context.UsuarioAudit.Add(auditoria);
        await context.SaveChangesAsync();

        // Act
        var result = await service.DeleteAsync(auditoria.Id);
        var deletedTurno = await context.UsuarioAudit.FindAsync(auditoria.Id);

        // Assert
        Assert.True(result);
        Assert.Null(deletedTurno);
    }

    [Fact]
    public async Task GetLatestSessionsByUserIdsAsync_ReturnsOnlyTheNewestSessionPerUser()
    {
        using var context = CreateNewContext();
        var service = new UsuarioAuditServices(new UsuarioAuditRepository(context));

        context.UsuarioAudit.AddRange(
            new UsuarioAudit{Id=1, LoginTime=DateTime.UtcNow.AddDays(-2), LogoutTime=DateTime.UtcNow.AddDays(-2), Ip="10.0.0.1", Navegador="FireFox", UsuarioId=1},
            new UsuarioAudit{Id=2, LoginTime=DateTime.UtcNow.AddDays(-1), LogoutTime=DateTime.UtcNow.AddDays(-1), Ip="10.0.0.2", Navegador="FireFox", UsuarioId=2},
            new UsuarioAudit{Id=3, LoginTime=DateTime.UtcNow.AddDays(-3), LogoutTime=DateTime.UtcNow.AddDays(-3), Ip="10.0.0.3", Navegador="FireFox", UsuarioId=3},
            new UsuarioAudit{Id=4, LoginTime=DateTime.UtcNow.AddDays(-2), LogoutTime=DateTime.UtcNow.AddDays(-2), Ip="10.0.0.3", Navegador="FireFox", UsuarioId=3},
            new UsuarioAudit{Id=5, LoginTime=DateTime.UtcNow, LogoutTime=null, Ip="10.0.0.3", Navegador="FireFox", UsuarioId=3}
        );
        await context.SaveChangesAsync();

        // Act
        var result = await service.GetLatestSessionsByUserIdsAsync(new[] { 1, 2, 3 });

        // Assert
        Assert.Equal(3, result.Count);
        Assert.Equal(1, result.Single(sesion => sesion.UsuarioId == 1).Id);
        Assert.Equal(2, result.Single(sesion => sesion.UsuarioId == 2).Id);
        var ultimaDelUsuario3 = result.Single(sesion => sesion.UsuarioId == 3);
        Assert.Equal(5, ultimaDelUsuario3.Id);
        Assert.Equal("Activa", ultimaDelUsuario3.Sesion);
    }

    [Fact]
    public async Task GetLatestSessionsByUserIdsAsync_IgnoresUnknownAndRepeatedIds()
    {
        using var context = CreateNewContext();
        var service = new UsuarioAuditServices(new UsuarioAuditRepository(context));

        context.UsuarioAudit.Add(
            new UsuarioAudit{Id=1, LoginTime=DateTime.UtcNow, Ip="10.0.0.1", Navegador="FireFox", UsuarioId=1});
        await context.SaveChangesAsync();

        // Act
        var result = await service.GetLatestSessionsByUserIdsAsync(new[] { 1, 1, 99 });

        // Assert
        Assert.Single(result);
        Assert.Equal(1, result[0].UsuarioId);
    }

    [Fact]
    public async Task GetLatestSessionsByUserIdsAsync_WithoutIds_ReturnsEmptyList()
    {
        using var context = CreateNewContext();
        var service = new UsuarioAuditServices(new UsuarioAuditRepository(context));

        context.UsuarioAudit.Add(
            new UsuarioAudit{Id=1, LoginTime=DateTime.UtcNow, Ip="10.0.0.1", Navegador="FireFox", UsuarioId=1});
        await context.SaveChangesAsync();

        // Act
        var result = await service.GetLatestSessionsByUserIdsAsync(Array.Empty<int>());

        // Assert
        Assert.Empty(result);
    }

}