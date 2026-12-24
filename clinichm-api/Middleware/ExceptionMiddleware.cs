using System.Net;
using Serilog;

namespace clinichm_api.Middleware
{
    /// <summary>
    /// Traduce una excepción no controlada a una respuesta sin detalle interno (M-BE-12).
    /// El mensaje de la excepción queda solo en el log, correlacionado por
    /// <see cref="HttpContext.TraceIdentifier"/>, que viaja también en el cuerpo.
    /// </summary>
    public class ExceptionMiddleware
    {
        private readonly RequestDelegate _next;

        public ExceptionMiddleware(RequestDelegate next)
        {
            _next = next;
        }

        public async Task Invoke(HttpContext context)
        {
            try
            {
                await _next(context);
            }
            catch (UnauthorizedAccessException unauthorizedEx)
            {
                Log.Error(
                    unauthorizedEx,
                    "[HTTP-401] [traceId: {TraceId}] [path: {requestPath}] Acceso no autorizado",
                    context.TraceIdentifier,
                    context.Request.Path);

                await WriteErrorAsync(
                    context,
                    HttpStatusCode.Unauthorized,
                    "UNAUTHORIZED",
                    "Acceso no autorizado.");
            }
            catch (Exception ex)
            {
                Log.Error(
                    ex,
                    "[HTTP-500] [traceId: {TraceId}] [path: {requestPath}] Ocurrió un error no manejado",
                    context.TraceIdentifier,
                    context.Request.Path);

                await WriteErrorAsync(
                    context,
                    HttpStatusCode.InternalServerError,
                    "INTERNAL_ERROR",
                    "Ocurrió un error interno.");
            }
        }

        private static async Task WriteErrorAsync(
            HttpContext context,
            HttpStatusCode status,
            string code,
            string message)
        {
            context.Response.ContentType = "application/json";
            context.Response.StatusCode = (int)status;
            await context.Response.WriteAsJsonAsync(new
            {
                code,
                message,
                traceId = context.TraceIdentifier
            });
        }
    }
}
