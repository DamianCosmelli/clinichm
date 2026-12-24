namespace clinichm_api.DTOs
{
    public class MovimientoCajaDTO
    {
        public int IdMedico { get; set; }
        public int IdPaciente { get; set; }
        public string? NumeroFactura { get; set; }
        public int IdMedioPago { get; set; }
        public decimal Monto { get; set; }
        public string TipoMovimiento { get; set; } = null!;
        public DateTime FechaHora { get; set; }
        public string? FechaHoraTransf { get; set; }
        public int IdSucursal { get; set; } // Nueva propiedad
        public int IdCierreCaja { get; set; } // Nueva propiedad

        //Se agrega IdEmpleado y Campo DescripcionRetiro
        public int? IdEmpleado { get; set; }
        public string? DescripcionRetiro { get; set; }
        public decimal CotizacionDolar { get; set; }
        public int? MovRelation { get; set; }

    }

    public class MovimientoCajaResponseDTO
    {
        public int Id { get; set; }
        public int IdMedico { get; set; }
        public int IdPaciente { get; set; }
        public decimal CotizacionDolar { get; set; }
        public string? NumeroFactura { get; set; }
        public int IdMedioPago { get; set; }
        public decimal Monto { get; set; }
        public string TipoMovimiento { get; set; } = null!;
        public DateTime FechaHora { get; set; }
        public string? FechaHoraTransf { get; set; }
        public int IdSucursal { get; set; } // Nueva propiedad
        public int IdCierreCaja { get; set; } // Nueva propiedad

        //Se agrega IdEmpleado y Campo DescripcionRetiro
        public int? IdEmpleado { get; set; }
        public string? DescripcionRetiro { get; set; }
        public int? MovRelation { get; set; }
        public string? Notas { get; set; } // Nueva propiedad para notas
    }

    /// <summary>
    /// Fila mínima que necesita el resumen de la caja. Se pide solo esto y no la entidad completa
    /// porque la suma de signos se resuelve en memoria: así no depende de cómo cada proveedor
    /// traduzca las funciones de valor absoluto y tipo, y el volumen que viaja es de tres columnas.
    /// </summary>
    public class MovimientoCajaAgregadoDTO
    {
        public int IdMedioPago { get; set; }
        public string TipoMovimiento { get; set; } = null!;
        public decimal Monto { get; set; }
        public DateTime FechaHora { get; set; }
    }

    /// <summary>
    /// Totales del panel de caja para el filtro vigente. Existe para que la pantalla no tenga que
    /// descargar todas las filas para sumar en el navegador.
    /// </summary>
    public class MovimientoCajaResumenDTO
    {
        public List<MovimientoCajaTotalPorMedioDTO> TotalesPorMedio { get; set; } = new();
        public decimal IngresosTotales { get; set; }
        public List<decimal> SerieMontos { get; set; } = new();
    }

    public class MovimientoCajaTotalPorMedioDTO
    {
        public int IdMedioPago { get; set; }
        public decimal Total { get; set; }
    }

    public class MovimientoCajaResporteDTO
    {
        public int Id { get; set; }
        public DateTime FechaHora { get; set; }
        public string? Sucursal { get; set; } // Nueva propiedad
        public string? Medico { get; set; }
        public string? Paciente { get; set; }
        public string? PacienteDNI { get; set; }
        public string TipoMovimiento { get; set; } = null!;
        public string? MedioPago { get; set; }
        public decimal Monto { get; set; }
        public string? Tratamientos { get; set; }

        public string? NumeroFactura { get; set; }

        public string? FechaHoraTransf { get; set; }

        //Se agrega IdEmpleado y Campo DescripcionRetiro
        public string? Empleado { get; set; }
        public string? DescripcionRetiro { get; set; }

        public string? Notas { get; set; }

    }

    public class ComisionesDTO
    {
        public string? Sucursal { get; set; }
        public string? Medico { get; set; }
        public string? Paciente { get; set; }
        public string? PacienteDNI { get; set; }
        public string? Tratamientos { get; set; } 
        public decimal MontoComision { get; set; }
    }

    public class MovimientosYComisionesDTO
    {
        public List<MovimientoCajaResporteDTO>? Movimientos { get; set; }
        public List<ComisionesDTO>? Comisiones { get; set; }
    }
    

}
