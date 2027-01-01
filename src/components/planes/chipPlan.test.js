// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sumarDias } from '../../utils/calendarioCuenta';
import ChipPlan from './ChipPlan';

const cuentas = vi.hoisted(() => ({ negocio: null, garage: {}, automotora: {} }));
vi.mock('../../hooks/useCuentaConPlan', () => ({ useCuentaConPlan: () => cuentas.negocio }));
vi.mock('../../hooks/usePlanGarage', () => ({ usePlanGarage: () => cuentas.garage, usePlanAutomotora: () => cuentas.automotora }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let raiz;
let caja;
const hoy = new Date();
const en14 = sumarDias(`${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`, 14);
const pintar = async (corona) => {
  await act(async () => raiz.render(h(MemoryRouter, null, h(ChipPlan, { corona }))));
  return [caja.textContent.trim(), caja.querySelector('a')?.getAttribute('href') ?? null, Boolean(caja.querySelector('svg'))];
};
const tienda = (datos, mas) => ({ clave: 'tiendas', ruta: '/mi-plan-tienda', datos, plan: datos?.plan?.codigo, conPlan: false, ...mas });

beforeEach(() => {
  Object.assign(cuentas, { negocio: null, garage: {}, automotora: {} });
  caja = document.body.appendChild(document.createElement('div'));
  raiz = createRoot(caja);
});
afterEach(async () => { await act(async () => raiz.unmount()); caja.remove(); });

describe('el chip del plan en el perfil', () => {
  it('con plan dice los días que quedan y abre «Mi plan»; la corona, solo la Fundadora', async () => {
    cuentas.negocio = tienda({ modelo: 'SUSCRIPCION', plan: { codigo: 'MEDIO', nombre: 'Medio', mensualidadMonto: 49990 }, estadoSuscripcion: 'ACTIVA', proximoCobro: en14, proximoMonto: 49990 }, { conPlan: true });
    expect(await pintar(true)).toEqual(['Plan Medio · 14 días', '/mi-plan-tienda', true]);
    expect(await pintar(false)).toEqual(['Plan Medio · 14 días', '/mi-plan-tienda', false]);
  });

  it('sin plan pagado: Gratis, o ver los planes si es de antes', async () => {
    cuentas.negocio = tienda({ modelo: 'SUSCRIPCION', plan: { codigo: 'GRATIS', nombre: 'Gratis' } });
    expect((await pintar(true))[0]).toBe('Plan Gratis');
    cuentas.negocio = tienda({ modelo: 'LEGADO', plan: null, ofertas: [{ codigo: 'BASICO' }] });
    expect((await pintar(true))[0]).toBe('Ver planes');
  });

  it('con los planes apagados queda solo la corona, y sin corona nada', async () => {
    cuentas.negocio = tienda({ modelo: 'LEGADO', plan: null, ofertas: [] });
    expect(await pintar(true)).toEqual(['Fundador', null, true]);
    expect(await pintar(false)).toEqual(['', null, false]);
  });

  it('taller, Garage y automotora', async () => {
    cuentas.negocio = { clave: 'talleres', ruta: '/taller', plan: 'TALLER_GRATIS', conPlan: false, datos: {} };
    expect((await pintar(false)).slice(0, 2)).toEqual(['Plan Gratis', '/taller']);
    cuentas.negocio = { clave: 'talleres', ruta: '/taller', plan: null, conPlan: false };
    expect((await pintar(false))[0]).toBe('');
    cuentas.negocio = null;
    const plan = { planCodigo: 'GARAGE_MEDIO', periodicidad: 'MENSUAL', estado: 'IMPAGA', plazoHasta: en14, proximoMonto: 9990, cobros: [] };
    cuentas.garage = { activo: true, plan };
    expect((await pintar(false))[0]).toBe('Plan Garage · pago pendiente');
    cuentas.automotora = { activo: true, plan: { ...plan, planCodigo: null, periodicidad: null } };
    expect((await pintar(false))[0]).toBe('Ver planes');
  });
});
