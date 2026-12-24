using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Http;
using Serilog;

namespace clinichm_api.Middleware;

/// <summary>
/// Valida la firma HMAC-SHA256 de Meta (<c>X-Hub-Signature-256</c>) sobre el cuerpo
/// crudo de los POST a <c>/api/webhook</c> (ADR-001 §9.9, escenario 10 de §12).
/// Sin <c>WhatsAppApi:AppSecret</c> configurado la petición se rechaza: el webhook
/// nunca queda abierto por omisión.
/// </summary>
public sealed class WhatsAppSignatureMiddleware
{
    private const string SignatureHeader = "X-Hub-Signature-256";

    private readonly RequestDelegate _next;
    private readonly string? _appSecret;

    public WhatsAppSignatureMiddleware(RequestDelegate next, IConfiguration configuration)
    {
        _next = next;
        _appSecret = configuration["WhatsAppApi:AppSecret"];
    }

    public async Task InvokeAsync(HttpContext context)
    {
        var isWebhookEndpoint =
            context.Request.Path.StartsWithSegments("/api/webhook", out var remaining) &&
            (string.IsNullOrEmpty(remaining.Value) || remaining.Value == "/");

        if (HttpMethods.IsPost(context.Request.Method) && isWebhookEndpoint)
        {
            context.Request.EnableBuffering();

            string body;
            using (var reader = new StreamReader(
                       context.Request.Body,
                       Encoding.UTF8,
                       detectEncodingFromByteOrderMarks: false,
                       leaveOpen: true))
            {
                body = await reader.ReadToEndAsync();
            }

            // El modelo se enlaza después: se rebobina el cuerpo ya almacenado.
            context.Request.Body.Position = 0;

            if (!HasValidSignature(body, context.Request.Headers[SignatureHeader].ToString()))
            {
                Log.Warning("WhatsApp - Webhook rechazado: firma ausente o inválida.");
                context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                return;
            }
        }

        await _next(context);
    }

    private bool HasValidSignature(string body, string providedSignature)
    {
        if (string.IsNullOrWhiteSpace(_appSecret) || string.IsNullOrWhiteSpace(providedSignature))
        {
            return false;
        }

        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(_appSecret));
        var expected = "sha256=" + Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(body)))
            .ToLowerInvariant();

        var expectedBytes = Encoding.ASCII.GetBytes(expected);
        var providedBytes = Encoding.ASCII.GetBytes(providedSignature.Trim());

        return expectedBytes.Length == providedBytes.Length &&
               CryptographicOperations.FixedTimeEquals(expectedBytes, providedBytes);
    }
}
