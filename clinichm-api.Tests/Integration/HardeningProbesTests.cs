using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Threading.Tasks;
using clinichm_api.Middleware;
using clinichm_api.Utils;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace clinichm_api.Tests.Integration;

/// <summary>
/// S5 / ADR-001 §9.9: el contador cuenta por usuario y por IP, corta en el quinto fallo
/// y reinicia el contador del usuario cuando el login acierta.
/// </summary>
public class LoginAttemptLimiterTests
{
    private static LoginAttemptLimiter NewLimiter(out MemoryCache cache)
    {
        cache = new MemoryCache(new MemoryCacheOptions());
        return new LoginAttemptLimiter(cache);
    }

    [Fact]
    public void BlocksAtTheFifthFailure()
    {
        var limiter = NewLimiter(out _);
        for (var i = 0; i < LoginAttemptLimiter.MaxFailures - 1; i++)
        {
            limiter.RegisterFailure("alice", "10.0.0.1");
        }

        Assert.False(limiter.IsBlocked("alice", "10.0.0.1"));

        limiter.RegisterFailure("alice", "10.0.0.1");

        Assert.True(limiter.IsBlocked("alice", "10.0.0.1"));
    }

    [Fact]
    public void CountsPerUserAndPerIpIndependently()
    {
        var limiter = NewLimiter(out _);
        for (var i = 0; i < LoginAttemptLimiter.MaxFailures; i++)
        {
            limiter.RegisterFailure("alice", "10.0.0.1");
        }

        Assert.True(limiter.IsBlocked("alice", "10.0.0.9"));
        Assert.True(limiter.IsBlocked("bob", "10.0.0.1"));
        Assert.False(limiter.IsBlocked("bob", "10.0.0.2"));
    }

    [Fact]
    public void ResetClearsTheUserCounterOnly()
    {
        var limiter = NewLimiter(out _);
        for (var i = 0; i < LoginAttemptLimiter.MaxFailures; i++)
        {
            limiter.RegisterFailure("alice", "10.0.0.1");
        }

        limiter.Reset("alice");

        Assert.False(limiter.IsBlocked("alice", "10.0.0.2"));
        Assert.True(limiter.IsBlocked("bob", "10.0.0.1"));
    }

    [Fact]
    public void UserKeyIsCaseAndWhitespaceInsensitive()
    {
        var limiter = NewLimiter(out _);
        for (var i = 0; i < LoginAttemptLimiter.MaxFailures; i++)
        {
            limiter.RegisterFailure("  Alice ", "10.0.0.1");
        }

        Assert.True(limiter.IsBlocked("alice", "10.0.0.2"));
    }
}

/// <summary>
/// S5 / ADR-001 §9.9: la firma se valida sobre el cuerpo crudo, se rebobina para el
/// enlace de modelos y sin secreto la petición se rechaza.
/// </summary>
public class WhatsAppSignatureMiddlewareTests
{
    private const string Payload = "{\"entry\":[{\"id\":\"1\"}]}";

    private static IConfiguration Cfg(string? secret) =>
        new ConfigurationBuilder()
            .AddInMemoryCollection(secret is null
                ? new Dictionary<string, string?>()
                : new Dictionary<string, string?> { ["WhatsAppApi:AppSecret"] = secret })
            .Build();

    private static string Sign(string body, string secret) =>
        "sha256=" + Convert.ToHexString(
                HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), Encoding.UTF8.GetBytes(body)))
            .ToLowerInvariant();

    private static DefaultHttpContext Context(string method, string path, string body)
    {
        var context = new DefaultHttpContext();
        context.Request.Method = method;
        context.Request.Path = path;
        context.Request.Body = new MemoryStream(Encoding.UTF8.GetBytes(body));
        return context;
    }

    [Fact]
    public async Task MissingSecret_FailsClosed()
    {
        var invoked = false;
        var middleware = new WhatsAppSignatureMiddleware(
            _ => { invoked = true; return Task.CompletedTask; }, Cfg(secret: null));
        var context = Context("POST", "/api/webhook", Payload);
        context.Request.Headers["X-Hub-Signature-256"] = Sign(Payload, "whatever");

        await middleware.InvokeAsync(context);

        Assert.False(invoked);
        Assert.Equal(StatusCodes.Status401Unauthorized, context.Response.StatusCode);
    }

    [Fact]
    public async Task EmptySecret_FailsClosed()
    {
        var invoked = false;
        var middleware = new WhatsAppSignatureMiddleware(
            _ => { invoked = true; return Task.CompletedTask; }, Cfg(secret: ""));
        var context = Context("POST", "/api/webhook", Payload);
        context.Request.Headers["X-Hub-Signature-256"] = Sign(Payload, "");

        await middleware.InvokeAsync(context);

        Assert.False(invoked);
        Assert.Equal(StatusCodes.Status401Unauthorized, context.Response.StatusCode);
    }

    [Fact]
    public async Task WrongSignature_IsRejected()
    {
        var invoked = false;
        var middleware = new WhatsAppSignatureMiddleware(
            _ => { invoked = true; return Task.CompletedTask; }, Cfg("probe-secret"));
        var context = Context("POST", "/api/webhook", Payload);
        context.Request.Headers["X-Hub-Signature-256"] = Sign(Payload, "other-secret");

        await middleware.InvokeAsync(context);

        Assert.False(invoked);
        Assert.Equal(StatusCodes.Status401Unauthorized, context.Response.StatusCode);
    }

    [Fact]
    public async Task ValidSignature_RewindsTheBodyBeforeNext()
    {
        string? seen = null;
        var middleware = new WhatsAppSignatureMiddleware(
            async next =>
            {
                using var reader = new StreamReader(
                    next.Request.Body, Encoding.UTF8, false, 1024, leaveOpen: true);
                seen = await reader.ReadToEndAsync();
            }, Cfg("probe-secret"));
        var context = Context("POST", "/api/webhook", Payload);
        context.Request.Headers["X-Hub-Signature-256"] = Sign(Payload, "probe-secret");

        await middleware.InvokeAsync(context);

        Assert.Equal(Payload, seen);
    }

    [Fact]
    public async Task NonWebhookRequests_AreNotInspected()
    {
        foreach (var (method, path) in new[] { ("POST", "/api/pacientes"), ("GET", "/api/webhook"), ("POST", "/api/webhook/extra") })
        {
            var invoked = false;
            var middleware = new WhatsAppSignatureMiddleware(
                _ => { invoked = true; return Task.CompletedTask; }, Cfg(secret: null));
            var context = Context(method, path, Payload);

            await middleware.InvokeAsync(context);

            Assert.True(invoked, $"{method} {path} should pass through");
        }
    }
}

/// <summary>
/// S5 / ADR-001 §12.9: integración del contador con el pipeline real de login.
/// </summary>
public class LoginAttemptPipelineTests : IClassFixture<ApiFactory>
{
    private const string Password = "Abcdefgh1234";
    private readonly ApiFactory _factory;

    public LoginAttemptPipelineTests(ApiFactory factory)
    {
        _factory = factory;
    }

    private HttpClient Client() => _factory.CreateClient(new WebApplicationFactoryClientOptions
    {
        AllowAutoRedirect = false,
        HandleCookies = false
    });

    private static Task<HttpResponseMessage> Login(
        HttpClient client, string user, string password, string? ip)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/auth/login")
        {
            Content = JsonContent.Create(new { userName = user, password })
        };

        // Programa confía en X-Forwarded-For tras limpiar KnownProxies: fija la IP del contador.
        if (ip is not null)
        {
            request.Headers.Add("X-Forwarded-For", ip);
        }

        return client.SendAsync(request);
    }

    [Fact]
    public async Task FiveFailuresBlockAnotherUserFromTheSameIp()
    {
        _factory.SeedUser("probe-ip-a", Password, rolId: 1);
        _factory.SeedUser("probe-ip-b", Password, rolId: 1);
        using var client = Client();

        for (var i = 0; i < 5; i++)
        {
            Assert.Equal(
                HttpStatusCode.Unauthorized,
                (await Login(client, "probe-ip-a", "WrongPassword123", null)).StatusCode);
        }

        var other = await Login(client, "probe-ip-b", Password, null);

        Assert.Equal(HttpStatusCode.TooManyRequests, other.StatusCode);
        Assert.False(other.Headers.Contains("Set-Cookie"));
    }

    [Fact]
    public async Task SuccessfulLoginResetsTheUserCounter()
    {
        _factory.SeedUser("probe-reset", Password, rolId: 1);
        using var client = Client();

        for (var i = 1; i <= 4; i++)
        {
            Assert.Equal(
                HttpStatusCode.Unauthorized,
                (await Login(client, "probe-reset", "WrongPassword123", $"10.2.0.{i}")).StatusCode);
        }

        Assert.Equal(
            HttpStatusCode.OK,
            (await Login(client, "probe-reset", Password, "10.2.1.1")).StatusCode);

        // Sin el reinicio, estos fallos serían el sexto y el séptimo: responderían 429.
        Assert.Equal(
            HttpStatusCode.Unauthorized,
            (await Login(client, "probe-reset", "WrongPassword123", "10.2.2.1")).StatusCode);
        Assert.Equal(
            HttpStatusCode.Unauthorized,
            (await Login(client, "probe-reset", "WrongPassword123", "10.2.2.2")).StatusCode);
    }
}
