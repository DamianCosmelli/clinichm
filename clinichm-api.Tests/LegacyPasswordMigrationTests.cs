using clinichm_api.Data;
using clinichm_api.DTOs;
using clinichm_api.Models;
using clinichm_api.Repositories;
using clinichm_api.Scripts;
using clinichm_api.Services;
using clinichm_api.Utils;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace clinichm_api.Tests;

/// <summary>
/// Contract of the one-time AES-to-BCrypt migration: it converts, preserves the
/// password, is idempotent, and never writes a partial batch.
/// </summary>
[Collection("legacy-aes")]
public class LegacyPasswordMigrationTests
{
    private const string Password = "LegacyPass12";

    private static AppDbContext NewContext() => new(NewOptions());

    private static DbContextOptions<AppDbContext> NewOptions() =>
        new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

    private static Usuario Legacy(int id, string userName, string passwordHash) => new()
    {
        Id = id,
        UserName = userName,
        Nombre = "Legacy",
        Apellido = "User",
        PasswordHash = passwordHash,
        RolId = 1,
        Celular = "1155550001",
        SucursalID = 1
    };

    [Fact]
    public async Task MigrateAsync_ConvertsLegacyRowAndPreservesPassword()
    {
        using var context = NewContext();
        context.Usuario.Add(Legacy(1, "superadmin", LegacyEncryptionFixture.Encrypt(Password)));
        await context.SaveChangesAsync();

        var report = await LegacyPasswordMigration.MigrateAsync(context, LegacyEncryptionFixture.Settings);

        Assert.Empty(report.Failures);
        Assert.Equal(1, report.Migrated);
        Assert.Equal(0, report.Remaining);
        Assert.True(report.Succeeded);

        var stored = (await context.Usuario.SingleAsync(u => u.Id == 1)).PasswordHash!;
        Assert.True(PasswordHasher.IsBcryptHash(stored));
        Assert.True(PasswordHasher.Verify(Password, stored));

        var login = await new UsuarioServices(new UsuarioRepository(context))
            .ValidateCredentialsAsync(new UsuarioAuthDTO { UserName = "superadmin", Password = Password });

        Assert.NotNull(login);
    }

    [Fact]
    public async Task MigrateAsync_IsIdempotent()
    {
        using var context = NewContext();
        context.Usuario.Add(Legacy(1, "superadmin", LegacyEncryptionFixture.Encrypt(Password)));
        await context.SaveChangesAsync();

        await LegacyPasswordMigration.MigrateAsync(context, LegacyEncryptionFixture.Settings);
        var second = await LegacyPasswordMigration.MigrateAsync(context, LegacyEncryptionFixture.Settings);

        Assert.Equal(0, second.Migrated);
        Assert.Equal(0, second.Remaining);
        Assert.True(second.Succeeded);
    }

    [Fact]
    public async Task MigrateAsync_DoesNotWriteAnyRowWhenOneRowFails()
    {
        var options = NewOptions();
        using (var seed = new AppDbContext(options))
        {
            seed.Usuario.Add(Legacy(1, "valid", LegacyEncryptionFixture.Encrypt(Password)));
            seed.Usuario.Add(Legacy(2, "broken", "not-a-cipher-text"));
            await seed.SaveChangesAsync();
        }

        using (var context = new AppDbContext(options))
        {
            var report = await LegacyPasswordMigration.MigrateAsync(context, LegacyEncryptionFixture.Settings);

            Assert.Single(report.Failures);
            Assert.Equal(2, report.Remaining);
            Assert.False(report.Succeeded);
        }

        using (var verify = new AppDbContext(options))
        {
            var valid = await verify.Usuario.SingleAsync(u => u.Id == 1);
            Assert.False(PasswordHasher.IsBcryptHash(valid.PasswordHash));
            LegacyEncryptionFixture.Initialize();
            Assert.Equal(Password, EncryptionHelper.Decrypt(valid.PasswordHash!));
        }
    }

    [Fact]
    public async Task MigrateAsync_ReportsMissingConfigurationWithoutWriting()
    {
        using var context = NewContext();
        context.Usuario.Add(Legacy(1, "superadmin", LegacyEncryptionFixture.Encrypt(Password)));
        await context.SaveChangesAsync();

        var report = await LegacyPasswordMigration.MigrateAsync(context, new EncryptionSettings());

        Assert.Single(report.Failures);
        Assert.Equal(0, report.Migrated);
        Assert.False(report.Succeeded);
        var stored = (await context.Usuario.SingleAsync(u => u.Id == 1)).PasswordHash;
        Assert.False(PasswordHasher.IsBcryptHash(stored));
    }
}
