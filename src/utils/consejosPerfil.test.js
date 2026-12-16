import { describe, expect, it } from 'vitest';
import {
  consejoCitas, consejoCompras, consejoCotizaciones, consejoEncargos, consejoPlanTaller, consejoRepuestos, consejoResumen, consejoRetiros, consejoVentas,
  haceCuanto, pendientesComprador, pendientesTaller, pendientesTienda, plural,
} from './consejosPerfil';

const AHORA = new Date('2026-12-16T12:00:00Z').getTime();
const hace = (dias) => new Date(AHORA - dias * 86_400_000).toISOString();
const pedido = (estado, resto = {}) => ({ id: 1, estado, createdAt: hace(3), items: [{ nombre: 'Pastillas de freno' }], ...resto });

describe('palabras', () => {
  it('cuenta en singular y en plural', () => {
    expect(plural(1, 'venta', 'ventas')).toBe('1 venta');
    expect(plural(2, 'venta', 'ventas')).toBe('2 ventas');
  });
  it('dice hace cuánto sin inventar cuando no hay fecha', () => {
    expect(haceCuanto(hace(0), AHORA)).toBe('hoy');
    expect(haceCuanto(hace(1), AHORA)).toBe('ayer');
    expect(haceCuanto(hace(5), AHORA)).toBe('hace 5 días');
    expect(haceCuanto(hace(90), AHORA)).toBe('hace 3 meses');
    expect(haceCuanto(null, AHORA)).toBe('');
  });
});

describe('lo que tienes para hoy', () => {
  it('tienda: el reclamo va antes que las ventas y las ventas antes que el dinero', () => {
    const lista = pendientesTienda({
      pedidos: [pedido('PAGADO'), pedido('EN_PREPARACION'), pedido('ENTREGADO', { estadoCasoTienda: 'RECLAMO_ABIERTO' })],
      cotizaciones: 2, preguntas: 1, pocasUnidades: 1, disponible: 25000,
    }, AHORA);
    expect(lista.map((p) => p.id)).toEqual(['reclamos', 'confirmar', 'enviar', 'cotizaciones', 'preguntas', 'unidades', 'retirar']);
    expect(lista.at(-1).titulo).toBe('Puedes retirar $25.000');
  });
  it('sin nada pendiente la lista queda vacía', () => {
    expect(pendientesTienda({ pedidos: [pedido('FINALIZADO')] }, AHORA)).toEqual([]);
    expect(pendientesComprador({ pedidos: [pedido('CANCELADO')] }, AHORA)).toEqual([]);
  });
  it('comprador: separa lo que se retira de lo que viene en camino', () => {
    const lista = pendientesComprador({ pedidos: [pedido('ENVIADO', { tipoEnvio: 'store_pickup' }), pedido('ENVIADO', { tipoEnvio: 'courier_por_pagar' })] }, AHORA);
    expect(lista.map((p) => p.id)).toEqual(['retirar', 'camino']);
  });
  it('taller: primero sus citas y después sus compras', () => {
    const lista = pendientesTaller({ citasPorConfirmar: 1, citasHoy: 2, pedidos: [pedido('ENVIADO', { tipoEnvio: 'courier_por_pagar' })] }, AHORA);
    expect(lista.map((p) => p.id)).toEqual(['citas', 'hoy', 'camino']);
  });
  it('Repuestín parte por lo primero y, si no hay nada, por lo que falta completar', () => {
    const [a, b] = [{ titulo: '1 venta nueva', boton: 'Confirmar' }, { titulo: 'Otra' }];
    expect(consejoResumen([a, b], null, 'seller').texto).toContain('te queda 1 cosa más');
    expect(consejoResumen([], { label: 'Agrega tu logo' }, 'seller').texto).toContain('agrega tu logo');
    expect(consejoResumen([], null, 'buyer').boton).toBe('Buscar repuestos');
  });
});

describe('consejos de cada vista', () => {
  it('ventas: suspendida manda sobre todo lo demás', () => {
    expect(consejoVentas([pedido('PAGADO')], { soloLectura: true }, AHORA).boton).toBeUndefined();
    expect(consejoVentas([pedido('PAGADO')], {}, AHORA)).toMatchObject({ boton: 'Ver cuál', filtro: 'pending' });
    expect(consejoVentas([], {}, AHORA).destino).toBe('productos');
  });
  it('compras: sin compras lleva al catálogo', () => {
    expect(consejoCompras([], AHORA).destino).toBe('catalogo');
    expect(consejoCompras([pedido('ENTREGADO')], AHORA).filtro).toBe('delivered');
  });
  it('cotizaciones: distingue tienda y comprador', () => {
    expect(consejoCotizaciones({ total: 3, sinResponder: 2 }, true).texto).toContain('2 clientes esperan');
    expect(consejoCotizaciones({ total: 3, sinLeer: 1 }, false).texto).toContain('1 mensaje nuevo');
  });
  it('repuestos: agotado es más urgente que pocas unidades', () => {
    expect(consejoRepuestos({ total: 9, agotados: 1, pocas: 4 }).filtro).toBe('out');
    expect(consejoRepuestos({ total: 9, pocas: 4 }).filtro).toBe('low');
    expect(consejoRepuestos({}).accion).toBe('publicar');
  });
  it('encargos: una pregunta pendiente va antes que comparar ofertas', () => {
    const encargos = [{ id: 1, estado: 'ACTIVA', totalCotizaciones: 2 }, { id: 2, estado: 'ACTIVA', preguntasPendientes: 1 }];
    expect(consejoEncargos(encargos)).toMatchObject({ encargo: 2, boton: 'Responder' });
    expect(consejoEncargos([...encargos, { id: 3, estado: 'CERRADA', ofertasAceptadas: 1 }])).toMatchObject({ encargo: 3, boton: 'Ver oferta' });
    expect(consejoEncargos(encargos.slice(0, 1))).toMatchObject({ encargo: 1, boton: 'Comparar' });
  });
  it('citas del taller: confirmar va primero', () => {
    expect(consejoCitas({ porConfirmar: 2, hoy: 3 }, true).filtro).toBe('pend');
    expect(consejoCitas({ total: 3 }, true).texto).toContain('por delante');
    expect(consejoCitas({}, false).destino).toBe('talleres');
  });
  it('retiros: sin banco no se habla de montos', () => {
    expect(consejoRetiros({ cuentaLista: false, disponible: 9000 }).accion).toBe('banco');
    expect(consejoRetiros({ disponible: 9000 }).texto).toContain('$9.000');
  });
  it('plan del taller: impaga avisa sin botón propio, porque el de pagar está en la vista', () => {
    expect(consejoPlanTaller({ estadoSuscripcion: 'IMPAGA' }).boton).toBeUndefined();
    expect(consejoPlanTaller({ estadoSuscripcion: 'ACTIVA' }, true).texto).toContain('servicios');
  });
});
