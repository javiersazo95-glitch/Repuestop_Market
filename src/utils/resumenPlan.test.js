import { describe, expect, it } from 'vitest';
import { resumenGarage, resumenTaller, resumenTienda } from './resumenPlan';

const hoy = new Date(2027, 0, 1, 23, 50);
const pagado = (fecha, monto = 49990, mas) => ({ estado: 'PAGADO', monto, pagadoAt: `${fecha}T12:00:00-03:00`, ...mas });
const medio = { codigo: 'MEDIO', nombre: 'Medio', mensualidadMonto: 49990 };
const tienda = (datos) => resumenTienda({ modelo: 'SUSCRIPCION', plan: medio, estadoSuscripcion: 'ACTIVA', proximoCobro: '2027-01-15', proximoMonto: 49990, cobros: [pagado('2026-12-15')], ...datos }, { planDe: () => ({ precio: 49990 }), hoy });
const taller = (datos) => resumenTaller({ planCodigo: 'TALLER_MEDIO', planes: [{ codigo: 'TALLER_BASICO', nombre: 'Básico', mensualidad: 9990 }, { codigo: 'TALLER_MEDIO', nombre: 'Medio', mensualidad: 19990 }], plan: { mensualidadMonto: 19990 }, estadoSuscripcion: 'ACTIVA', proximoCobro: '2027-01-15', proximoMonto: 19990, cobros: [], ...datos }, { hoy });
const garage = (datos) => resumenGarage({ planCodigo: 'GARAGE_MEDIO', periodicidad: 'MENSUAL', estado: 'ACTIVA', proximoCobro: '2027-01-15', proximoMonto: 9990, planes: [{ codigo: 'GARAGE_MEDIO', mensual: 9990, anual: 109890 }], cobros: [], ...datos }, { hoy });
const cuando = ({ fecha }) => `${fecha.etiqueta} ${fecha.valor}`;

describe('resumen del plan de la tienda', () => {
  it('activo: cuándo se renueva, los días, el precio y el último pago', () => {
    const r = tienda();
    expect(r).toMatchObject({
      titulo: 'Plan Medio', marca: { texto: 'Activo' }, precio: { monto: '$49.990', cada: 'al mes' }, dias: 14, textoDias: '14 días', corto: '14 días',
      ultimo: { monto: '$49.990', fecha: '15 de diciembre de 2026' }, nota: '',
    });
    expect(cuando(r)).toBe('Se renueva el 15 de enero de 2027');
    expect(r.fecha.detalle).toBe('Se cobran $49.990');
  });

  it('el último pago es el más nuevo que sí se hizo, aunque la lista venga en otro orden', () => {
    const cobros = [pagado('2026-11-15'), { estado: 'RECHAZADO', monto: 49990, periodoDesde: '2026-12-30' }, pagado('2026-12-15', 29990), pagado('2026-12-20', 0)];
    expect(tienda({ cobros }).ultimo).toEqual({ monto: '$29.990', fecha: '15 de diciembre de 2026' });
    expect(tienda({ cobros: [] }).ultimo).toBeNull();
  });

  it('cuenta bien el cambio de mes, el último día y el mismo día', () => {
    expect(tienda({ proximoCobro: '2027-02-01' }).dias).toBe(31);
    expect(tienda({ proximoCobro: '2027-01-02' })).toMatchObject({ dias: 1, textoDias: '1 día' });
    expect(tienda({ proximoCobro: '2027-01-01' })).toMatchObject({ dias: 0, textoDias: 'Es hoy', corto: 'hoy' });
    expect(tienda({ planPendiente: { codigo: 'GRATIS', nombre: 'Gratis', desde: '2027-01-02' } })).toMatchObject({ dias: 0, textoDias: 'Último día', corto: 'último día' });
  });

  it('primer mes: la primera mensualidad, y antes la diferencia si eligió un plan mayor', () => {
    const r = tienda({ estadoSuscripcion: 'PRUEBA', primerCobro: '2027-01-21', proximoCobro: '2027-01-21' });
    expect(cuando(r)).toBe('Primera mensualidad el 21 de enero de 2027');
    expect(r).toMatchObject({ dias: 20, nota: '' });
    const conDiferencia = tienda({ estadoSuscripcion: 'PRUEBA', primerCobro: '2027-03-01', proximoCobro: '2027-02-01', proximoMonto: 30000 });
    expect(cuando(conDiferencia)).toBe('Primera mensualidad el 1 de marzo de 2027');
    expect(conDiferencia.fecha.detalle).toBe('Se cobran $49.990');
    expect(conDiferencia.nota).toBe('Antes, el 1 de febrero de 2027, se cobran $30.000 por la diferencia de plan.');
    // Terminado el primer mes manda el próximo cobro.
    expect(cuando(tienda({ estadoSuscripcion: 'PRUEBA', primerCobro: '2026-12-21', proximoCobro: '2027-01-21' }))).toBe('Se renueva el 21 de enero de 2027');
  });

  it('cancelado: hasta el día anterior al que pasa al Gratis', () => {
    const r = tienda({ proximoCobro: null, proximoMonto: null, planPendiente: { codigo: 'GRATIS', nombre: 'Gratis', desde: '2027-02-01' } });
    expect(cuando(r)).toBe('Lo usas hasta el 31 de enero de 2027');
    expect(r).toMatchObject({ marca: { texto: 'Cancelado' }, dias: 30, precio: { monto: '$49.990' } });
  });

  it('impago: el plazo, y terminado no inventa una fecha', () => {
    const r = tienda({ estadoSuscripcion: 'IMPAGA', proximoCobro: null, plazoHasta: '2027-01-08' });
    expect(cuando(r)).toBe('Paga hasta el 8 de enero de 2027');
    expect(r).toMatchObject({ marca: { texto: 'Por pagar' }, dias: 7, corto: 'pago pendiente' });
    expect(tienda({ estadoSuscripcion: 'IMPAGA', proximoCobro: null, plazoHasta: null })).toMatchObject({ dias: null, fecha: { valor: 'Terminó' } });
  });

  it('bajada pedida: pasa al otro plan ese día y el precio de hoy sigue siendo el suyo', () => {
    const r = tienda({ plan: { ...medio, mensualidadMonto: 9990 }, proximoMonto: 9990, planPendiente: { codigo: 'BASICO', nombre: 'Básico', desde: '2027-01-15' } });
    expect(cuando(r)).toBe('Pasas al plan Básico el 15 de enero de 2027');
    expect(r).toMatchObject({ precio: { monto: '$49.990' }, dias: 14, nota: '' });
    expect(r.fecha.detalle).toBe('Se cobran $9.990');
  });

  it('renovación en proceso, en pausa y baja en curso: sin días', () => {
    expect(tienda({ proximoCobro: null, proximoMonto: null })).toMatchObject({ dias: null, corto: '', fecha: { valor: 'Estamos procesando tu renovación' } });
    expect(tienda({ estadoSuscripcion: 'PAUSADA', proximoCobro: null })).toMatchObject({ dias: null, corto: 'en pausa', fecha: { valor: 'No hay' } });
    expect(tienda({ bajaEnCurso: true, proximoCobro: null })).toMatchObject({ dias: null, corto: 'baja en curso', fecha: { valor: 'No hay' } });
    const conPedidos = tienda({ bajaEnCurso: true });
    expect(conPedidos).toMatchObject({ dias: null, fecha: { valor: '15 de enero de 2027' } });
    expect(conPedidos.nota).toContain('no se hace si entregas todos tus pedidos antes');
  });

  it('Gratis no vence, y la tienda anterior a los planes sigue igual hasta su fecha', () => {
    expect(tienda({ estadoSuscripcion: null, plan: { codigo: 'GRATIS', nombre: 'Gratis' }, cobros: [] })).toMatchObject({ titulo: 'Plan Gratis', precio: null, dias: null, fecha: { valor: 'No vence' } });
    const antigua = tienda({ modelo: 'LEGADO', plan: null, estadoSuscripcion: null, finGratis: '2027-01-31', cobros: [] });
    expect(cuando(antigua)).toBe('Sigues igual hasta el 31 de enero de 2027');
    expect(antigua.dias).toBe(30);
    expect(tienda({ modelo: 'LEGADO', plan: null, estadoSuscripcion: null, finGratis: null })).toMatchObject({ dias: null, fecha: { valor: 'No vence' } });
  });
});

describe('resumen del plan del taller', () => {
  it('activo, con su premio descontado, y el mes que cubre entero', () => {
    const r = taller({ proximoMonto: 14990 });
    expect(cuando(r)).toBe('Se renueva el 15 de enero de 2027');
    expect(r).toMatchObject({ titulo: 'Plan Medio', precio: { monto: '$19.990' }, fecha: { detalle: 'Se cobran $14.990' } });
    expect(taller({ proximoMonto: 0 }).fecha.detalle).toBe('Ese día no pagas nada');
  });

  it('primer mes, cancelado, impago, pausado, en proceso y con una bajada pedida', () => {
    expect(cuando(taller({ estadoSuscripcion: 'PRUEBA', primerCobro: '2027-01-15' }))).toBe('Primera mensualidad el 15 de enero de 2027');
    expect(cuando(taller({ terminaEl: '2027-01-21', proximoCobro: null }))).toBe('Lo usas hasta el 20 de enero de 2027');
    expect(cuando(taller({ estadoSuscripcion: 'IMPAGA', proximoCobro: null, plazoHasta: '2027-01-05' }))).toBe('Paga hasta el 5 de enero de 2027');
    expect(taller({ estadoSuscripcion: 'PAUSADA', proximoCobro: null }).dias).toBeNull();
    expect(taller({ proximoCobro: null }).fecha.valor).toBe('Estamos procesando tu renovación');
    const baja = taller({ plan: { mensualidadMonto: 9990 }, proximoMonto: 9990, planPendiente: 'TALLER_BASICO', planPendienteDesde: '2027-01-15' });
    expect(cuando(baja)).toBe('Pasas al plan Básico el 15 de enero de 2027');
    expect(baja.precio.monto).toBe('$19.990');
  });

  it('una suscripción de antes de los niveles también tiene su resumen', () => {
    expect(taller({ planCodigo: null, planes: [] })).toMatchObject({ titulo: 'Plan de tu taller', precio: { monto: '$19.990' } });
  });
});

describe('resumen del plan del Garage y de la automotora', () => {
  it('al mes y al año', () => {
    expect(garage({ cobros: [pagado('2026-12-15', 9990)] })).toMatchObject({ precio: { monto: '$9.990', cada: 'al mes' }, dias: 14, ultimo: { monto: '$9.990' } });
    const anual = garage({ periodicidad: 'ANUAL', proximoMonto: 109890, proximoCobro: '2027-12-15' });
    expect(anual).toMatchObject({ precio: { monto: '$109.890', cada: 'al año' }, dias: 348 });
  });

  it('cancelado, impago, en proceso, con cambio pedido y Gratis', () => {
    const cancelado = garage({ terminaEl: '2027-01-21', proximoCobro: null, proximoMonto: null });
    expect(cuando(cancelado)).toBe('Lo usas hasta el 20 de enero de 2027');
    expect(cancelado.precio).toEqual({ monto: '$9.990', cada: 'al mes' });
    expect(cuando(garage({ estado: 'IMPAGA', plazoHasta: '2027-01-05' }))).toBe('Paga hasta el 5 de enero de 2027');
    expect(garage({ proximoCobro: null }).dias).toBeNull();
    const cambio = garage({ proximoMonto: 4990, pendiente: { planCodigo: 'GARAGE_BASICO', periodicidad: 'MENSUAL', desde: '2027-01-15' } });
    expect(cuando(cambio)).toBe('Pasas al plan Gratis el 15 de enero de 2027');
    expect(cambio.precio.monto).toBe('$9.990');
    expect(garage({ periodicidad: null, planCodigo: 'GARAGE_BASICO', estado: null, proximoCobro: null, proximoMonto: null })).toMatchObject({ titulo: 'Plan Gratis', precio: null, fecha: { valor: 'No vence' } });
  });

  it('cancelado después de pedir un cambio: su precio, no el del plan que venía', () => {
    // El servidor deja el monto del cambio que ya no va a ocurrir.
    expect(garage({ terminaEl: '2027-01-21', proximoCobro: null, proximoMonto: 4990 }).precio).toEqual({ monto: '$9.990', cada: 'al mes' });
    expect(garage({ terminaEl: '2027-01-21', proximoCobro: null, proximoMonto: 109890 }).precio).toEqual({ monto: '$9.990', cada: 'al mes' });
    expect(garage({ terminaEl: '2027-01-21', proximoCobro: null, proximoMonto: 4990, precioPropio: 7990 }).precio).toEqual({ monto: '$7.990', cada: 'al mes' });
  });

  it('sin la lista de planes no dice un precio, ni que no paga', () => {
    const pendiente = { planCodigo: 'GARAGE_BASICO', periodicidad: 'MENSUAL', desde: '2027-01-15' };
    expect(garage({ planes: [], pendiente }).precio).toBeUndefined();
    expect(garage({ planes: [], terminaEl: '2027-01-21', proximoCobro: null }).precio).toBeUndefined();
  });

  it('mismo plan, otro periodo: dice que cambia el pago', () => {
    const aAnual = garage({ proximoMonto: 109890, pendiente: { planCodigo: 'GARAGE_MEDIO', periodicidad: 'ANUAL', desde: '2027-01-15' } });
    expect(cuando(aAnual)).toBe('Pasas a pago anual el 15 de enero de 2027');
    expect(aAnual.fecha.detalle).toBe('Se cobran $109.890 por un año');
    const aMensual = garage({ periodicidad: 'ANUAL', pendiente: { planCodigo: 'GARAGE_MEDIO', periodicidad: 'MENSUAL', desde: '2027-01-15' } });
    expect(cuando(aMensual)).toBe('Pasas a pago mensual el 15 de enero de 2027');
    expect(aMensual).toMatchObject({ precio: { monto: '$109.890', cada: 'al año' }, fecha: { detalle: 'Se cobran $9.990 por un mes' } });
  });

  it('automotora en sus días gratis y después con cobros a mitad de precio', () => {
    const datos = { planCodigo: 'AUTOMOTORA_MEDIO', proximoMonto: 24995, automotora: { pruebaHasta: '2027-01-14', mitadMeses: 2, montoNormal: 49990 } };
    const gratis = garage(datos);
    expect(cuando(gratis)).toBe('Primera mensualidad el 15 de enero de 2027');
    expect(gratis).toMatchObject({ precio: { monto: '$49.990' }, fecha: { detalle: 'Se cobran $24.995' }, nota: 'Te quedan 2 cobros a mitad de precio. Después pagas $49.990 al mes.' });
    expect(cuando(garage({ ...datos, cobros: [pagado('2026-12-15', 24995)] }))).toBe('Se renueva el 15 de enero de 2027');
  });
});
