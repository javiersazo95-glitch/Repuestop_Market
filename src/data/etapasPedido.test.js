import { describe, expect, it } from 'vitest';
import { estadoPedido, etapasPedido } from './etapasPedido';

const pedido = (estado, resto = {}) => ({ id: 1, estado, items: [{ id: 1 }], ...resto });

describe('etapasPedido', () => {
  it('dice el estado en palabras', () => {
    expect(estadoPedido('ENVIADO', false).texto).toBe('En camino');
    expect(estadoPedido('ENVIADO', true).texto).toBe('Listo para retirar');
    expect(estadoPedido('CANCELADO').tono).toBe('gris');
  });
  it('para el comprador, lo pagado ya está en preparación; para la tienda, por confirmar', () => {
    expect(etapasPedido(pedido('PAGADO'), 'buyer').actual).toBe(1);
    expect(etapasPedido(pedido('PAGADO'), 'seller')).toMatchObject({ actual: 0, listo: false });
  });
  it('cancelado y en mediación no tienen línea de avance', () => {
    expect(etapasPedido(pedido('CANCELADO'), 'buyer').pasos).toBeNull();
    expect(etapasPedido(pedido('EN_MEDIACION'), 'seller').pasos).toBeNull();
  });
  it('el retiro en tienda cambia el nombre del paso', () => {
    expect(etapasPedido(pedido('ENVIADO', { tipoEnvio: 'store_pickup' }), 'buyer').pasos[2]).toBe('Por retirar');
  });
  it('con un reclamo abierto no invita a finalizar', () => {
    expect(etapasPedido(pedido('ENTREGADO', { estadoCaso: 'RECLAMO_ABIERTO' }), 'buyer').sigue).toBe('');
  });
});
