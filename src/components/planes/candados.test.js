import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../../utils/planesServidor';
import { leerPermisos, PERMISO_DE_VISTA, permisoMirarGarage, permisoVender } from '../../utils/permisosTienda';
import PuertaGarage from '../garage/PuertaGarage';
import { useMesa } from '../taller/useMesa';
import CandadoPantalla from './CandadoPantalla';

const cuenta = vi.hoisted(() => ({ clave: 'garage', datos: null, porAprobar: false }));
vi.mock('../../hooks/usePermisosCuenta', () => ({ usePermisosCuenta: () => ({ ...leerPermisos(cuenta.datos), clave: cuenta.clave, porAprobar: cuenta.porAprobar, sabidos: true }) }));
vi.mock('../../hooks/usePerfilPlanes', async () => { const { planesDe } = await import('../../data/planes'); return { usePerfilPlanes: planesDe }; });
vi.mock('../../hooks/usePlanGarage', () => ({ usePlanAutomotora: () => ({}) }));
vi.mock('./AnimacionPermiso', () => ({ default: () => null }));

/** Lo que se lee en pantalla. `autos`: los que la persona ya tenía guardados. */
function ver(nodo, autos) {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false, enabled: false } } });
  if (autos) cache.setQueryData(['garage', 'lista'], autos);
  return renderToString(h(QueryClientProvider, { client: cache }, h(MemoryRouter, null, nodo))).replace(/<!-- -->/g, '').replace(/<[^>]+>/g, '|');
}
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
  const garage = (autos) => ver(h(PuertaGarage, null, 'MIS AUTOS'), autos);

  it('con el plan, o sin saberlo todavía, se abre', () => {
    expect(garage([])).toContain('MIS AUTOS');
    con('garage', [{ clave: 'garage.acceso', permitido: true, valor: 'SI' }]);
    expect(garage([{ id: 1 }])).toContain('MIS AUTOS');
  });

  it('sin autos muestra lo que trae el plan; con autos, además que siguen guardados y cómo quitarlos', () => {
    con('garage', cerrar('garage.acceso'));
    const vacio = garage([]);
    expect(vacio).not.toContain('MIS AUTOS');
    expect(vacio).toContain('Vende hasta 2 autos a la vez');
    expect(vacio).not.toContain(GUARDADO);
    expect(vacio).not.toContain('Quitar mis autos y borrar sus papeles');
    const conAutos = garage([{ id: 1 }, { id: 2 }]);
    expect(conAutos).toContain(GUARDADO);
    expect(conAutos).toContain('Quitar mis autos y borrar sus papeles');
    expect(conAutos).not.toContain('MIS AUTOS');
    expect(garage([{ id: 1 }])).toContain('Quitar mi auto y borrar sus papeles');
  });

  it('a una automotora en revisión no se le ofrece el plan Garage', () => {
    con('garage', [{ ...cerrar('garage.acceso')[0], abreEn: [{ codigo: 'GARAGE_MEDIO', nombre: 'Garage', mensualidad: 9990 }] }]);
    expect(garage([])).toContain('Elegir el Garage');
    cuenta.porAprobar = true;
    const enRevision = garage([]);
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
