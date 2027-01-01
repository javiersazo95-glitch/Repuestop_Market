// @vitest-environment jsdom
import { act, createElement as h, Fragment } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { alAbrirCandado } from '../../utils/permisosTienda';
import GarageDePersona from '../comunidad/GarageDePersona';
import Compartido from '../garage/Compartido';
import HojaInforme from '../informes/HojaInforme';
import { useRecibir } from '../garage/Recibir';
import InformesOtros from '../informes/InformesOtros';
import VentanaCupo from '../planes/VentanaCupo';
import { useAccionesAviso } from '../ventas/acciones';
import usePublicar from '../ventas/usePublicar';
import useVerGarage from '../ventas/useVerGarage';
import { AgregarAuto, CuposAutomotora, TarjetaFlota, usePublicarDeFlota } from './flota';

const m = vi.hoisted(() => ({
  permisos: null, ir: vi.fn(), agregar: vi.fn(), estado: vi.fn(), publicar: vi.fn(), previa: null, pedir: vi.fn(), informe: null, consultar: vi.fn(), consultas: [], canjear: vi.fn(), recibir: vi.fn(), flota: [],
}));
vi.mock('../../services/api', async (real) => ({ ...(await real()), getPermisosCuentaApi: async () => m.permisos }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { userId: 1, dealerId: 3 }, role: 'BUYER', isLoggedIn: true }) }));
vi.mock('../../hooks/useAutomotora', () => ({ useAutomotora: () => ({ esAutomotora: true }), ESTADO_SOLICITUD: {} }));
vi.mock('../../hooks/useInformeDisponible', () => ({ useInformeDisponible: () => true }));
vi.mock('../../hooks/useVisitaVenta', () => ({ useAbrirVisita: () => m.consultar }));
vi.mock('../garage/InformePdf.jsx', () => ({ Impreso: () => null }));
vi.mock('../garage/FichaInvitado', () => ({ default: () => 'FICHA ABIERTA' }));
vi.mock('../../services/comunidadApi', async (real) => ({ ...(await real()), flotaDeComunidad: async () => m.flota }));
vi.mock('../../services/garageApi', async (real) => ({
  ...(await real()), agregarAlGarage: (...a) => m.agregar(...a), consultarGarage: (...a) => m.consultar(...a), listarConsultas: async () => m.consultas, canjearQrGarage: (...a) => m.canjear(...a), recibirTraspaso: (...a) => m.recibir(...a), listarGarage: async () => [],
}));
vi.mock('../../services/ventasApi', async (real) => ({
  ...(await real()), cambiarEstadoVenta: (...a) => m.estado(...a), publicarVenta: (...a) => m.publicar(...a), borradorDeVenta: async () => ({ garageVehiculoId: 5, avisosVivos: 1, avisosMax: 10 }),
}));
vi.mock('../../services/informesApi', () => ({
  verPreviaInforme: async () => m.previa, saldoInformes: async () => m.previa?.saldo, pedirInforme: (...a) => m.pedir(...a), verInforme: async () => m.informe, listarInformes: async () => [],
}));
vi.mock('react-router-dom', async (real) => ({ ...(await real()), useNavigate: () => m.ir }));

const ABRE = [{ codigo: 'AUTOMOTORA_BASICO', nombre: 'Básico', mensualidad: 19990, valor: '10' }];
const permiso = (clave, usados, maximo, resto) => ({ clave, nombre: clave, visible: true, permitido: maximo > 0, valor: String(maximo), maximo, usados, abreEn: ABRE, ...resto });
const MES = { renuevaEl: '2027-01-01' };
let raiz;
let quitar;
const candado = vi.fn();
const texto = () => document.body.textContent;
const boton = (dice) => [...document.querySelectorAll('button')].filter((b) => b.textContent.includes(dice)).pop();
const tocar = (dice) => act(async () => { boton(dice).click(); await new Promise((r) => { setTimeout(r, 20); }); });
async function ver(nodo, permisos, plan = {}) {
  m.permisos = { perfil: 'AUTOMOTORA', planCodigo: 'X', planNombre: 'Básico', sinRestricciones: false, permisos, ...plan };
  raiz = createRoot(document.body.appendChild(document.createElement('div')));
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => { raiz.render(h(QueryClientProvider, { client: cache }, h(MemoryRouter, { initialEntries: ['/garage/recibir?patente=ABCD12&codigo=ABCDE23456'] }, h(Fragment, null, nodo, h(VentanaCupo))))); });
  await act(async () => { await new Promise((r) => { setTimeout(r, 40); }); });
}
const conBoton = (usar) => h(function Prueba() { const accion = usar(); return h('button', { type: 'button', onClick: accion }, 'PROBAR'); });

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  vi.clearAllMocks();
  Object.assign(m, { consultas: [], flota: [], previa: null, informe: null });
  quitar = alAbrirCandado((e) => candado(e));
});
afterEach(async () => { quitar(); await act(async () => raiz.unmount()); document.body.innerHTML = ''; });

describe('autos y flota de la automotora', () => {
  it('arriba se ve cuánto queda de publicaciones y de flota; con los planes apagados no', async () => {
    await ver(h(CuposAutomotora), [permiso('autos.max', 6, 10), permiso('flota.max', 12, 15)]);
    expect(texto()).toContain('Te quedan 4 de 10 publicaciones');
    expect(texto()).toContain('Te quedan 3 de 15 lugares en tu flota');
    await act(async () => raiz.unmount());
    await ver(h(CuposAutomotora), [permiso('autos.max', 6, 10), permiso('flota.max', 12, 15)], { sinRestricciones: true });
    expect(texto()).not.toContain('publicaciones');
  });

  it('al elegir un auto para publicar dice cuántas quedan, y recién ahí abre el formulario', async () => {
    const abrir = vi.fn();
    await ver(conBoton(() => { const publicar = usePublicarDeFlota(abrir); return () => publicar(5); }), [permiso('autos.max', 6, 10)]);
    await tocar('PROBAR');
    expect(texto()).toContain('Usarás 1. Después te quedarán 3.');
    expect(abrir).not.toHaveBeenCalled();
    await tocar('Seguir con el aviso');
    expect(abrir).toHaveBeenCalledWith({ garageId: 5, avisado: true });
  });

  it('con las publicaciones llenas ofrece los planes', async () => {
    const abrir = vi.fn();
    await ver(conBoton(() => { const publicar = usePublicarDeFlota(abrir); return () => publicar(5); }), [permiso('autos.max', 1, 1)]);
    await tocar('PROBAR');
    expect(candado).toHaveBeenCalledWith(expect.objectContaining({ clave: 'autos.max' }));
    expect(abrir).not.toHaveBeenCalled();
  });

  it('desde otro acceso el formulario avisa al publicar; si ya le avisaron, publica', async () => {
    const formulario = (avisado) => conBoton(() => usePublicar({ garageId: 5, avisado }).guardar);
    await ver(formulario(false), [permiso('autos.max', 6, 10)]);
    await tocar('PROBAR');
    expect(m.publicar).not.toHaveBeenCalled();
    await tocar('Publicar aviso');
    expect(m.publicar).toHaveBeenCalledTimes(1);
    await act(async () => raiz.unmount());
    await ver(formulario(true), [permiso('autos.max', 6, 10)]);
    await tocar('PROBAR');
    expect(m.publicar).toHaveBeenCalledTimes(2);
  });

  it('reactivar un aviso también avisa; pausarlo no', async () => {
    await ver(conBoton(() => { const { hacer } = useAccionesAviso(); return () => hacer(9, 'ACTIVO'); }), [permiso('autos.max', 6, 10)]);
    await tocar('PROBAR');
    expect(m.estado).not.toHaveBeenCalled();
    await tocar('Reactivar');
    expect(m.estado).toHaveBeenCalledWith(9, 'ACTIVO');
    await act(async () => raiz.unmount());
    await ver(conBoton(() => { const { hacer } = useAccionesAviso(); return () => hacer(9, 'PAUSADO'); }), [permiso('autos.max', 6, 10)]);
    await tocar('PROBAR');
    expect(m.estado).toHaveBeenLastCalledWith(9, 'PAUSADO');
  });

  it('agregar a la flota muestra el contador y avisa antes de guardar', async () => {
    m.agregar.mockResolvedValue({ id: 8, marca: 'Kia' });
    await ver(h(AgregarAuto, { cupos: { vehiculos: 12, vehiculosMax: 15 }, onCerrar: vi.fn(), onPublicar: vi.fn() }), [permiso('flota.max', 12, 15)]);
    expect(texto()).toContain('Te quedan 3 de 15 lugares en tu flota');
    const campo = document.querySelector('.au-patente');
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(campo, 'ABCD12'); campo.dispatchEvent(new Event('input', { bubbles: true })); });
    await act(async () => { document.getElementById('au-agregar').requestSubmit(); });
    expect(texto()).toContain('¿Agregar este vehículo?');
    expect(m.agregar).not.toHaveBeenCalled();
    await tocar('Agregar a mi flota');
    expect(m.agregar).toHaveBeenCalledWith('ABCD12');
  });

  it('recibir un auto por traspaso también avisa del lugar que ocupa', async () => {
    m.recibir.mockResolvedValue({ patente: 'ABCD12' });
    await ver(conBoton(() => useRecibir().enviar), [permiso('flota.max', 12, 15)]);
    await tocar('PROBAR');
    expect(texto()).toContain('Después te quedarán 2');
    expect(m.recibir).not.toHaveBeenCalled();
    await tocar('Pedir el vehículo');
    expect(m.recibir).toHaveBeenCalledTimes(1);
  });

  it('con las publicaciones cerradas el botón lleva el candado', async () => {
    await ver(h(TarjetaFlota, { auto: { titulo: 'Kia Rio', garageVehiculoId: 5 }, puedePublicar: true }), [permiso('autos.max', 0, 0)]);
    expect(boton('Publicar').querySelector('.cnd').textContent).toContain('Suscríbete al plan Básico');
  });
});

describe('consultas a Garage', () => {
  const consultas = permiso('garage.consultas_mes', 4, 8, MES);

  it('desde un aviso dice cuántas quedan; el que ya vio este mes entra directo', async () => {
    const entrar = (garageDescuenta) => conBoton(() => useVerGarage({ resumen: { id: 9 }, garageDescuenta }).abrir);
    await ver(entrar(true), [consultas]);
    await tocar('PROBAR');
    expect(texto()).toContain('Después te quedarán 3');
    expect(m.ir).not.toHaveBeenCalled();
    await tocar('Ver el Garage');
    expect(m.ir).toHaveBeenCalledTimes(1);
    await act(async () => raiz.unmount());
    await ver(entrar(false), [consultas]);
    await tocar('PROBAR');
    expect(m.ir).toHaveBeenCalledTimes(2);
  });

  it('sin consultas en su plan abre el candado', async () => {
    await ver(conBoton(() => useVerGarage({ resumen: { id: 9 }, garageDescuenta: true }).abrir), [permiso('garage.consultas_mes', 0, 0)]);
    await tocar('PROBAR');
    expect(candado).toHaveBeenCalledWith(expect.objectContaining({ clave: 'garage.consultas_mes' }));
    expect(m.ir).not.toHaveBeenCalled();
  });

  it('desde el perfil de una persona avisa solo si no lo ha visto este mes', async () => {
    m.flota = [{ vehiculoId: 7, patente: 'ABCD12', marca: 'Kia', modelo: 'Rio' }];
    m.consultar.mockResolvedValue({ acceso: false });
    await ver(h(GarageDePersona, { autor: { usuarioId: 2, nombre: 'Ana' } }), [consultas]);
    expect(texto()).toContain('Te quedan 4 de 8 consultas a Garage este mes');
    await tocar('Visitar Garage');
    expect(m.consultar).not.toHaveBeenCalled();
    await tocar('Ahora no');
    m.consultas = [{ patente: 'ABCD12', vehiculoId: 7, esteMes: true }];
    await tocar('Visitar Garage');
    expect(m.consultar).toHaveBeenCalledWith('ABCD12');
  });

  it('un código QR no se abre solo: primero dice cuántas quedan', async () => {
    m.canjear.mockResolvedValue({ ficha: { patente: 'ABCD12' } });
    await ver(h(Compartido, { token: 'x' }), [consultas]);
    expect(texto()).toContain('Te quedan 4 de 8 consultas');
    expect(m.canjear).not.toHaveBeenCalled();
    await tocar('Abrir el Garage');
    expect(m.canjear).toHaveBeenCalledTimes(1);
    expect(texto()).toContain('FICHA ABIERTA');
  });
});

describe('el mismo informe no descuenta dos veces', () => {
  const saldo = { disponible: true, delPlan: 8, usadosDelPlan: 5, comprados: 0, precio: 4990, precioPack: 0 };
  const informes = [permiso('informes.mes', 5, 8, MES)];
  const previa = (extra) => ({ titulo: 'Kia Rio', patente: 'ABCD12', incluye: [], saldo, yaTengo: null, estadoCompartido: false, ...extra });

  it('el que ya tiene se abre y se dice que no descuenta', async () => {
    m.previa = previa({ yaTengo: 31, yaTengoAt: '2027-01-12T12:00:00Z', puedeNuevo: false });
    await ver(h(HojaInforme, { auto: { patente: 'ABCD12' }, onCerrar: vi.fn() }), informes);
    expect(texto()).toContain('Te quedan 3 de 8 informes este mes');
    expect(texto()).toContain('Ya tienes este informe, del 12 de enero. Verlo o descargarlo no descuenta.');
    expect(boton('Pedir uno nuevo')).toBeUndefined();
    await tocar('Ver mi informe');
    expect(m.pedir).not.toHaveBeenCalled();
  });

  it('pasada la semana puede pedir uno nuevo, a sabiendas de que usa otro', async () => {
    m.pedir.mockResolvedValue({ id: 40 });
    m.previa = previa({ yaTengo: 31, yaTengoAt: '2027-01-12T12:00:00Z', puedeNuevo: true });
    await ver(h(HojaInforme, { auto: { patente: 'ABCD12' }, onCerrar: vi.fn() }), informes);
    await tocar('Pedir uno nuevo (usa 1 de 3)');
    expect(m.pedir).toHaveBeenCalledWith({ patente: 'ABCD12' }, true);
  });

  it('descargar el PDF no gasta una consulta a Garage', async () => {
    m.informe = { id: 31, titulo: 'Kia Rio', patente: 'ABCD12', ventaId: null, estado: 'LISTO', pedidoAt: '2027-01-12T12:00:00Z', listoAt: '2027-01-12T12:00:00Z', alertas: 0, dias: 2, filas: [], estadoCompartido: true, estadoDescuenta: true };
    await ver(h(InformesOtros, { id: 31 }), [...informes, permiso('garage.consultas_mes', 4, 8, MES)]);
    await tocar('Descargar PDF');
    expect(m.consultar).not.toHaveBeenCalled();
    await tocar('Ver estado y valor');
    expect(texto()).toContain('Usarás 1');
    expect(m.ir).not.toHaveBeenCalled();
  });
});
