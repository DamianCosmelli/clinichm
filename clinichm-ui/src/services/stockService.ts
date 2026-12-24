import { ENDPOINTS } from '../api/endpoints';
import { Stock } from '../models/Stock';
import { request } from '../api/apiService';

export const ListaStock = async (): Promise<Stock[]> => {
  const data = await request<Stock[]>(ENDPOINTS.STOCK);
  return data.map((item) => ({
    id: item.id,
    productoId: item.productoId,
    lote: item.lote,
    vencimiento: item.vencimiento,
    cantidadIngreso: item.cantidadIngreso,
    cantidadExistente: item.cantidadExistente,
    fechaIngreso: item.fechaIngreso,
    deposito: item.deposito,
    tipoOperacion: item.tipoOperacion,
  }));
};

export const obtenerStockPorId = (stockId: number): Promise<Stock> =>
  request<Stock>(`${ENDPOINTS.STOCK}/${stockId}`);

export const crearStock = (stock: Partial<Stock>): Promise<void> =>
  request<void>(ENDPOINTS.STOCK, {
    method: 'POST',
    body: stock,
    parse: 'none',
  });

export const actualizarStock = (stockId: number, stock: Partial<Stock>): Promise<void> =>
  request<void>(`${ENDPOINTS.STOCK}/${stockId}`, {
    method: 'PUT',
    body: stock,
    parse: 'none',
  });

export const transferirStock = async (
  stockOrigen: Stock,
  cantidadTransferir: number,
  depositoDestino: string,
  fechaEgreso: string
): Promise<Stock[]> => {
  // 1. Buscar si existe un stock en el destino con mismo producto y lote
  const todosStocks = await ListaStock();
  const stockDestino = todosStocks.find(
    (s) =>
      s.productoId === stockOrigen.productoId &&
      s.lote === stockOrigen.lote &&
      s.deposito === depositoDestino
  );

  // 2. Actualizar stock origen (restar cantidad)
  const nuevoStockOrigen = {
    ...stockOrigen,
    cantidadExistente: stockOrigen.cantidadExistente - cantidadTransferir,
  };
  await actualizarStock(stockOrigen.id, nuevoStockOrigen);

  // 3. Actualizar o crear stock destino
  if (stockDestino) {
    // Sumar cantidad al existente, mantener tipoOperacion original del destino
    const nuevoStockDestino = {
      ...stockDestino,
      cantidadExistente: stockDestino.cantidadExistente + cantidadTransferir,
      cantidadIngreso: stockDestino.cantidadIngreso + cantidadTransferir, // sumar también en cantidadIngreso
    };
    await actualizarStock(stockDestino.id, nuevoStockDestino);
  } else {
    // Crear nuevo stock en el destino con tipoOperacion "Transferencia"
    const nuevoStock = {
      ...stockOrigen,
      id: undefined,
      deposito: depositoDestino,
      cantidadIngreso: cantidadTransferir,
      cantidadExistente: cantidadTransferir,
      fechaIngreso: fechaEgreso,
      tipoOperacion: "Transferencia",
    };
    await crearStock(nuevoStock);
  }

  // 4. Retornar la nueva lista de stocks para refrescar la UI
  return await ListaStock();
};

export const generarReporteStock = (): Promise<Blob> =>
  request<Blob>(`${ENDPOINTS.STOCK}/reporte`, {
    parse: 'blob',
    headers: { Accept: '*/*' },
  });
