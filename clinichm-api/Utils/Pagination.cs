namespace clinichm_api.Utils
{
    /// <summary>
    /// Traduce los parámetros de paginación que llegan del cliente a un rango que el servidor
    /// acepta. Un valor ausente o absurdo no rompe el listado: cae al valor por defecto y el techo
    /// lo pone el servidor, no el cliente.
    /// </summary>
    public static class Pagination
    {
        public const int DefaultPageSize = 25;
        public const int MaxPageSize = 100;

        public static (int Page, int PageSize) Normalize(int? page, int? pageSize)
        {
            var normalizedPage = page.GetValueOrDefault(1);
            if (normalizedPage < 1)
            {
                normalizedPage = 1;
            }

            var normalizedSize = pageSize.GetValueOrDefault(DefaultPageSize);
            if (normalizedSize < 1)
            {
                normalizedSize = DefaultPageSize;
            }

            if (normalizedSize > MaxPageSize)
            {
                normalizedSize = MaxPageSize;
            }

            return (normalizedPage, normalizedSize);
        }
    }
}
