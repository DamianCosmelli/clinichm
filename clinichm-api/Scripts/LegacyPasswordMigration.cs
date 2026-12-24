using System.Text.Json;
using clinichm_api.Data;
using clinichm_api.Utils;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace clinichm_api.Scripts;

/// <summary>
/// One row that could not be converted. Any failure aborts the whole write.
/// </summary>
public sealed record LegacyPasswordMigrationFailure(int UsuarioId, string UserName, string Reason);

/// <summary>
/// Result of <see cref="LegacyPasswordMigration.MigrateAsync"/>. Success requires
/// zero failures and zero unreadable rows left in the store.
/// </summary>
public sealed class LegacyPasswordMigrationReport
{
    public int Migrated { get; init; }
    public int Remaining { get; init; }
    public IReadOnlyList<LegacyPasswordMigrationFailure> Failures { get; init; } =
        Array.Empty<LegacyPasswordMigrationFailure>();

    public bool Succeeded => Failures.Count == 0 && Remaining == 0;
}

/// <summary>
/// One-time conversion of the legacy AES credential rows to BCrypt. The runtime no
/// longer verifies AES rows, so this runs before the AES key is retired. Idempotent:
/// rows that already hold a BCrypt hash are skipped.
/// </summary>
public static class LegacyPasswordMigration
{
    public static async Task<LegacyPasswordMigrationReport> MigrateAsync(
        AppDbContext context,
        EncryptionSettings settings,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(settings.Key) || string.IsNullOrWhiteSpace(settings.IV))
        {
            return new LegacyPasswordMigrationReport
            {
                Failures = new[]
                {
                    new LegacyPasswordMigrationFailure(
                        0,
                        "(configuration)",
                        "Encryption:Key and Encryption:IV are required to read the legacy AES rows.")
                }
            };
        }

        EncryptionHelper.Initialize(Options.Create(settings));

        var usuarios = await context.Usuario.ToListAsync(cancellationToken);
        var pending = usuarios.Where(u => !PasswordHasher.IsBcryptHash(u.PasswordHash)).ToList();
        var failures = new List<LegacyPasswordMigrationFailure>();
        var migrated = 0;

        foreach (var usuario in pending)
        {
            try
            {
                if (string.IsNullOrEmpty(usuario.PasswordHash))
                {
                    throw new InvalidOperationException("PasswordHash is empty.");
                }

                var plain = EncryptionHelper.Decrypt(usuario.PasswordHash);
                if (string.IsNullOrEmpty(plain))
                {
                    throw new InvalidOperationException("Decrypted password is empty.");
                }

                var hash = PasswordHasher.Hash(plain);
                if (!PasswordHasher.Verify(plain, hash))
                {
                    throw new InvalidOperationException("BCrypt round-trip verification failed.");
                }

                usuario.PasswordHash = hash;
                migrated++;
            }
            catch (Exception ex)
            {
                failures.Add(new LegacyPasswordMigrationFailure(usuario.Id, usuario.UserName ?? "(unknown)", ex.Message));
            }
        }

        // A partial batch is never committed: either every legacy row converts or
        // none does, so an operator sees one consistent state.
        if (failures.Count == 0 && migrated > 0)
        {
            await context.SaveChangesAsync(cancellationToken);
        }

        var remaining = (await context.Usuario.AsNoTracking().ToListAsync(cancellationToken))
            .Count(u => !PasswordHasher.IsBcryptHash(u.PasswordHash));

        return new LegacyPasswordMigrationReport
        {
            Migrated = migrated,
            Remaining = remaining,
            Failures = failures
        };
    }

    /// <summary>
    /// CLI entry point: <c>dotnet run --project clinichm-api -- --migrate-legacy-passwords</c>.
    /// Prints the report as JSON and returns a non-zero exit code when it did not converge.
    /// </summary>
    public static async Task<int> RunAsync(
        IServiceProvider services,
        TextWriter output,
        CancellationToken cancellationToken = default)
    {
        using var scope = services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var settings = scope.ServiceProvider.GetRequiredService<IOptions<EncryptionSettings>>().Value;

        var report = await MigrateAsync(context, settings, cancellationToken);
        var json = JsonSerializer.Serialize(report, new JsonSerializerOptions
        {
            WriteIndented = true,
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        });

        await output.WriteLineAsync(json);
        return report.Succeeded ? 0 : 1;
    }
}
