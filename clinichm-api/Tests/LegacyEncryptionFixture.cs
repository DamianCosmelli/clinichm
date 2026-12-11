namespace clinichm_api.Tests;

/// <summary>
/// Shared AES key/IV for the suites that exercise the one-time legacy migration.
/// <see cref="EncryptionHelper"/> keeps static state, so every class that uses it
/// joins the same xUnit collection to stay serialized.
/// </summary>
internal static class LegacyEncryptionFixture
{
    internal const string Key = "TestEncryptionKey123456789012345";
    internal const string Iv = "TestIV1234567890";

    internal static EncryptionSettings Settings => new() { Key = Key, IV = Iv };

    internal static void Initialize() =>
        EncryptionHelper.Initialize(Microsoft.Extensions.Options.Options.Create(Settings));

    internal static string Encrypt(string plainText)
    {
        Initialize();
        return EncryptionHelper.Encrypt(plainText);
    }
}
