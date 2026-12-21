import { describe, expect, it } from 'vitest';
import { contextoCompraGarage, MOTIVO_REPUESTOS } from './motivoCita';

describe('instalar lo comprado desde el Garage', () => {
  it('la cita parte con «Ya tengo los repuestos» y las piezas elegidas', () => {
    const compras = [
      { pedidoId: 61, proveedorProductoId: 9, nombre: 'Pastillas de freno', cantidad: 2, tienda: 'Repuestop 123' },
      { pedidoId: 61, proveedorProductoId: 10, nombre: 'Filtro de aceite', cantidad: 0, tienda: null },
    ];
    expect(contextoCompraGarage(compras)).toEqual({
      motivo: MOTIVO_REPUESTOS,
      parts: [
        { orderId: 61, productId: 9, name: 'Pastillas de freno', quantity: 2, store: 'Repuestop 123' },
        { orderId: 61, productId: 10, name: 'Filtro de aceite', quantity: 1, store: undefined },
      ],
    });
  });

  it('sin piezas identificables no arma contexto (la reserva queda como siempre)', () => {
    expect(contextoCompraGarage([])).toBeNull();
    expect(contextoCompraGarage([{ nombre: 'Sin pedido' }])).toBeNull();
  });
});
