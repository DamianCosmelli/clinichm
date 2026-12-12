namespace clinichm_api.Services.Import
{
    /// <summary>
    /// Limits applied to the Excel import endpoint. The request body is capped slightly above
    /// the file limit so multipart overhead does not reject valid files.
    /// </summary>
    public static class ImportLimits
    {
        public const long MaxFileSizeBytes = 5 * 1024 * 1024;
        public const long MaxRequestSizeBytes = MaxFileSizeBytes + (1024 * 1024);
        public const int MaxRows = 5000;

        public const string XlsxExtension = ".xlsx";
        public const string XlsxContentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        public const string OctetStreamContentType = "application/octet-stream";
    }
}
