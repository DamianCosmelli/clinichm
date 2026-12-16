using Microsoft.EntityFrameworkCore;
using clinichm_api.Models;
using clinichm_api.Data;
using clinichm_api.Repositories;
using clinichm_api.Services;
using clinichm_api.Extensions;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using clinichm_api.Utils;
using System.Reflection;
using Serilog;
using Serilog.Events;
using clinichm_api.Middleware;
using clinichm_api.Scripts;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Options;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.OpenApi.Models;

var MyAllowSpecificOrigins = "_myAllowSpecificOrigins";
var builder = WebApplication.CreateBuilder(args);

// Configurar Serilog antes de construir la aplicación
Log.Logger = new LoggerConfiguration()
    .MinimumLevel.Information() // Nivel mínimo de logs
    .WriteTo.Console() // Escribe en la consola
    .WriteTo.File(
        "logs/log-.log", //carpeta logs y formato de archivo
        rollingInterval: RollingInterval.Day, // Archivo diario
        retainedFileCountLimit: 5, // Limita el número de archivos a 5
        rollOnFileSizeLimit: true, // Rota los archivos si superan el tamaño límite
        fileSizeLimitBytes: 10485760 // Tamaño de archivo máximo de 10 MB
    )
    .Enrich.FromLogContext() // Añadir contexto adicional a los logs
    .CreateLogger();

    Log.Information("clinichm-api : Inicio correctamente");
try
{
    //Zona Horaria
    TimeZoneInfo argentinaTimeZone = TimeZoneInfo.FindSystemTimeZoneById("America/Argentina/Buenos_Aires");
    TimeZoneInfo.ClearCachedData();  // Asegura que se use la nueva configuración
    TimeZoneInfo localTimeZone = argentinaTimeZone;
    Log.Information("Zona horaria configurada correctamente {TimeZone}", localTimeZone);
    // Add services to the container.

    // Limpiar los proveedores de configuración predeterminados
    builder.Configuration.Sources.Clear();

    // Agregar configuración desde la carpeta "conf". En pruebas de integración el
    // directorio de trabajo no es el del proyecto, así que se busca también junto al
    // ejecutable antes de fallar.
    var confDirectory = new[]
        {
            Path.Combine(Directory.GetCurrentDirectory(), "conf"),
            Path.Combine(AppContext.BaseDirectory, "conf")
        }
        .FirstOrDefault(dir => File.Exists(Path.Combine(dir, "appsettings.json")))
        ?? Path.Combine(Directory.GetCurrentDirectory(), "conf");

    builder.Configuration
        .SetBasePath(confDirectory)
        .AddJsonFile("appsettings.json", optional: false, reloadOnChange: true)
        .AddJsonFile($"appsettings.{builder.Environment.EnvironmentName}.json", optional: true, reloadOnChange: true)
        .AddEnvironmentVariables();

    // La cadena de conexión se resuelve una sola vez. Las pruebas de integración
    // reemplazan el registro del DbContext por su propio proveedor en memoria.
    var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");

    // Configurar HealthChecks. El chequeo de MySQL solo se registra si hay cadena de
    // conexión; así las pruebas de integración (que no tienen MySQL) no intentan conectarse.
    var healthChecks = builder.Services.AddHealthChecks()
        .AddCheck("Service", () =>
            HealthCheckResult.Healthy());
    if (!string.IsNullOrWhiteSpace(connectionString))
    {
        healthChecks.AddMySql(connectionString,
            name: "MySQL",
            failureStatus: HealthStatus.Unhealthy,
            timeout: TimeSpan.FromSeconds(5));
    }

    // Autenticación por cookie de sesión (ADR-001 §9.2). La cookie es host-only,
    // HttpOnly y SameSite=Strict; en producción lleva el prefijo __Host- y Secure=Always.
    var isProductionEnvironment = builder.Environment.IsProduction();
    var sessionCookieName = isProductionEnvironment ? "__Host-clinichm" : "clinichm.dev";
    builder.Services
        .AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
        .AddCookie(options =>
        {
            options.Cookie.Name = sessionCookieName;
            options.Cookie.HttpOnly = true;
            options.Cookie.SameSite = SameSiteMode.Strict;
            options.Cookie.SecurePolicy = isProductionEnvironment ? CookieSecurePolicy.Always : CookieSecurePolicy.SameAsRequest;
            options.Cookie.Path = "/";
            options.Cookie.Domain = null;
            options.ExpireTimeSpan = TimeSpan.FromHours(8);
            options.SlidingExpiration = true;
            options.Events = new CookieAuthenticationEvents
            {
                OnValidatePrincipal = CookieAuthEvents.ValidatePrincipal,
                OnRedirectToLogin = context =>
                {
                    context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                    return Task.CompletedTask;
                },
                OnRedirectToAccessDenied = context =>
                {
                    context.Response.StatusCode = StatusCodes.Status403Forbidden;
                    return Task.CompletedTask;
                }
            };
        });

    builder.Services.AddMemoryCache();

    // Límite de intentos fallidos de login (ADR-001 §9.9): 5 por minuto por usuario y por IP.
    builder.Services.AddSingleton<LoginAttemptLimiter>();

    // Políticas por capacidad (ADR-001 §9.3). La matriz vive en AuthPolicies.
    builder.Services.AddAuthorization(options =>
    {
        foreach (var policy in AuthPolicies.Roles)
        {
            options.AddPolicy(policy.Key, policyBuilder => policyBuilder.RequireRole(policy.Value));
        }
    });

    // Lee los orígenes permitidos desde appsettings. La política admite credenciales (cookie de
    // sesión), así que el comodín no es una opción: WithOrigins("*") con AllowCredentials es inválido.
    var allowedOrigins = builder.Configuration.GetSection("AllowedOrigins").Get<string[]>() ?? Array.Empty<string>();
    if (allowedOrigins.Any(origin => origin == "*"))
    {
        throw new InvalidOperationException(
            "AllowedOrigins no admite el comodín \"*\"; enumera los orígenes permitidos.");
    }

    builder.Services.AddCors(options =>
    {
        options.AddPolicy(name: MyAllowSpecificOrigins,
                        policy =>
                        {
                            if (allowedOrigins.Length > 0)
                            {
                                policy.WithOrigins(allowedOrigins)
                                        .AllowAnyMethod()
                                        .AllowAnyHeader()
                                        .AllowCredentials();
                            }
                        });
    });
    
    builder.Services.AddControllers(options =>
    {
        // Configuracion global para filtros de excepciones
        options.Filters.Add(new NotFoundResultFilter());
        options.Filters.Add(new BadRequestResultFilter());

    })
    .AddJsonOptions(options =>
    {
        // Configurar JSON para usar el convertidor de decimal de manera Global
        options.JsonSerializerOptions.Converters.Add(new DecimalJsonConverter());
    });

builder.Services.AddDbContext<AppDbContext>(options =>
{
    if (string.IsNullOrWhiteSpace(connectionString))
    {
        // Sin cadena de conexión no hay proveedor que configurar: las pruebas de
        // integración reemplazan este registro y un despliegue sin cadena falla al
        // resolver el contexto en lugar de arrancar con un esquema inexistente.
        return;
    }

    var serverVersionSetting = builder.Configuration["Database:ServerVersion"];
    var serverVersion = string.IsNullOrWhiteSpace(serverVersionSetting)
        ? ServerVersion.AutoDetect(connectionString)
        : ServerVersion.Parse(serverVersionSetting);
    options.UseMySql(connectionString, serverVersion);
});

    // Mover la configuración de los servicios a una clase de extensión
    // Registra IHttpClientFactory
    builder.Services.AddHttpClient();
    // Registro de repository
    builder.Services.AddApplicationRepository();
    // Registro de Services
    builder.Services.AddServicesFromAssembly(Assembly.GetExecutingAssembly());

    // Learn more about configuring Swagger/OpenAPI at https://aka.ms/aspnetcore/swashbuckle
    builder.Services.AddEndpointsApiExplorer();
    builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new() { Title = "Mi API", Version = "v1" });
    // La sesión es una cookie HttpOnly: Swagger UI la conserva al probar el login y el navegador
    // la envía en los endpoints protegidos. Se declara con el nombre vigente del entorno.
    c.AddSecurityDefinition("cookieAuth", new OpenApiSecurityScheme
    {
        Type = SecuritySchemeType.ApiKey,
        In = ParameterLocation.Cookie,
        Name = sessionCookieName,
        Description = "Cookie de sesión HttpOnly emitida por POST /api/auth/login. Iniciar sesión desde Swagger UI y luego ejecutar el endpoint protegido; el navegador envía la cookie automáticamente."
    });
    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "cookieAuth"
                }
            },
            Array.Empty<string>()
        }
    });
});

    builder.Services.Configure<EncryptionSettings>(builder.Configuration.GetSection("Encryption"));

    var app = builder.Build();

    // Migrador de una pasada para las filas AES heredadas. No arranca el servidor:
    // imprime el reporte y termina. Ver README, "Migración de contraseñas heredadas".
    if (args.Contains("--migrate-legacy-passwords", StringComparer.Ordinal))
    {
        Environment.ExitCode = await LegacyPasswordMigration.RunAsync(app.Services, Console.Out);
        return;
    }

    // nginx termina TLS y reenvía X-Forwarded-Proto/For. La API solo es alcanzable desde
    // la red interna del compose, así que se aceptan los proxies de esa red.
    var forwardedHeaders = new ForwardedHeadersOptions
    {
        ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto
    };
    forwardedHeaders.KnownNetworks.Clear();
    forwardedHeaders.KnownProxies.Clear();
    app.UseForwardedHeaders(forwardedHeaders);

    // Aplicar migraciones pendientes al arrancar: un clon limpio no debe requerir pasos manuales.
    // Reintenta mientras MySQL termina de aceptar conexiones; si nunca responde, la aplicación
    // falla al iniciar en lugar de quedar arriba con un esquema incompleto.
    const int maxIntentosMigracion = 30;
    for (var intento = 1; intento <= maxIntentosMigracion; intento++)
    {
        try
        {
            using var migracionScope = app.Services.CreateScope();
            var db = migracionScope.ServiceProvider.GetRequiredService<AppDbContext>();
            // Solo un proveedor relacional necesita aplicar migraciones.
            if (db.Database.IsRelational())
            {
                db.Database.Migrate();
            }
            Log.Information("Migraciones de base de datos aplicadas");
            break;
        }
        catch (Exception ex) when (intento < maxIntentosMigracion)
        {
            Log.Warning(ex, "Base de datos no disponible todavía (intento {Intento}/{MaxIntentos})", intento, maxIntentosMigracion);
            Thread.Sleep(TimeSpan.FromSeconds(2));
        }
    }

    // Middleware de Excepciones 500
    app.UseMiddleware<ExceptionMiddleware>();

    // Firma HMAC del webhook de WhatsApp antes del enlace de modelos (ADR-001 §9.9).
    app.UseMiddleware<WhatsAppSignatureMiddleware>();

    // Configure the HTTP request pipeline.
    if (app.Environment.IsDevelopment())
    {
        app.UseSwagger();
        app.UseSwaggerUI();
    }

    app.UseCors(MyAllowSpecificOrigins);

    // En producción el TLS (si existe) lo termina nginx. Redirigir a https desde la API
    // rompería el proxy HTTP interno.
    if (!app.Environment.IsProduction())
    {
        app.UseHttpsRedirection();
    }

    app.UseAuthentication();

    app.UseAuthorization();

    // Toda acción requiere sesión salvo las marcadas [AllowAnonymous]: login, salud y webhook.
    app.MapControllers().RequireAuthorization();

    app.Run();

}
catch (Exception ex)
{
    Log.Fatal(ex, "La aplicación falló al iniciarse.");
}
finally
{
    Log.CloseAndFlush(); // Asegúrate de cerrar y vaciar los logs
}

public partial class Program {}

