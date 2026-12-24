using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using clinichm_api.DTOs;
using clinichm_api.Models;
using clinichm_api.Data;
using clinichm_api.Repositories;
using clinichm_api.Services;
using clinichm_api.Controllers;

namespace clinichm_api.Tests;

public class UsuarioAuditControllerTests
{
    private AppDbContext CreateNewContext()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()) // Base de datos única por test
            .Options;

        return new AppDbContext(options);
    }

    [Fact]
    public async Task Getall_DeberiaTraerListaDeAusitoria()
    {
        using var context = CreateNewContext();
        var service = new UsuarioAuditServices(new UsuarioAuditRepository(context));
        var controller = new UsuarioAuditController(service);
        // Asegura un contexto limpio
        context.UsuarioAudit.RemoveRange(context.UsuarioAudit);
        await context.SaveChangesAsync();

        // Setup test
        context.UsuarioAudit.AddRange(
            new UsuarioAudit{Id=1, LoginTime=DateTime.Now , LogoutTime=DateTime.Now.AddHours(1), Ip="123.456.789.000", Navegador="FireFox", UsuarioId=1},
            new UsuarioAudit{Id=2, LoginTime=DateTime.Now , LogoutTime=DateTime.Now.AddHours(1), Ip="123.456.789.010", Navegador="FireFox", UsuarioId=2},
            new UsuarioAudit{Id=3, LoginTime=DateTime.Now , LogoutTime=DateTime.Now.AddHours(1), Ip="123.456.789.020", Navegador="FireFox", UsuarioId=3}
        );
        await context.SaveChangesAsync();

        // Act
        var result = await controller.GetAll();

        // Assert
        var actionResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnValue = Assert.IsType<List<UsuarioAuditDTO>>(actionResult.Value);
        Assert.Equal(3, returnValue.Count());
    }

        [Fact]
    public async Task GetSessionByUserId_DeberiaTraerListaDeAusitoria()
    {
        using var context = CreateNewContext();
        var service = new UsuarioAuditServices(new UsuarioAuditRepository(context));
        var controller = new UsuarioAuditController(service);
        // Asegura un contexto limpio
        context.UsuarioAudit.RemoveRange(context.UsuarioAudit);
        await context.SaveChangesAsync();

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
        var result = await controller.GetSessionByUsuarioId(3);

        // Assert
        var actionResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnValue = Assert.IsType<List<UsuarioAuditRespDTO>>(actionResult.Value);
        Assert.Equal(3, returnValue.Count());
    }

    [Fact]
    public async Task GetSessionsByUserIds_ReturnsTheLatestSessionOfEachUser()
    {
        using var context = CreateNewContext();
        var service = new UsuarioAuditServices(new UsuarioAuditRepository(context));
        var controller = new UsuarioAuditController(service);

        context.UsuarioAudit.AddRange(
            new UsuarioAudit{Id=1, LoginTime=DateTime.Now, LogoutTime=DateTime.Now, Ip="10.0.0.1", Navegador="FireFox", UsuarioId=1},
            new UsuarioAudit{Id=2, LoginTime=DateTime.Now, LogoutTime=DateTime.Now, Ip="10.0.0.2", Navegador="FireFox", UsuarioId=2},
            new UsuarioAudit{Id=3, LoginTime=DateTime.Now.AddHours(-2), LogoutTime=DateTime.Now.AddHours(-2), Ip="10.0.0.3", Navegador="FireFox", UsuarioId=3},
            new UsuarioAudit{Id=4, LoginTime=DateTime.Now.AddHours(-1), LogoutTime=DateTime.Now.AddHours(-1), Ip="10.0.0.3", Navegador="FireFox", UsuarioId=3},
            new UsuarioAudit{Id=5, LoginTime=DateTime.Now, LogoutTime=DateTime.Now, Ip="10.0.0.3", Navegador="FireFox", UsuarioId=3}
        );
        await context.SaveChangesAsync();

        // Act
        var result = await controller.GetSessionsByUserIds(new[] { 3, 1 });

        // Assert
        var actionResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnValue = Assert.IsType<List<UsuarioAuditRespDTO>>(actionResult.Value);
        Assert.Equal(2, returnValue.Count);
        Assert.Equal(5, returnValue.Single(sesion => sesion.UsuarioId == 3).Id);
        Assert.Equal(1, returnValue.Single(sesion => sesion.UsuarioId == 1).Id);
    }

    [Fact]
    public async Task GetSessionsByUserIds_WithoutIds_ReturnsBadRequest()
    {
        using var context = CreateNewContext();
        var controller = new UsuarioAuditController(new UsuarioAuditServices(new UsuarioAuditRepository(context)));

        // Act
        var result = await controller.GetSessionsByUserIds(Array.Empty<int>());
        var withoutValues = await controller.GetSessionsByUserIds(null);

        // Assert
        Assert.IsType<BadRequestObjectResult>(result.Result);
        Assert.IsType<BadRequestObjectResult>(withoutValues.Result);
    }

    [Fact]
    public async Task GetSessionsByUserIds_AboveTheBatchLimit_ReturnsBadRequest()
    {
        using var context = CreateNewContext();
        var controller = new UsuarioAuditController(new UsuarioAuditServices(new UsuarioAuditRepository(context)));
        var tooManyIds = Enumerable.Range(1, UsuarioAuditController.MaxUsersPerRequest + 1).ToArray();

        // Act
        var result = await controller.GetSessionsByUserIds(tooManyIds);

        // Assert
        Assert.IsType<BadRequestObjectResult>(result.Result);
    }
}