// @vitest-environment jsdom
import { act, createElement as h, Fragment } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { alAbrirCandado } from '../../utils/permisosTienda';
import { estadoFunciones } from '../../utils/configuracionTienda';
import AtenderEncargos from '../encargos/AtenderEncargos';
import { MinimoEncargoSlot } from '../MinimoDespacho';
import MiTiendaConfiguracion from '../MiTiendaConfiguracion';
import MiTiendaPersonalizar from '../MiTiendaPersonalizar';
import MiTiendaPromociones from '../MiTiendaPromociones';
import NewCatalogProductModal from '../NewCatalogProductModal';
import ProfileCatalogPanel from '../ProfileCatalogPanel';
import ProfileMoreMenu from '../ProfileMoreMenu';
import SellerSettingsScreen from '../seller/SellerSettingsScreen';
import SellerWithdrawalsPanel from '../SellerWithdrawalsPanel';
import { EditorIdentidad } from '../tienda-datos/EditorIdentidad';
import LoQueQueda, { CONTABLES_TIENDA } from './LoQueQueda';
import VentanaCupo from './VentanaCupo';

const m = vi.hoisted(() => ({ permisos: null, actualizar: vi.fn(), redes: vi.fn(), marcas: vi.fn(), especialidades: vi.fn(), pagina: vi.fn(), asistente: null, datos: null, panel: null, retiros: null }));
vi.mock('../../services/api', async (real) => ({
  ...(await real()),
  getPermisosCuentaApi: async () => m.permisos,
  getPartCategoriesApi: async () => [], getPartBrandsApi: async () => [], getVehicleBrandsApi: async () => [],
  updateSellerInventoryProductApi: (...a) => m.actualizar(...a),
  updateStoreSocialLinksApi: (...a) => m.redes(...a),
  getPromocionesPropiasApi: async () => m.panel,
  updateStoreSpecialistBrandsApi: (...a) => m.marcas(...a),
  getPersonalizacionTiendaApi: async () => m.datos,
  guardarPersonalizacionTiendaApi: (...a) => m.pagina(...a),
  getDestacadosTiendaApi: async () => [],
  getSellerProductApi: async (_, id) => ({ id, nombrePublicado: `Pieza ${id}`, activo: true }),
}));
vi.mock('../../services/auctionApi', async (real) => ({ ...(await real()), getAuctionMetrics: async () => null, getMyAuctionOffers: async () => null, getAuctions: async () => [] }));
vi.mock('../../services/assistantApi', async (real) => ({ ...(await real()), loadAssistantVisibility: async () => m.asistente, saveStoreSpecialties: (...a) => m.especialidades(...a) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { userId: 1, sellerId: 7 }, role: 'SELLER', isLoggedIn: true }) }));
vi.mock('../../hooks/useMiPlan', () => ({ useMiPlan: () => null }));
vi.mock('../../hooks/useRetiros', () => ({ useRetiros: () => m.retiros }));
vi.mock('../../config/comunidad', () => ({ COMUNIDAD_ACTIVA: true }));

const MEDIO = [{ codigo: 'MEDIO', nombre: 'Medio', mensualidad: 29990, valor: 'SI' }];
const permiso = (clave, resto) => ({ clave, nombre: clave, visible: true, permitido: true, valor: 'SI', maximo: null, usados: null, abreEn: MEDIO, ...resto });
const cerrado = (clave) => permiso(clave, { permitido: false, valor: 'NO' });
const cuenta = (clave, usados, maximo) => permiso(clave, { valor: String(maximo), usados, maximo });
let raiz;
let quitar;
const candado = vi.fn();
const texto = () => document.body.textContent;
const boton = (dice) => [...document.querySelectorAll('button')].find((b) => b.textContent.includes(dice) || b.getAttribute('aria-label')?.includes(dice));
const tocar = (dice) => act(async () => { boton(dice).click(); });
const pedido = () => candado.mock.calls.map(([e]) => e.clave);
async function ver(nodo, permisos, plan = {}) {
  m.permisos = { perfil: 'TIENDA', planCodigo: 'GRATIS', planNombre: 'Gratis', sinRestricciones: false, permisos, ...plan };
  raiz = createRoot(document.body.appendChild(document.createElement('div')));
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => { raiz.render(h(QueryClientProvider, { client: cache }, h(MemoryRouter, null, h(Fragment, null, nodo, h(VentanaCupo))))); });
  await act(async () => { await new Promise((r) => { setTimeout(r, 30); }); });
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  Element.prototype.scrollIntoView ??= () => {};
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.clearAllMocks();
  m.actualizar.mockResolvedValue({ id: 5 });
  m.redes.mockResolvedValue({});
  quitar = alAbrirCandado((e) => candado(e));
});
afterEach(async () => { quitar(); await act(async () => raiz.unmount()); document.body.innerHTML = ''; });

describe('mis repuestos', () => {
  const PASTILLA = { id: 5, nombrePublicado: 'Pastillas', skuProveedor: 'A1', categoria: 'Frenos', marcaRepuesto: 'Bosch', condicion: 'NUEVO', precio: 1000, stock: 4, pricingMode: 'SHOW_PRICE' };
  const lista = (extra = {}) => h(ProfileCatalogPanel, {
    inventario: [PASTILLA], sellerProducts: [PASTILLA], catalogSearchInput: '', setCatalogSearchInput() {}, onCategoryChange() {}, questionCountForProduct: () => 0, inventoryPanelUrl: 'https://panel.test', catalogPageSize: 12, catalogPage: 0, ...extra,
  });
  const PERMISOS = [cuenta('productos.max', 48, 50), cerrado('promocionados.max'), cerrado('panel.acceso')];

  it('arriba dice cuántos quedan, y promocionar y el panel llevan su candado', async () => {
    await ver(lista(), PERMISOS);
    expect(texto()).toContain('Te quedan 2 de 50 lugares para repuestos');
    await tocar('Tu plan no incluye «promocionados.max»');
    await tocar('Ir al panel');
    expect(pedido()).toEqual(['promocionados.max', 'panel.acceso']);
    expect(texto()).toContain('Suscríbete al plan Medio para tener «panel.acceso».');
  });

  it('sin planes no hay candados ni contadores', async () => {
    await ver(lista(), PERMISOS, { sinRestricciones: true });
    expect(texto()).not.toContain('Te quedan');
    expect(document.querySelector('.cnd, .ctd')).toBeNull();
  });

  const editar = (stock) => h(NewCatalogProductModal, { sellerId: 7, product: { ...PASTILLA, stock }, onClose() {}, onCreated() {} });
  const escribirStock = (valor) => act(async () => {
    const campo = document.querySelector('[data-field="stock"] input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(campo, valor);
    campo.dispatchEvent(new Event('input', { bubbles: true }));
  });

  it('volver a tener stock avisa cuántos quedan antes de guardar', async () => {
    await ver(editar(0), PERMISOS);
    await escribirStock('3');
    await tocar('Guardar cambios');
    expect(texto()).toContain('Volver a tener stock');
    expect(texto()).toContain('Después te quedarán 1.');
    expect(m.actualizar).not.toHaveBeenCalled();
    await act(async () => { [...document.querySelectorAll('.cup-hoja button')].find((b) => b.textContent === 'Guardar').click(); });
    expect(m.actualizar).toHaveBeenCalledTimes(1);
  });

  it('con el plan lleno abre los planes y no guarda; corregir uno que ya se vende no gasta', async () => {
    const lleno = [cuenta('productos.max', 50, 50)];
    await ver(editar(0), lleno);
    await escribirStock('3');
    await tocar('Guardar cambios');
    expect(pedido()).toEqual(['productos.max']);
    expect(m.actualizar).not.toHaveBeenCalled();
    await act(async () => raiz.unmount());
    await ver(editar(4), lleno);
    await tocar('Guardar cambios');
    expect(m.actualizar).toHaveBeenCalledTimes(1);
  });

  it('«Que me pidan el precio» cerrado abre los planes y no se elige', async () => {
    await ver(editar(4), [cerrado('cotizaciones.usar')]);
    await tocar('Que me pidan el precio');
    expect(pedido()).toEqual(['cotizaciones.usar']);
    expect(boton('Que me pidan el precio').getAttribute('aria-checked')).toBe('false');
  });
});

describe('el perfil de la tienda en el Gratis', () => {
  it('el nombre y el logo se ven con candado y no se editan', async () => {
    const cambiar = vi.fn();
    const abrir = vi.fn();
    const editor = (cerrar) => h(EditorIdentidad, { valores: { nombre: 'Repuestos Sur', rut: '1-9' }, logo: '', onDatos() {}, onCambiarLogo: cambiar, cerrado: cerrar });
    await ver(editor(abrir), [cerrado('perfil.editar')]);
    expect(document.querySelector('input')).toBeNull();
    await tocar('Repuestos Sur');
    await tocar('Subir logo');
    expect(abrir).toHaveBeenCalledTimes(2);
    expect(cambiar).not.toHaveBeenCalled();
    await act(async () => raiz.unmount());
    await ver(editor(undefined), [permiso('perfil.editar')]);
    expect(document.querySelector('input').value).toBe('Repuestos Sur');
  });

  it('las redes puestas se pueden quitar, no cambiar', async () => {
    const tienda = { instagramUrl: 'https://www.instagram.com/sur', facebookUrl: 'https://www.facebook.com/sur' };
    await ver(h(SellerSettingsScreen, { section: 'tienda_redes', sellerId: 7, storeInfo: tienda, user: {}, sinCabecera: true }), [cerrado('perfil.editar')]);
    await tocar('Editar mis redes');
    await tocar('Agregar TikTok');
    expect(pedido()).toEqual(['perfil.editar', 'perfil.editar']);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    await tocar('Quitar Instagram');
    await tocar('Sí, quitar');
    const [, enviado] = m.redes.mock.calls[0];
    expect(enviado.instagramUrl).toBeFalsy();
    expect(enviado.facebookUrl).toBe('https://www.facebook.com/sur');
  });

  it('el menú «Más» marca encargos, redes, Repuestín y consultar un Garage; los dos primeros se abren igual', async () => {
    const onTab = vi.fn();
    const pestanas = new Set(['buscan', 'tienda_redes', 'tienda_asistente', 'tienda_envios']);
    await ver(h(ProfileMoreMenu, { profile: 'seller', displayName: 'Sur', availableTabs: pestanas, onTab, onTo() {}, onClose() {} }), ['encargos.ofertar', 'perfil.editar', 'repuestin.configurar', 'garage.clientes'].map(cerrado));
    const marcados = [...document.querySelectorAll('.pmm-grid button')].filter((b) => b.querySelector('.cnd')).map((b) => b.querySelector('.pmm-tile-label').textContent);
    expect(marcados).toEqual(['Atender encargos', 'Que Repuestín te recomiende', 'Redes sociales', 'Consultar un Garage']);
    await tocar('Atender encargos');
    await tocar('Que Repuestín te recomiende');
    expect(onTab.mock.calls).toEqual([['buscan']]);
    expect(pedido()).toEqual(['repuestin.configurar']);
  });
});

describe('lo guardado con un plan anterior', () => {
  const tienda = { marcasEspecialistas: [{ id: 1, nombre: 'Toyota' }, { id: 2, nombre: 'Kia' }] };
  const configuracion = (abierta) => h(MiTiendaConfiguracion, {
    abierta, visibles: [abierta], propias: {}, onAbrir() {}, user: {}, storeInfo: tienda, sellerId: 7, guiar: false,
    estados: estadoFunciones({ tienda, permitido: (clave) => clave !== 'repuestin.configurar' }),
  });

  it('las marcas se quitan una por una, sin poder agregar', async () => {
    m.marcas.mockResolvedValue({});
    await ver(configuracion('tienda_marcas'), [cerrado('repuestin.configurar')]);
    expect(texto()).toContain('Suscríbete al plan Medio');
    await tocar('Quitar Toyota');
    expect(m.marcas).not.toHaveBeenCalled();
    await tocar('Sí, quitar');
    expect(m.marcas).toHaveBeenCalledWith(7, [2]);
  });

  it('lo que le contó a Repuestín también, sin tocar lo demás', async () => {
    const tenia = { categorias: [{ id: 3, nombre: 'Frenos' }], subcategorias: [{ id: 9, nombre: 'Pastillas' }], consiguePorEncargo: true, diasEncargo: 5, tiposRepuesto: ['ORIGINAL'] };
    m.asistente = { especialidades: tenia };
    m.especialidades.mockResolvedValue({ especialidades: { ...tenia, categorias: [] } });
    await ver(configuracion('tienda_asistente'), [cerrado('repuestin.configurar')]);
    await tocar('Quitar Todo Frenos');
    await tocar('Sí, quitar');
    expect(m.especialidades).toHaveBeenCalledWith(7, { categoriaIds: [], subcategoriaIds: [9], consiguePorEncargo: true, diasEncargo: 5, tiposRepuesto: ['ORIGINAL'] });
    expect(texto()).not.toContain('Todo Frenos');
    expect(texto()).toContain('Pastillas');
  });

  it.each([['sin «Editar perfil»', cerrado('perfil.editar')], ['con el perfil abierto pero sin destacados', permiso('perfil.editar')]])('los destacados se quitan %s', async (_, perfil) => {
    m.datos = { destacados: [40, 41], maximoDestacados: 0, atributos: [], cambios: [], fotos: [], maximoFotos: 0 };
    m.panel = { promociones: [], plantillas: [], maximoVigentes: 1, maximoProductos: 10, maximoDias: 30 };
    m.pagina.mockResolvedValue({ ...m.datos, destacados: [41] });
    await ver(h(MiTiendaPersonalizar, { sellerId: 7, user: {}, tienda: {}, logo: '', seccionInicial: 'destacados', disponibles: new Set(), onIr() {}, onCambiarLogo() {} }), [perfil]);
    expect(texto()).not.toContain('Agregar repuesto');
    await act(async () => { document.querySelector('.qg li button').click(); });
    await tocar('Sí, quitar');
    expect(m.pagina).toHaveBeenCalledWith(7, { destacados: [41] });
    expect(document.querySelectorAll('.qg li')).toHaveLength(1);
  });
});

describe('vender', () => {
  it('atender encargos avisa arriba que ofertar es de otro plan', async () => {
    await ver(h(AtenderEncargos), [cerrado('encargos.ofertar')]);
    await tocar('Tu plan no incluye «encargos.ofertar»');
    expect(pedido()).toEqual(['encargos.ofertar']);
  });

  it('el mínimo para encargo no se enciende; encendido se puede apagar', async () => {
    const setEnabled = vi.fn();
    const ranura = (activo) => h(MinimoEncargoSlot, { field: { activo, texto: '', setTexto() {}, setEnabled } });
    await ver(ranura(false), [cerrado('cotizaciones.usar')]);
    expect(document.querySelector('.cnd')).not.toBeNull();
    await act(async () => { document.querySelector('input[type="checkbox"]').click(); });
    expect(pedido()).toEqual(['cotizaciones.usar']);
    expect(setEnabled).not.toHaveBeenCalled();
    await act(async () => raiz.unmount());
    await ver(ranura(true), [cerrado('cotizaciones.usar')]);
    await act(async () => { document.querySelector('input[type="checkbox"]').click(); });
    expect(setEnabled).toHaveBeenCalledWith(false);
  });

  it('retirar dice cada cuánto y desde cuándo', async () => {
    const pending = { pedidos: [], retenidos: [], cargos: [], totalARetirar: 0, totalRetenido: 0, totalCargos: 0, proximoRetiroDesde: '2027-01-14' };
    m.retiros = { pending, heldByRelease: [], history: [], cuentaLeida: true, reload() {} };
    await ver(h(SellerWithdrawalsPanel, { sellerId: 7 }), [permiso('retiros.dias_minimos', { valor: '30' })]);
    expect(texto()).toContain('Tu plan permite un retiro cada 30 días. El próximo, desde el 14 de enero.');
    await tocar('Retirar más seguido');
    expect(pedido()).toEqual(['retiros.dias_minimos']);
  });

  it('crear o volver a publicar una promoción pasa por el cupo', async () => {
    const terminada = { id: 3, plantilla: 'cyber', vigente: false, hasta: '2026-12-01', productos: [] };
    m.panel = { promociones: [terminada], plantillas: [{ codigo: 'cyber', nombre: 'Cyber', etiqueta: 'Cyber' }], maximoVigentes: 1, maximoProductos: 10, maximoDias: 30 };
    const promos = () => h(MiTiendaPromociones, { sellerId: 7, onPanel() {}, onBorrador() {}, onPublicada() {} });
    await ver(promos(), [cuenta('promociones.max', 0, 1)]);
    expect(texto()).toContain('Te queda 1 de 1 promoción');
    await tocar('Volver a publicar');
    expect(texto()).toContain('Es lo último que te queda.');
    await tocar('Seguir');
    expect(texto()).toContain('Elegiste 0 de 10 repuestos');
    await act(async () => raiz.unmount());
    document.body.innerHTML = '';
    await ver(promos(), [cuenta('promociones.max', 1, 1)]);
    await tocar('Volver a publicar');
    expect(pedido()).toEqual(['promociones.max']);
    expect(texto()).not.toContain('Elegiste');
  });

  it('«Mi plan» dice lo que queda de cada cosa y con candado lo que no trae', async () => {
    await ver(h(LoQueQueda, { claves: CONTABLES_TIENDA }), [cuenta('productos.max', 10, 50), cerrado('promocionados.max'), cerrado('promociones.max')]);
    expect(texto()).toContain('Te quedan 40 de 50 lugares para repuestos');
    expect(document.querySelectorAll('.es-cerrado')).toHaveLength(2);
    await act(async () => raiz.unmount());
    document.body.innerHTML = '';
    await ver(h(LoQueQueda, { claves: CONTABLES_TIENDA }), [cuenta('productos.max', 10, 50)], { sinRestricciones: true });
    expect(texto()).toBe('');
  });
});
