import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../../utils/planesServidor';
import { leerPermisos, PERMISO_DE_VISTA, permisoMirarGarage, permisoVender } from '../../utils/permisosTienda';
import { funcionSinPlan } from '../garage/funciones';
import PuertaGarage from '../garage/PuertaGarage';
import { MarcoAuto } from '../garage/comun';
import { PantallaAuto } from '../movil/garage/piezasLlave';
import { useMesa } from '../taller/useMesa';
import CandadoPantalla from './CandadoPantalla';

const cuenta = vi.hoisted(() => ({ clave: 'garage', datos: null, porAprobar: false }));
vi.mock('../../hooks/usePermisosCuenta', () => ({ usePermisosCuenta: () => ({ ...leerPermisos(cuenta.datos), clave: cuenta.clave, porAprobar: cuenta.porAprobar, sabidos: true }) }));
vi.mock('../../hooks/usePerfilPlanes', async () => { const { planesDe } = await import('../../data/planes'); return { usePerfilPlanes: planesDe }; });
vi.mock('../../hooks/usePlanGarage', () => ({ usePlanAutomotora: () => ({}) }));
// El marco de cada vista pide su cuenta y su mercado: aquí solo importa lo que lleva dentro.
vi.mock('../vista/VistaPerfil', () => ({ default: ({ children }) => children, usePerfil: () => 'buyer' }));
vi.mock('../movil/ui/PantallaApp', () => ({ default: ({ children }) => children }));
vi.mock('./AnimacionPermiso', () => ({ default: () => null }));

/** Lo que se lee en pantalla. `autos`: los que la persona ya tenía guardados. `viajes`: lo que guardó en sus viajes. */
function html(nodo, autos, viajes) {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false, enabled: false } } });
  if (autos) cache.setQueryData(['garage', 'lista'], autos);
  if (viajes) cache.setQueryData(['garage', 'guardado', ...autos.map((a) => a.id)], viajes);
  return renderToString(h(QueryClientProvider, { client: cache }, h(MemoryRouter, null, nodo))).replace(/<!-- -->/g, '');
}
const ver = (...datos) => html(...datos).replace(/<[^>]+>/g, '|');
const con = (clave, permisos, plan = {}) => { cuenta.clave = clave; cuenta.datos = { sinRestricciones: false, planNombre: 'Gratis', permisos, ...plan }; };
const cerrar = (clave) => [{ clave, nombre: clave, permitido: false, valor: null, abreEn: [] }];

beforeEach(() => { cuenta.clave = 'garage'; cuenta.datos = null; cuenta.porAprobar = false; });

describe('candados de taller, automotora y comprador', () => {
  it('cierra la vista solo cuando el servidor dice que el plan no la trae', () => {
    const espacio = () => ver(h(CandadoPantalla, { clave: 'espacio.trabajo' }, 'MESA'));
    expect(espacio()).toContain('MESA');
    con('talleres', cerrar('espacio.trabajo'));
    expect(espacio()).not.toContain('MESA');
    con('talleres', cerrar('espacio.trabajo'), { sinRestricciones: true });
    expect(espacio()).toContain('MESA');
    con('talleres', [{ clave: 'espacio.trabajo', permitido: true, valor: 'SI' }]);
    expect(espacio()).toContain('MESA');
  });

  it('cada perfil pide su permiso', () => {
    expect([PERMISO_DE_VISTA.espacio_trabajo, PERMISO_DE_VISTA.garage]).toEqual(['espacio.trabajo', 'garage.acceso']);
    expect(['automotora', 'talleres', 'tiendas'].map(permisoMirarGarage)).toEqual(['garage.consultas_mes', 'garage.clientes', 'garage.clientes']);
    expect(['automotora', 'garage'].map(permisoVender)).toEqual(['autos.max', 'venta.avisos']);
  });
});

describe('el Garage cerrado', () => {
  const GUARDADO = 'Tus autos y su historial siguen guardados. Al contratar el plan Garage los vuelves a ver.';
  const garage = (autos, viajes) => ver(h(PuertaGarage, null, 'MIS AUTOS'), autos, viajes);
  const YARIS = { id: 1, marca: 'TOYOTA', modelo: 'YARIS', patente: 'ABCD12' };

  it('con el plan, o sin saberlo todavía, se abre', () => {
    expect(garage([])).toContain('MIS AUTOS');
    con('garage', [{ clave: 'garage.acceso', permitido: true, valor: 'SI' }]);
    expect(garage([YARIS])).toContain('MIS AUTOS');
  });

  it('sin autos muestra lo que trae el plan; con autos, además que siguen guardados y cómo quitarlos', () => {
    con('garage', cerrar('garage.acceso'));
    const vacio = garage([]);
    expect(vacio).not.toContain('MIS AUTOS');
    expect(vacio).toContain('Vende hasta 2 autos a la vez');
    expect(vacio).not.toContain(GUARDADO);
    expect(vacio).not.toContain('Quitar mis autos y borrar sus papeles');
    const conAutos = garage([YARIS, { ...YARIS, id: 2 }]);
    expect(conAutos).toContain(GUARDADO);
    expect(conAutos).toContain('Quitar mis autos y borrar sus papeles');
    expect(conAutos).not.toContain('MIS AUTOS');
    expect(garage([YARIS])).toContain('Quitar mi auto y borrar sus papeles');
  });

  it('desde lo guardado decide quién ve su auto, lo entrega o recibe otro', () => {
    con('garage', cerrar('garage.acceso'));
    const pagina = html(h(PuertaGarage, null, 'MIS AUTOS'), [YARIS]);
    expect(pagina).toContain('Toyota Yaris · AB·CD·12');
    ['/garage/1/llave', '/garage/1/vender?ver=entregar', '/garage/recibir', '/perfil/garage?ver=solicitudes'].forEach((ruta) => expect(pagina).toContain(`href="${ruta}"`));
  });

  it('ofrece borrar sus viajes solo si guardó alguno, y terminar el que está en curso', () => {
    con('garage', cerrar('garage.acceso'));
    const BORRAR = 'Borrar mis viajes y lugares guardados';
    expect(garage([YARIS], { viajes: [], lugares: [], cargas: [] })).not.toContain(BORRAR);
    expect(garage([YARIS], { viajes: [], lugares: [], cargas: [5] })).toContain(BORRAR);
    const guardado = garage([], { viajes: [{ id: 7, estado: 'FINALIZADO', destino: 'Viña' }], lugares: [], cargas: [] });
    expect(guardado).toContain(BORRAR);
    expect(guardado).not.toContain('Terminar mi viaje');
    const andando = garage([], { viajes: [{ id: 7, estado: 'EN_CURSO', destino: 'Viña del Mar, Valparaíso' }], lugares: [], cargas: [] });
    expect(andando).toContain('rumbo a Viña del Mar.');
    expect(andando).toContain('Terminar mi viaje');
  });

  it('lo que no pide plan se abre: la llave, entregar el auto y las solicitudes', () => {
    con('garage', cerrar('garage.acceso'));
    expect([['llave'], ['vender', 'entregar']].map((f) => funcionSinPlan(...f))).toEqual([true, true]);
    expect([['llave', 'qr'], ['llave', 'acceso'], ['vender'], ['documentos'], ['historial'], [undefined]].map((f) => funcionSinPlan(...f))).toEqual([false, false, false, false, false, false]);
    expect(ver(h(PuertaGarage, { sinPlan: 'SOLICITUDES' }, 'MIS AUTOS'))).toBe('SOLICITUDES');
    con('garage', [{ clave: 'garage.acceso', permitido: true, valor: 'SI' }]);
    expect(ver(h(PuertaGarage, { sinPlan: 'SOLICITUDES' }, 'MIS AUTOS'))).toBe('MIS AUTOS');
  });

  it('la llave y la entrega toman el auto de la lista, sin su ficha', () => {
    const nombre = ({ vehiculo }) => `EL AUTO ${vehiculo.patente}`;
    [MarcoAuto, PantallaAuto].forEach((Marco) => {
      expect(ver(h(Marco, { id: 1, deLista: true }, nombre), [YARIS])).toContain('EL AUTO ABCD12');
      expect(ver(h(Marco, { id: 2, deLista: true }, nombre), [YARIS])).toContain('No encontramos este auto en tu Garage.');
      expect(ver(h(Marco, { id: 1 }, nombre), [YARIS])).not.toContain('EL AUTO');
    });
  });

  it('a una automotora en revisión no se le ofrece el plan Garage', () => {
    con('garage', [{ ...cerrar('garage.acceso')[0], abreEn: [{ codigo: 'GARAGE_MEDIO', nombre: 'Garage', mensualidad: 9990 }] }]);
    expect(garage([])).toContain('Elegir el Garage');
    cuenta.porAprobar = true;
    const enRevision = garage([YARIS]);
    expect(enRevision).toContain('Tu auto y su historial siguen guardados.|');
    expect(enRevision).toContain('Podrás agregar autos a tu flota cuando aprobemos tu cuenta.');
    expect(enRevision).toContain('Ver mi solicitud');
    expect(enRevision).not.toContain('Elegir el Garage');
    expect(enRevision).not.toContain('Tu plan Gratis no lo incluye');
  });
});

describe('la mesa de trabajo', () => {
  const Ruta = ({ cita }) => useMesa().ruta(cita);
  const ruta = (cita) => ver(h(Ruta, { cita }));

  it('se cierra completa si el trabajo no empezó por fases, y la cita se termina en «Citas del taller»', () => {
    expect(ruta({ id: '7' })).toBe('/taller/citas/7');
    con('talleres', cerrar('espacio.trabajo'));
    expect(ruta({ id: '7' })).toMatch(/citas_taller.*cita=7$/);
    expect(ruta({ id: '7', progress: { fases: [] } })).toBe('/taller/citas/7');
  });
});
