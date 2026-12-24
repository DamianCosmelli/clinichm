using System;

namespace clinichm_api.Utils
{
    /// <summary>
    /// Reloj de negocio en la zona horaria de Argentina. Resuelve la zona de forma explícita en
    /// cada lectura para no depender de la caché global de <see cref="TimeZoneInfo"/>.
    /// </summary>
    public static class ArgentinaTime
    {
        public const string ZoneId = "America/Argentina/Buenos_Aires";

        public static TimeZoneInfo Zone { get; } = TimeZoneInfo.FindSystemTimeZoneById(ZoneId);

        public static DateTime Now(TimeProvider timeProvider) =>
            TimeZoneInfo.ConvertTime(timeProvider.GetUtcNow(), Zone).DateTime;

        public static DateTime Today(TimeProvider timeProvider) => Now(timeProvider).Date;
    }
}
