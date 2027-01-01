// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../utils/planesServidor';
import MiPlanCambio from '../MiPlanCambio';
import PlanTallerActivo from '../workshop/PlanTallerActivo';
import { CancelarPlanGarage, PlanGarageActivo } from './PlanGarageActivo';

const api = vi.hoisted(() => ({ tienda: vi.fn(), taller: vi.fn() }));
vi.mock('../../services/api', async (original) => ({ ...(await original()), cambiarPlanTiendaApi: api.tienda }));
vi.mock('../../services/workshopApi', async (original) => ({ ...(await original()), cambiarPlanTallerApi: api.taller }));
vi.mock('../../hooks/usePerfilPlanes', async () => { const { planesDe } = await import('../../data/planes'); return { usePerfilPlanes: planesDe }; });
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 1 }, role: 'WORKSHOP', isLoggedIn: true }) }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let raiz;
let caja;
const pintar = (nodo) => act(async () => { raiz.render(h(QueryClientProvider, { client: new QueryClient({ defaultOptions: { queries: { enabled: false } } }) }, h(MemoryRouter, null, nodo))); });
const texto = () => document.body.textContent;
/** El último botón visible con ese texto: la ventana queda después de la página. */
const tocar = (nombre) => act(async () => {
  const boton = [...document.querySelectorAll('button')].filter((b) => b.textContent.trim().startsWith(nombre)).at(-1);
  if (!boton) throw new Error(`No está el botón «${nombre}» en: ${texto()}`);
  boton.click();
});
const elegir = (motivo) => act(async () => { [...document.querySelectorAll('label')].find((l) => l.textContent === motivo).querySelector('input').click(); });

beforeEach(() => {
  api.tienda.mockReset().mockResolvedValue({});
  api.taller.mockReset().mockResolvedValue({});
  caja = document.body.appendChild(document.createElement('div'));
  raiz = createRoot(caja);
});
afterEach(async () => { await act(async () => raiz.unmount()); caja.remove(); });

const CANCELADO = 'Cancelaste tu plan. Lo sigues usando hasta el 20 de enero de 2027; después pasas al Gratis. No se borra nada.';

describe('cancelar y volver a activar', () => {
  it('tienda: manda el motivo al cancelar y vuelve con el plan que tenía', async () => {
    const datos = { plan: { codigo: 'MEDIO', nombre: 'Medio', mensualidadMonto: 49990 }, estadoSuscripcion: 'PRUEBA', primerCobro: '2027-01-21' };
    const cambio = vi.fn();
    const pagina = (extra) => pintar(h(MiPlanCambio, { datos: { ...datos, ...extra }, sellerId: 5, onCambio: cambio }));
    await pagina();
    await tocar('Cancelar plan');
    await elegir('No he tenido ventas.');
    await tocar('Continuar');
    expect(texto()).toContain('Lo sigues usando hasta el 20 de enero de 2027; después pasas al Gratis.');
    await tocar('Cancelar plan');
    expect(api.tienda).toHaveBeenCalledWith(5, 'GRATIS', { motivo: 'No he tenido ventas.' });
    expect(cambio).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[role="dialog"]')).toBeNull();

    await pagina({ planPendiente: { codigo: 'GRATIS', nombre: 'Gratis', desde: '2027-01-21' } });
    expect(texto()).toContain(CANCELADO);
    await tocar('Volver a activar · $49.990 al mes');
    expect(api.tienda).toHaveBeenLastCalledWith(5, 'MEDIO', { cargoHoy: undefined, mensualidad: 49990 });
  });

  it('taller: el último día es el anterior a `terminaEl`, y reactivar pide el mismo plan sin cargo', async () => {
    const datos = { planCodigo: 'TALLER_BASICO', planes: [], plan: { mensualidadMonto: 9990 }, estadoSuscripcion: 'ACTIVA', aprobado: true, cobros: [], terminaEl: '2027-01-21' };
    await pintar(h(PlanTallerActivo, { datos, onCambiado: vi.fn(), onCancelar: vi.fn() }));
    expect(texto()).toContain(CANCELADO);
    expect(texto()).not.toContain('Cancelar plan');
    await tocar('Volver a activar');
    expect(api.taller).toHaveBeenCalledWith(expect.objectContaining({ planCodigo: 'TALLER_BASICO', cargoHoy: 0 }));
  });

  it('Garage y automotora: cancelan con su motivo y vuelven a activar', async () => {
    const datos = { perfil: 'GARAGE', planCodigo: 'GARAGE_MEDIO', periodicidad: 'MENSUAL', estado: 'ACTIVA', proximoCobro: '2027-01-21', proximoMonto: 9990, usos: [], cobros: [] };
    const cancelar = vi.fn().mockResolvedValue();
    const mantener = vi.fn();
    await pintar(h(CancelarPlanGarage, { datos, onCancelar: cancelar }));
    await tocar('Cancelar plan');
    await elegir('Ya no tengo auto.');
    await tocar('Continuar');
    await tocar('Cancelar plan');
    expect(cancelar).toHaveBeenCalledWith('Ya no tengo auto.');
    for (const perfil of ['GARAGE', 'AUTOMOTORA']) {
      await pintar(h(PlanGarageActivo, { datos: { ...datos, perfil, terminaEl: '2027-01-21' }, onMantener: mantener }));
      expect(texto()).toContain(CANCELADO);
      await tocar('Volver a activar');
    }
    expect(mantener).toHaveBeenCalledTimes(2);
  });

  it('taller en pausa: llega hasta el fin de lo último que pagó', async () => {
    const cobros = [{ id: 1, estado: 'PAGADO', monto: 9990, periodoDesde: '2098-12-21', periodoHasta: '2099-01-20' }, { id: 2, estado: 'RECHAZADO', monto: 9990, periodoHasta: '2099-02-20' }];
    await pintar(h(PlanTallerActivo, { datos: { planCodigo: 'TALLER_BASICO', planes: [], plan: { mensualidadMonto: 9990 }, estadoSuscripcion: 'PAUSADA', aprobado: true, cobros, proximoCobro: null }, onCambiado: vi.fn(), onCancelar: vi.fn() }));
    await tocar('Cancelar plan');
    await act(async () => { document.querySelector('[role="dialog"] input').click(); });
    await tocar('Continuar');
    expect(texto()).toContain('Lo sigues usando hasta el 20 de enero de 2099');
  });

  it('Garage que solo cambia de pago mensual a anual: lo dice así', async () => {
    const datos = { perfil: 'GARAGE', planCodigo: 'GARAGE_MEDIO', periodicidad: 'MENSUAL', estado: 'ACTIVA', proximoCobro: '2027-01-21', proximoMonto: 109890, usos: [], cobros: [], planes: [], pendiente: { planCodigo: 'GARAGE_MEDIO', periodicidad: 'ANUAL', desde: '2027-01-21' } };
    await pintar(h(PlanGarageActivo, { datos, onMantener: vi.fn() }));
    expect(texto()).toContain('Pasas a pago anual el');
    expect(texto()).toContain('Seguir con pago mensual');
    expect(texto()).not.toContain('Sin mensualidad');
  });

  it('sin fecha conocida no la inventa, y con un pago pendiente pasa hoy al Gratis', async () => {
    const abrir = async (estadoSuscripcion) => {
      await pintar(h(MiPlanCambio, { key: estadoSuscripcion, datos: { plan: { codigo: 'MEDIO', nombre: 'Medio', mensualidadMonto: 49990 }, estadoSuscripcion }, sellerId: 5, inicial: 'GRATIS' }));
      await elegir('Voy a vender por otro medio.');
      await tocar('Continuar');
      return texto();
    };
    expect(await abrir('ACTIVA')).toContain('Lo sigues usando hasta terminar lo que ya pagaste; después pasas al Gratis.');
    expect(await abrir('IMPAGA')).toContain('Pasas hoy al Gratis, sin deuda.');
  });
});
