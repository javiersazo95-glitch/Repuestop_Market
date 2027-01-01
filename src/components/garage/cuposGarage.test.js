// @vitest-environment jsdom
import { act, createElement as h, Fragment } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { alAbrirCandado } from '../../utils/permisosTienda';
import VentanaCupo from '../planes/VentanaCupo';
import Contador from '../planes/Contador';
import TambienRevisamos from '../informes/TambienRevisamos';
import { TarjetaPunto } from '../movil/garage/documentosPiezas';
import AccesosComunidad from '../comunidad/AccesosComunidad';
import NotaGarage from './NotaGarage';
import { HojaAgregar } from './Hojas';
import useAvisosCerrados from './useAvisosCerrados';
import { useAcciones } from './useAcciones';

const m = vi.hoisted(() => ({ permisos: null, agregar: vi.fn(), informe: vi.fn(), ir: vi.fn(), pausa: [], hay: ['multas'], automotora: false }));
vi.mock('../../services/api', async (real) => ({ ...(await real()), getPermisosCuentaApi: async () => m.permisos }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { userId: 1 }, role: 'BUYER', isLoggedIn: true }) }));
vi.mock('../../context/MarketplaceContext', () => ({ useMarketplace: () => ({}) }));
vi.mock('../../context/PartAssistantContext', () => ({ usePartAssistant: () => ({}) }));
vi.mock('../../config/comunidad', () => ({ COMUNIDAD_ACTIVA: true }));
vi.mock('../../hooks/useAutomotora', () => ({ useAutomotora: () => ({ esAutomotora: m.automotora }) }));
vi.mock('../../hooks/useMiPlan', () => ({ useMiPlan: () => null }));
vi.mock('../../hooks/usePlanGarage', () => ({ useAutosEnPausa: () => m.pausa }));
vi.mock('../../utils/datosInforme', () => ({ datosInforme: () => ({ hay: m.hay, informe: false }), frase: (x) => x.join(', ') }));
vi.mock('../../services/garageApi', async (real) => ({ ...(await real()), agregarAlGarage: (...a) => m.agregar(...a), obtenerMiInforme: () => m.informe(), obtenerInformeExterno: vi.fn(async () => ({})) }));
vi.mock('react-router-dom', async (real) => ({ ...(await real()), useNavigate: () => m.ir }));

const GARAGE = [{ codigo: 'GARAGE_MEDIO', nombre: 'Garage', mensualidad: 9990, valor: 'SI' }];
const permiso = (clave, resto) => ({ clave, nombre: clave, visible: true, permitido: true, valor: 'SI', maximo: null, usados: null, abreEn: GARAGE, ...resto });
const cerrado = (clave, resto) => permiso(clave, { permitido: false, valor: 'NO', ...resto });
let raiz;
let quitar;
const candado = vi.fn();
const texto = () => document.body.textContent;
const boton = (dice) => [...document.querySelectorAll('button')].find((b) => b.textContent.includes(dice));
const tocar = (dice) => act(async () => { boton(dice).click(); });
async function ver(nodo, permisos, plan = {}) {
  m.permisos = { perfil: 'GARAGE', planCodigo: 'X', planNombre: 'Garage', sinRestricciones: false, permisos, ...plan };
  const caja = document.body.appendChild(document.createElement('div'));
  raiz = createRoot(caja);
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => { raiz.render(h(QueryClientProvider, { client: cache }, h(MemoryRouter, null, h(Fragment, null, nodo, h(VentanaCupo))))); });
  await act(async () => { await new Promise((r) => { setTimeout(r, 30); }); });
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  Object.assign(m, { pausa: [], hay: ['multas'], automotora: false });
  vi.clearAllMocks();
  quitar = alAbrirCandado((e) => candado(e));
});
afterEach(async () => { quitar(); await act(async () => raiz.unmount()); document.body.innerHTML = ''; });
const pedido = () => JSON.stringify(candado.mock.calls);

describe('el Garage cerrado', () => {
  it('donde se elige un auto va el candado y al tocarlo ofrece los planes', async () => {
    await ver(h(NotaGarage), [cerrado('garage.acceso')]);
    await tocar('Elige tu auto desde tu Garage');
    expect(texto()).toContain('Suscríbete al plan Garage para tener');
    expect(pedido()).toContain('garage.acceso');
  });

  it('con el plan o con los planes apagados no aparece', async () => {
    await ver(h(NotaGarage), [cerrado('garage.acceso')], { sinRestricciones: true });
    expect(texto()).toBe('');
  });

  it('el acceso a «Mi Garage» lleva su candado al costado', async () => {
    await ver(h(AccesosComunidad), [cerrado('garage.acceso')]);
    expect(document.querySelector('.is-garage .cnd')).toBeTruthy();
  });
});

describe('agregar un auto', () => {
  const escribir = () => act(async () => {
    const campo = document.querySelector('.ga-placa-campo input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(campo, 'ABCD12');
    campo.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const enviar = () => act(async () => { document.querySelector('#ga-agregar').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });

  it('dice los lugares que quedan y pregunta antes de usar uno', async () => {
    m.agregar.mockResolvedValue({ id: 9 });
    await ver(h(HojaAgregar, { onCerrar() {} }), [permiso('vehiculos.max', { maximo: 2, usados: 1 })]);
    expect(texto()).toContain('Te queda 1 de 2 lugares en tu Garage');
    await escribir();
    await enviar();
    expect(m.agregar).not.toHaveBeenCalled();
    expect(texto()).toContain('Usarás 1. Es lo último que te queda.');
    await act(async () => { document.querySelector('.cup-hoja .op-elegir').click(); });
    expect(m.agregar).toHaveBeenCalledWith('ABCD12');
  });

  it('sin lugar ofrece los planes y no lo agrega', async () => {
    await ver(h(HojaAgregar, { onCerrar() {} }), [permiso('vehiculos.max', { maximo: 2, usados: 2 })]);
    await escribir();
    await enviar();
    expect(m.agregar).not.toHaveBeenCalled();
    expect(pedido()).toContain('vehiculos.max');
  });
});

describe('multas, revisión del auto propio y pausa', () => {
  const Papel = ({ punto = 'MULTAS_TAG' }) => h(TarjetaPunto, { punto: { id: punto, tono: 'neutral', etiqueta: 'Próximamente' }, cerrado: useAvisosCerrados()(punto), onClick() {} });

  it('las multas cerradas muestran el candado; lo demás y lo que nadie entrega, no', async () => {
    await ver(h(Fragment, null, h(Papel), h(Papel, { punto: 'SOAP' })), [cerrado('avisos.multas_robo')]);
    expect(document.querySelectorAll('.cnd')).toHaveLength(1);
    await act(async () => { document.querySelector('.af-punto').click(); });
    expect(pedido()).toContain('avisos.multas_robo');
  });

  it('sin quien entregue las multas no se promete con un plan', async () => {
    m.hay = [];
    await ver(h(Papel), [cerrado('avisos.multas_robo')]);
    expect(document.querySelector('.cnd')).toBeNull();
    expect(texto()).toContain('Próximamente');
  });

  it('dice cuántos autos nuevos quedan por revisar y que el mismo no descuenta', async () => {
    m.informe.mockResolvedValue({ secciones: [{ seccion: 'soap', estado: 'OK' }], filas: [{ seccion: 'soap', titulo: 'SOAP vigente', detalle: null, tono: 'OK', items: [], consultadoAt: null }] });
    await ver(h(TambienRevisamos, { id: 1 }), [permiso('informes.autos_mes', { maximo: 2, usados: 1, renuevaEl: '2027-01-01' })]);
    expect(texto()).toContain('Te queda 1 de 2 autos nuevos por revisar este mes');
    expect(texto()).toContain('Revisar de nuevo un auto que ya revisamos no descuenta.');
  });

  it('las consultas a Repuestín se cuentan arriba del chat', async () => {
    await ver(h(Contador, { clave: 'repuestin.mes', chico: true }), [permiso('repuestin.mes', { maximo: 100, usados: 88, renuevaEl: '2027-01-01' })]);
    expect(texto()).toContain('Te quedan 12 de 100 consultas a Repuestín este mes');
  });

  it('un auto en pausa no abre Repuestín, pero sí su historial', async () => {
    m.pausa = [7];
    const Botones = () => { const { ejecutar } = useAcciones({ id: 7 }); return ['repuestin', 'historial'].map((tipo) => h('button', { key: tipo, onClick: () => ejecutar({ tipo }) }, tipo)); };
    await ver(h(Botones), []);
    await tocar('repuestin');
    expect(m.ir).not.toHaveBeenCalled();
    expect(pedido()).toContain('vehiculos.pausa');
    await tocar('historial');
    expect(m.ir).toHaveBeenCalledTimes(1);
  });
});
