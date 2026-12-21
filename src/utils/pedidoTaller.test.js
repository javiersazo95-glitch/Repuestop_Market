import { afterEach, describe, expect, it } from 'vitest';
import { iniciarPedido, leerPedido, nuevosEnCarro, piezaDeLaRuta, terminarPedido, VIGENCIA_MS } from './pedidoTaller';

afterEach(() => terminarPedido());

describe('pedido del taller en el catálogo', () => {
  it('guarda la pieza y lo que ya estaba en el carro', () => {
    const pedido = iniciarPedido({ diagnosticoId: 3, itemId: 7, taller: 'Frenos del Sur' }, [10, 11], 1000);
    expect(leerPedido(2000)).toEqual(pedido);
    expect(nuevosEnCarro(pedido, ['10', '11', '12'])).toEqual(['12']);
    // Volver a la misma pieza no rehace la foto del carro.
    expect(iniciarPedido({ diagnosticoId: 3, itemId: 7 }, [10, 11, 12], 3000).enCarro).toEqual(['10', '11']);
    expect(iniciarPedido({ diagnosticoId: 3, itemId: 8 }, [10, 11, 12], 3000).enCarro).toEqual(['10', '11', '12']);
  });
  it('vence y se puede terminar', () => {
    iniciarPedido({ diagnosticoId: 3, itemId: 7 }, [], 0);
    expect(leerPedido(VIGENCIA_MS + 1)).toBeNull();
    iniciarPedido({ diagnosticoId: 3, itemId: 7 }, [], 0);
    terminarPedido();
    expect(leerPedido(1)).toBeNull();
    expect(nuevosEnCarro(null, ['1'])).toEqual([]);
  });
  it('lee la pieza de la dirección', () => {
    expect(piezaDeLaRuta(new URLSearchParams('diagnostico=3&pieza=7'))).toEqual({ diagnosticoId: 3, itemId: 7 });
    expect(piezaDeLaRuta(new URLSearchParams('diagnostico=3'))).toBeNull();
  });
});
