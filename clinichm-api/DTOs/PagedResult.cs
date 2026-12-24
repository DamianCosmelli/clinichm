namespace clinichm_api.DTOs
{
    /// <summary>
    /// Una página de un listado. El cliente pide <c>page</c> y <c>pageSize</c>; el servidor decide
    /// además el techo real, así que <c>PageSize</c> puede ser menor que el solicitado.
    /// </summary>
    public class PagedResult<T>
    {
        public IReadOnlyList<T> Items { get; init; } = Array.Empty<T>();
        public int Total { get; init; }
        public int Page { get; init; }
        public int PageSize { get; init; }
    }
}
