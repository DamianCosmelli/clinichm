namespace clinichm_api.Services.Import
{
    /// <summary>
    /// Rejection of an import request that the caller can fix: unknown model, unsupported
    /// extension, oversized file or too many rows. The status code maps to the HTTP response.
    /// </summary>
    public sealed class ImportValidationException : Exception
    {
        public int StatusCode { get; }

        public ImportValidationException(string message, int statusCode = 400) : base(message)
        {
            StatusCode = statusCode;
        }
    }
}
