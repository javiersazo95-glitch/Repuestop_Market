import { describe, expect, it } from 'vitest';
import { diagnosticoDeLosItems, envioHacia } from './cartDelivery';

describe('enviar la compra al taller', () => {
  it('elige el despacho que llega a la dirección del taller', () => {
    const item = { id: 5, storeComunaId: 1, storeShippingMethods: 'Retiro en tienda, Delivery dentro de la comuna ($3.000), Envío fuera de la comuna' };
    expect(envioHacia(item, { comunaId: 1 })).toBe('Delivery dentro de la comuna ($3.000)');
    expect(envioHacia(item, { comunaId: 2 })).toBe('Envío fuera de la comuna');
    expect(envioHacia({ ...item, storeShippingMethods: 'Retiro en tienda, Delivery dentro de la comuna' }, { comunaId: 2 })).toBeNull();
    const diag = { id: 3, items: [{ productoId: 5 }] };
    expect(diagnosticoDeLosItems([{ id: 1, items: [] }, diag], [{ id: '5' }])).toBe(diag);
    expect(diagnosticoDeLosItems([diag], [{ id: 6 }])).toBeUndefined();
  });
});
