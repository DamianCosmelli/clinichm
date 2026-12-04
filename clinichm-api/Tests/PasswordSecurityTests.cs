using clinichm_api.Controllers;
using clinichm_api.Data;
using clinichm_api.DTOs;
using clinichm_api.Models;
using clinichm_api.Repositories;
using clinichm_api.Services;
using clinichm_api.Utils;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace clinichm_api.Tests;

public class PasswordSecurityTests
{
    private const string SamePassword = "Abcdefgh1234";

    public PasswordSecurityTests()
    {
        EncryptionHelper.Initialize(Microsoft.Extensions.Options.Options.Create(new EncryptionSettings
        {
            Key = "TestEncryptionKey123456789012345",
            IV = "TestIV1234567890"
        }));
    }

    private static AppDbContext CreateNewContext()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        return new AppDbContext(options);
    }

    private static UsuarioDTO NewUserDto(string userName, string password) => new()
    {
        UserName = userName,
        Nombre = "Ada",
        Apellido = "Lovelace",
        Password = password,
        RolId = 1,
        Celular = "1155550000",
        SucursalID = 1
    };

    [Fact]
    public async Task AddAsync_TwoUsersWithSamePassword_StoreDifferentBcryptHashes()
    {
        using var context = CreateNewContext();
        var service = new UsuarioServices(new UsuarioRepository(context));

        await service.AddAsync(NewUserDto("user1", SamePassword));
        await service.AddAsync(NewUserDto("user2", SamePassword));

        var first = await context.Usuario.SingleAsync(u => u.UserName == "user1");
        var second = await context.Usuario.SingleAsync(u => u.UserName == "user2");

        Assert.NotEqual(first.PasswordHash, second.PasswordHash);
    }

    [Fact]
    public async Task AddAsync_StoresBcryptHashWithWorkFactor12()
    {
        using var context = CreateNewContext();
        var service = new UsuarioServices(new UsuarioRepository(context));

        await service.AddAsync(NewUserDto("user1", SamePassword));

        var stored = (await context.Usuario.SingleAsync(u => u.UserName == "user1")).PasswordHash;

        Assert.StartsWith("$2", stored);
        Assert.Equal("12", stored!.Split('$')[2]);
        Assert.True(BCrypt.Net.BCrypt.Verify(SamePassword, stored));
    }

    [Fact]
    public async Task ValidateCredentialsAsync_WithBcryptHash_AcceptsCorrectPassword()
    {
        using var context = CreateNewContext();
        var service = new UsuarioServices(new UsuarioRepository(context));
        await service.AddAsync(NewUserDto("user1", SamePassword));

        var result = await service.ValidateCredentialsAsync(new UsuarioAuthDTO
        {
            UserName = "user1",
            Password = SamePassword
        });

        Assert.NotNull(result);
        Assert.Equal("user1", result!.UserName);
    }

    [Fact]
    public async Task ValidateCredentialsAsync_WithBcryptHash_RejectsWrongPassword()
    {
        using var context = CreateNewContext();
        var service = new UsuarioServices(new UsuarioRepository(context));
        await service.AddAsync(NewUserDto("user1", SamePassword));

        var result = await service.ValidateCredentialsAsync(new UsuarioAuthDTO
        {
            UserName = "user1",
            Password = "WrongPassword9"
        });

        Assert.Null(result);
    }

    [Fact]
    public async Task ValidateCredentialsAsync_WithLegacyAesHash_RehashesToBcrypt()
    {
        using var context = CreateNewContext();
        var service = new UsuarioServices(new UsuarioRepository(context));
        context.Usuario.Add(new Usuario
        {
            UserName = "legacy",
            Nombre = "Legacy",
            Apellido = "User",
            PasswordHash = EncryptionHelper.Encrypt(SamePassword),
            RolId = 1,
            Celular = "1155550001",
            SucursalID = 1
        });
        await context.SaveChangesAsync();

        var result = await service.ValidateCredentialsAsync(new UsuarioAuthDTO
        {
            UserName = "legacy",
            Password = SamePassword
        });

        Assert.NotNull(result);
        var stored = (await context.Usuario.SingleAsync(u => u.UserName == "legacy")).PasswordHash;
        Assert.True(PasswordHasher.IsBcryptHash(stored));
        Assert.True(BCrypt.Net.BCrypt.Verify(SamePassword, stored!));
    }

    [Fact]
    public async Task ValidateCredentialsAsync_WithLegacyAesHash_RejectsWrongPasswordWithoutRehashing()
    {
        using var context = CreateNewContext();
        var service = new UsuarioServices(new UsuarioRepository(context));
        var legacy = EncryptionHelper.Encrypt(SamePassword);
        context.Usuario.Add(new Usuario
        {
            UserName = "legacy",
            Nombre = "Legacy",
            Apellido = "User",
            PasswordHash = legacy,
            RolId = 1,
            Celular = "1155550001",
            SucursalID = 1
        });
        await context.SaveChangesAsync();

        var result = await service.ValidateCredentialsAsync(new UsuarioAuthDTO
        {
            UserName = "legacy",
            Password = "WrongPassword9"
        });

        Assert.Null(result);
        var stored = (await context.Usuario.SingleAsync(u => u.UserName == "legacy")).PasswordHash;
        Assert.Equal(legacy, stored);
    }

    [Fact]
    public async Task ChangePassAsync_WithLegacyHash_StoresBcryptForNewPassword()
    {
        using var context = CreateNewContext();
        var service = new UsuarioServices(new UsuarioRepository(context));
        context.Usuario.Add(new Usuario
        {
            UserName = "legacy",
            Nombre = "Legacy",
            Apellido = "User",
            PasswordHash = EncryptionHelper.Encrypt(SamePassword),
            RolId = 1,
            Celular = "1155550001",
            SucursalID = 1
        });
        await context.SaveChangesAsync();

        const string newPassword = "NewPassword12";
        var result = await service.ChangePassAsync(new UsuarioCambioPassDTO
        {
            UserName = "legacy",
            OldPassword = SamePassword,
            NewPassword = newPassword
        });

        Assert.NotNull(result);
        Assert.Null(result!.Password);
        var stored = (await context.Usuario.SingleAsync(u => u.UserName == "legacy")).PasswordHash;
        Assert.True(BCrypt.Net.BCrypt.Verify(newPassword, stored!));
    }

    [Theory]
    [InlineData("Short1!")]
    [InlineData("Abcdefgh123")]
    public void PasswordPolicy_RejectsPasswordsShorterThan12(string password)
    {
        Assert.False(PasswordPolicy.IsValid(password));
    }

    [Fact]
    public void PasswordPolicy_RejectsNull()
    {
        Assert.False(PasswordPolicy.IsValid(null));
    }

    [Fact]
    public void PasswordPolicy_RejectsPasswordsLongerThan128()
    {
        Assert.False(PasswordPolicy.IsValid(new string('a', 129)));
    }

    [Theory]
    [InlineData("Abcdefgh1234")]
    [InlineData("Ab-cd_ef1234")]
    public void PasswordPolicy_Accepts12To128WithoutCharsetFilter(string password)
    {
        Assert.True(PasswordPolicy.IsValid(password));
    }

    [Fact]
    public async Task Create_RejectsPasswordShorterThan12()
    {
        using var context = CreateNewContext();
        var controller = BuildController(context);

        var exception = await Assert.ThrowsAsync<BadHttpRequestException>(
            () => controller.Create(NewUserDto("shortuser", "Abcdefgh123")));

        Assert.Equal(PasswordPolicy.Message, exception.Message);
    }

    [Fact]
    public async Task Create_AcceptsTwelveCharPasswordWithDashAndUnderscore()
    {
        using var context = CreateNewContext();
        var controller = BuildController(context);

        var result = await controller.Create(NewUserDto("okuser", "Ab-cd_ef1234"));

        Assert.IsType<CreatedAtActionResult>(result.Result);
        var stored = (await context.Usuario.SingleAsync(u => u.UserName == "okuser")).PasswordHash;
        Assert.True(BCrypt.Net.BCrypt.Verify("Ab-cd_ef1234", stored!));
    }

    private static UsuarioController BuildController(AppDbContext context)
    {
        var usuarioService = new UsuarioServices(new UsuarioRepository(context));
        var authService = new StubAuthService();
        var rolService = new RolServices(new Repository<Rol>(context));
        var sucursalService = new SucursalServices(new Repository<Sucursales>(context));
        var usuarioAudit = new UsuarioAuditServices(new UsuarioAuditRepository(context));
        return new UsuarioController(usuarioService, authService, rolService, sucursalService, usuarioAudit);
    }

    private sealed class StubAuthService : IAuthService
    {
        public string AuthToken(UsuarioFullDTO usuario, string rol, string sucursal) => "stub-token";
    }
}
