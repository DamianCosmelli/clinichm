using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;
using clinichm_api.Middleware;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Serilog;
using Serilog.Core;
using Serilog.Events;
using Xunit;

namespace clinichm_api.Tests.Middleware;

/// <summary>
/// Contrato de las respuestas de error del middleware (M-BE-12). El detalle interno vive solo en
/// el log, correlacionado por el mismo identificador que devuelve el cuerpo.
/// </summary>
[Collection("serilog-global")]
public class ExceptionMiddlewareTests
{
    private const string InternalDetail = "Table 'clinichm.pacientes' doesn't exist";

    [Fact]
    public async Task UnhandledException_ReturnsGenericBodyWithTraceId()
    {
        var context = NewContext("trace-500");
        var middleware = new ExceptionMiddleware(_ => throw new InvalidOperationException(InternalDetail));

        await middleware.Invoke(context);

        Assert.Equal(StatusCodes.Status500InternalServerError, context.Response.StatusCode);
        var body = await ReadJsonAsync(context);

        Assert.Equal("INTERNAL_ERROR", body.GetProperty("code").GetString());
        Assert.Equal("Ocurrió un error interno.", body.GetProperty("message").GetString());
        Assert.Equal("trace-500", body.GetProperty("traceId").GetString());
        Assert.DoesNotContain(InternalDetail, body.ToString());
    }

    [Fact]
    public async Task UnauthorizedAccessException_DoesNotEchoTheExceptionMessage()
    {
        var context = NewContext("trace-401");
        var middleware = new ExceptionMiddleware(_ =>
            throw new UnauthorizedAccessException("El usuario 17 no tiene el rol Caja"));

        await middleware.Invoke(context);

        Assert.Equal(StatusCodes.Status401Unauthorized, context.Response.StatusCode);
        var body = await ReadJsonAsync(context);

        Assert.Equal("UNAUTHORIZED", body.GetProperty("code").GetString());
        Assert.Equal("Acceso no autorizado.", body.GetProperty("message").GetString());
        Assert.Equal("trace-401", body.GetProperty("traceId").GetString());
        Assert.DoesNotContain("rol Caja", body.ToString());
    }

    [Fact]
    public async Task UnhandledException_WithInnerException_LeaksNeitherMessage()
    {
        var inner = new Exception("MySql.Data.MySqlClient: Table 'clinichm.pacientes' doesn't exist");
        var context = NewContext("trace-inner");
        var middleware = new ExceptionMiddleware(_ =>
            throw new InvalidOperationException("Error en la base de datos", inner));

        await middleware.Invoke(context);

        var body = await ReadJsonAsync(context);

        // El cuerpo tiene exactamente code, message y traceId: ni un campo de más que reabra la fuga.
        Assert.Equal(3, body.EnumerateObject().Count());
        Assert.Equal("Ocurrió un error interno.", body.GetProperty("message").GetString());
        Assert.DoesNotContain("pacientes", body.GetRawText());
        Assert.DoesNotContain("MySql", body.GetRawText());
    }

    [Fact]
    public async Task UnhandledException_LogCarriesTheSameTraceIdAndDetail()
    {
        var sink = new CapturingSink();
        var previous = Log.Logger;
        Log.Logger = new LoggerConfiguration().WriteTo.Sink(sink).CreateLogger();
        try
        {
            var exception = new InvalidOperationException("detalle interno 12345");
            var context = NewContext("corr-1");

            await new ExceptionMiddleware(_ => throw exception).Invoke(context);

            var body = await ReadJsonAsync(context);
            var entry = Assert.Single(sink.Events);

            Assert.Same(exception, entry.Exception);
            Assert.Equal("corr-1", entry.Properties["TraceId"].ToString().Trim('"'));
            Assert.Equal("corr-1", body.GetProperty("traceId").GetString());
            Assert.Contains("detalle interno 12345", entry.RenderMessage() + entry.Exception);
        }
        finally
        {
            Log.Logger = previous;
        }
    }

    private static DefaultHttpContext NewContext(string traceId)
    {
        var context = new DefaultHttpContext
        {
            RequestServices = new ServiceCollection().BuildServiceProvider()
        };
        context.Response.Body = new MemoryStream();
        context.TraceIdentifier = traceId;
        return context;
    }

    private static async Task<JsonElement> ReadJsonAsync(DefaultHttpContext context)
    {
        context.Response.Body.Position = 0;
        using var document = await JsonDocument.ParseAsync(context.Response.Body);
        return document.RootElement.Clone();
    }

    private sealed class CapturingSink : ILogEventSink
    {
        public List<LogEvent> Events { get; } = new();

        public void Emit(LogEvent logEvent)
        {
            lock (Events)
            {
                Events.Add(logEvent);
            }
        }
    }
}

/// <summary>
/// Las pruebas que reemplazan el logger estático de Serilog no pueden correr en paralelo con las de
/// integración: arrancar la API vuelve a configurar `Log.Logger` y vaciarlo al cerrar.
/// </summary>
[CollectionDefinition("serilog-global", DisableParallelization = true)]
public class SerilogGlobalCollection
{
}
