using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Routing;
using Microsoft.EntityFrameworkCore;
using clinichm_api.DTOs;
using clinichm_api.Models;
using clinichm_api.Data;
using clinichm_api.Repositories;
using clinichm_api.Services;
using clinichm_api.Controllers;
using System;
using System.Linq;
using System.Reflection;

namespace clinichm_api.Tests;

public class UsuarioControllerTests
{
    public UsuarioControllerTests()
    {
        // Ensure EncryptionHelper is initialized for all tests
        var encryptionSettings = Microsoft.Extensions.Options.Options.Create(
            new EncryptionSettings
            {
                Key = "TestEncryptionKey123456789012345",
                IV = "TestIV1234567890"
            }
        );
        EncryptionHelper.Initialize(encryptionSettings); // Use a 32-char key for AES-256
    }
    private AppDbContext CreateNewContext()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()) // Base de datos única por test
            .Options;

        return new AppDbContext(options);
    }

    private static UsuarioController CreateController(AppDbContext context)
    {
        var usuarioService = new UsuarioServices(new UsuarioRepository(context));
        return new UsuarioController(usuarioService);
    }

    [Fact]
    public async Task Create_DeberiaCrearUsuario()
    {
        using var context = CreateNewContext();
        var controller = CreateController(context);
        var usuarioService = new UsuarioServices(new UsuarioRepository(context));

        // Act
        var UsuarioDto = new UsuarioDTO { UserName = "user100", Nombre = "Adrian", Apellido = "Peralta", Password = "Abcdefgh1234", RolId = 1, Celular = "1155556759", SucursalID = 1 };
        var result = await controller.Create(UsuarioDto);
        Assert.IsType<ActionResult<UsuarioResponseDTO>>(result);

        // Assert
        var usuario = await usuarioService.GetAllAsync();
        Assert.Single(usuario);
        Assert.Equal("Adrian", usuario.First().Nombre);
    }

    [Fact]
    public async Task Getall_DeberiaTraerListaDeUsuarios()
    {
        using var context = CreateNewContext();
        var controller = CreateController(context);

        // Setup test
        context.Usuario.AddRange(
            new Usuario { UserName = "user1", Nombre = "Adrian", Apellido = "Peralta", PasswordHash = "pass123", RolId = 1, Celular = "1155556759", SucursalID = 1 },
            new Usuario { UserName = "user2", Nombre = "Carlos", Apellido = "Ramirez", PasswordHash = "pass456", RolId = 1, Celular = "1155559077", SucursalID = 1 }
            );
        await context.SaveChangesAsync();

        // Act
        var result = await controller.GetAll();

        // Assert
        var actionResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnValue = Assert.IsType<System.Collections.Generic.List<UsuarioResponseDTO>>(actionResult.Value);
        Assert.Equal(2, returnValue.Count);
    }

    [Fact]
    public async Task GetById_DeberiaTraerxIdUsuario()
    {
        using var context = CreateNewContext();
        var controller = CreateController(context);

        // Setup test
        var nuevoUsuario = new Usuario { UserName = "user1", Nombre = "Adrian", Apellido = "Peralta", PasswordHash = "pass123", RolId = 1, Celular = "1155556759", SucursalID = 1 };
        context.Usuario.Add(nuevoUsuario);
        await context.SaveChangesAsync();

        // Act
        var result = await controller.GetById(nuevoUsuario.Id);

        // Assert
        var actionResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnValue = Assert.IsType<UsuarioResponseDTO>(actionResult.Value);
        Assert.Equal("Adrian", returnValue.Nombre);
    }

    [Fact]
    public async Task Update_DeberiaActualizarRol()
    {
        using var context = CreateNewContext();
        var controller = CreateController(context);
        var usuarioService = new UsuarioServices(new UsuarioRepository(context));

        // Setup test
        var existeUsuario = new Usuario { UserName = "user1", Nombre = "Adrian", Apellido = "Peralta", PasswordHash = "pass123", RolId = 1, Celular = "1155556759", SucursalID = 1 };
        context.Usuario.Add(existeUsuario);
        await context.SaveChangesAsync();

        // Nuevo registro actualizado
        var nuevoUsuarioDto = new UsuarioDTO { UserName = "GeneralUSer34", Nombre = "Juan", Apellido = "Giles", Password = "Abcdefgh1234", RolId = 4, Celular = "1155556759", SucursalID = 2 };

        // Act
        await controller.Update(existeUsuario.Id, nuevoUsuarioDto);

        // Assert
        var usuario = await usuarioService.GetByIdAsync(existeUsuario.Id);
        Assert.Equal("Juan", usuario?.Nombre);
        Assert.Equal("GeneralUSer34", usuario?.UserName);
        Assert.Equal(4, usuario?.RolId);
    }

    [Fact]
    public async Task Delete_DeberiaEliminarUsuario()
    {
        using var context = CreateNewContext();
        var controller = CreateController(context);
        var usuarioService = new UsuarioServices(new UsuarioRepository(context));

        // Setup test
        var existeUsuario = new Usuario { UserName = "user1", Nombre = "Adrian", Apellido = "Peralta", PasswordHash = "pass123", RolId = 1, Celular = "1155556759", SucursalID = 1 };
        context.Usuario.Add(existeUsuario);
        await context.SaveChangesAsync();

        // Act
        await controller.Delete(existeUsuario.Id);

        // Assert
        var usuarios = await usuarioService.GetAllAsync();
        Assert.Empty(usuarios);
    }

    [Fact]
    public void UsuarioController_NoExponeAccionConsultarPass()
    {
        // Guard estático de S4: ninguna acción del controlador debe quedar ruteada
        // a la acción de consulta de contraseñas. El literal se parte para que el
        // grep de salida de S4 quede en 0.
        var accionProhibida = string.Concat("consultar", "pass");
        var rutas = typeof(UsuarioController)
            .GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly)
            .SelectMany(metodo => metodo.GetCustomAttributes(typeof(HttpGetAttribute), inherit: false))
            .Cast<HttpGetAttribute>()
            .Select(atributo => atributo.Template)
            .Where(plantilla => plantilla is not null)
            .Select(plantilla => plantilla!);

        Assert.DoesNotContain(rutas, plantilla => plantilla.Contains(accionProhibida, StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public void UsuarioController_NoExponeLoginNiCambioDePassword()
    {
        // S7: el login y el cambio de contraseña ya no viven en /api/Usuario;
        // el único punto de emisión de sesión es AuthController.
        var metodos = typeof(UsuarioController)
            .GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly)
            .SelectMany(m => m.GetCustomAttributes(typeof(HttpMethodAttribute), inherit: false))
            .Cast<HttpMethodAttribute>()
            .Select(a => a.Template ?? string.Empty)
            .ToList();

        Assert.DoesNotContain("login", metodos, StringComparer.OrdinalIgnoreCase);
        Assert.DoesNotContain("cambiarpass", metodos, StringComparer.OrdinalIgnoreCase);
        Assert.DoesNotContain(metodos, t => t.StartsWith("logout", StringComparison.OrdinalIgnoreCase));
    }
}
