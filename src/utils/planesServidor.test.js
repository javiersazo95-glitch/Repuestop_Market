import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let datos = { hay: ['multas', 'encargo-robo'], informe: true };
vi.mock('./datosInforme', async (original) => ({ ...(await original()), datosInforme: () => datos }));

// Va primero: `datosInforme` llega a él por la configuración remota.
import { armarPlanes, claveDePerfil, esPlanGratis, fijarPlanes, leerPermiso, PERMISOS_RESPALDO, PLANES_RESPALDO, planesVigentes, soloEnVenta } from './planesServidor';
import { planesDe } from '../data/planes';
import { remoteConfig } from '../remoteConfig/remoteConfig';
import { puntosDe } from './planesPerfil';

const OTROS = ['talleres', 'automotora', 'garage'];
const NOMBRE = { talleres: 'TALLER', automotora: 'AUTOMOTORA', garage: 'GARAGE' };
const S = 'SIN_LIMITE';
/** Lo aprobado el 31-dic, por plan y en orden de precio. */
const APROBADO = {
  talleres: {
    planes: [['Gratis', 0, 0], ['Básico', 14990, 20], ['Medio', 49990, 35], ['Avanzado', 99990, null]],
    'espacio.trabajo': [null, true, true, true], 'garage.clientes': [null, true, true, true], 'contacto.telefono': [null, true, true, true],
    'contacto.whatsapp': [null, null, true, true], 'diagnosticos.registrar': [null, null, true, true], 'atencion.prioritaria': [null, null, null, true],
    'sugerido.prioridad': [null, null, null, true], 'servicios.max': [30, 30, 30, 30], 'fotos.max': [12, 12, 12, 12], 'servicios.destacados': [3, 3, 3, 3],
  },
  automotora: {
    planes: [['Gratis', 0, 1], ['Básico', 49990, 10], ['Medio', 99990, 20], ['Avanzado', 249990, null]],
    'flota.max': [3, 15, 40, S], 'informes.mes': [1, 8, 20, 50], 'garage.consultas_mes': [null, 8, 15, S],
  },
  garage: {
    planes: [['Gratis', 0, 0], ['Garage', 9990, 2], ['Garage Avanzado', 19990, 3]],
    'garage.acceso': [null, true, true], 'venta.avisos': [null, 2, 3], 'viajes.mes': [null, 10, 15], 'viajes.km_mes': [null, 2500, 5000],
    'repuestin.mes': [null, 100, 300], 'valor.estimado': [null, true, true], 'avisos.multas_robo': [null, true, true],
    'informes.autos_mes': [null, 2, 3], 'informes.mes': [null, null, 1],
  },
};
const calza = ({ planes, filas }, clave) => {
  const { planes: suyos, ...valores } = APROBADO[clave];
  expect(planes.map((p) => [p.nombre, p.precio, p.tope])).toEqual(suyos);
  Object.entries(valores).forEach(([permiso, v]) => expect(filas.find((f) => f.permiso === permiso)?.valores, permiso).toEqual(v));
};

beforeEach(() => {
  datos = { hay: ['multas', 'encargo-robo'], informe: true };
  vi.spyOn(remoteConfig, 'parametro').mockImplementation((clave, respaldo) => (/\.plan\.activo$/.test(clave) ? true : respaldo));
});
afterEach(() => vi.restoreAllMocks());

describe('los planes de taller, automotora y comprador', () => {
  it.each(OTROS)('la copia de %s trae lo aprobado', (clave) => calza(planesVigentes(clave), clave));

  it.each(OTROS)('del servidor %s sale lo mismo, y un valor cambiado se lee distinto', (clave) => {
    fijarPlanes(PLANES_RESPALDO.map((p) => ({ ...p, mensualidad: String(p.mensualidad) })), PERMISOS_RESPALDO, null);
    calza(planesVigentes(clave), clave);
    const [permiso, valores] = Object.entries(APROBADO[clave])[1];
    fijarPlanes(PLANES_RESPALDO.map((p) => (p.perfil === NOMBRE[clave] && p.mensualidad ? { ...p, beneficios: { ...p.beneficios, [permiso]: 'NO' } } : p)), PERMISOS_RESPALDO, null);
    expect(planesVigentes(clave).filas.find((f) => f.permiso === permiso)?.valores).not.toEqual(valores);
    fijarPlanes(PLANES_RESPALDO, PERMISOS_RESPALDO, null);
  });

  it('el Súper y lo de redes no aparecen, aunque un servidor antiguo los mande', () => {
    const basico = PLANES_RESPALDO.find((p) => p.codigo === 'TALLER_BASICO');
    const antiguo = [...PLANES_RESPALDO, { ...basico, codigo: 'TALLER_SUPER', nombre: 'Súper', mensualidad: 99990, beneficios: { ...basico.beneficios, 'marketing.reels_mes': '2' } }];
    const { planes, filas } = armarPlanes('talleres', antiguo, PERMISOS_RESPALDO, true);
    expect(planes.map((p) => p.codigo)).toEqual(['TALLER_GRATIS', 'TALLER_BASICO', 'TALLER_MEDIO', 'TALLER_AVANZADO']);
    OTROS.forEach((clave) => expect(JSON.stringify([planesDe(clave), filas])).not.toMatch(/Súper|reel|redes|publicidad|visibilidad/i));
  });

  it('cada tarjeta nombra solo lo que mejora: nada se repite de un plan al siguiente', () => {
    OTROS.map(planesDe).forEach((perfil) => {
      const vistos = new Set();
      perfil.planes.forEach((p, i) => puntosDe(perfil, i).forEach(({ fila, valor }) => {
        const texto = fila.en(valor);
        expect(vistos.has(texto), `${p.codigo}: ${texto}`).toBe(false);
        vistos.add(texto);
      }));
    });
    const textos = (clave, i) => puntosDe(planesDe(clave), i).map(({ fila, valor }) => fila.en(valor));
    expect(textos('talleres', 1)).toEqual(['Garage del cliente', 'Espacio de trabajo', 'Teléfono en tu perfil']);
    expect(textos('talleres', 3)).toEqual(['Primero para instalar', 'Soporte prioritario']);
    expect(textos('automotora', 3)).toEqual(['Flota sin límite', '50 informes de vehículos al mes', 'Consultas a Garage sin límite']);
  });

  it('se recomienda el del medio de cada perfil', () => {
    expect(OTROS.map((c) => planesVigentes(c).planes.filter((p) => p.recomendado).map((p) => p.codigo))).toEqual([['TALLER_MEDIO'], ['AUTOMOTORA_MEDIO'], ['GARAGE_MEDIO']]);
  });

  it('con el cobro apagado se leen «Pronto», también el Gratis que el servidor aún no manda; el del comprador ya se usa', () => {
    const apagado = PLANES_RESPALDO.filter((p) => !['TALLER_GRATIS', 'AUTOMOTORA_GRATIS'].includes(p.codigo)).map((p) => ({ ...p, disponible: false }));
    remoteConfig.parametro.mockImplementation((_, respaldo) => respaldo);
    fijarPlanes(apagado, PERMISOS_RESPALDO, false);
    ['talleres', 'automotora'].forEach((clave) => {
      expect(planesVigentes(clave).planes).toHaveLength(4);
      expect(planesVigentes(clave).planes.every((p) => p.pronto)).toBe(true);
    });
    expect(planesVigentes('garage').planes.map((p) => Boolean(p.pronto))).toEqual([false, true, true]);
    fijarPlanes(PLANES_RESPALDO, PERMISOS_RESPALDO, false);
  });

  it('encendido, el que no se ofrece se quita salvo que ya lo tenga', () => {
    const perfil = armarPlanes('garage', PLANES_RESPALDO.map((p) => ({ ...p, disponible: p.codigo !== 'GARAGE_AVANZADO' })), PERMISOS_RESPALDO, true);
    expect(soloEnVenta(perfil).planes).toHaveLength(2);
    expect(soloEnVenta(perfil, 'GARAGE_AVANZADO').planes).toHaveLength(3);
  });

  it('el año del Garage se paga por once meses y el Gratis dice lo que ya puede hacer', () => {
    const garage = planesDe('garage');
    expect(garage.planes.map((p) => p.anual)).toEqual([undefined, 109890, 219890]);
    expect(garage.enTodos).toContain('Buscar por patente');
    expect(garage.enTodos.join()).not.toMatch(/Garage|Vender/);
    expect(puntosDe(garage, 0)).toEqual([]);
  });
});

describe('cómo se lee cada permiso', () => {
  it.each([
    ['citas.max_mes', 'Hasta 1 cita nueva al mes', 'Hasta 20 citas nuevas al mes', 'Citas sin límite', 20],
    ['autos.max', '1 auto a la venta a la vez', '10 autos a la venta a la vez', 'Autos a la venta sin límite', 10],
    ['flota.max', '1 vehículo en tu flota', '15 vehículos en tu flota', 'Flota sin límite', 15],
    ['garage.consultas_mes', '1 consulta a Garage al mes', '8 consultas a Garage al mes', 'Consultas a Garage sin límite', 8],
    ['vehiculos.max', '1 auto en tu Garage', '2 autos en tu Garage', 'Autos en tu Garage sin límite', 2],
    ['venta.avisos', 'Vende hasta 1 auto a la vez', 'Vende hasta 2 autos a la vez', 'Vende autos sin límite', 2],
    ['viajes.km_mes', 'Hasta 1 km guiados al mes', 'Hasta 2.500 km guiados al mes', 'Kilómetros guiados sin límite', 2500],
    ['informes.autos_mes', '1 auto nuevo revisado al mes', '2 autos nuevos revisados al mes', 'Autos nuevos revisados sin límite', 2],
  ])('%s: uno, varios y sin límite', (clave, uno, varios, sinLimite, n) => {
    expect([leerPermiso(clave, '', '1'), leerPermiso(clave, '', String(n)), leerPermiso(clave, '', S)]).toEqual([uno, varios, sinLimite]);
  });

  it('sin quien entregue los informes, la bajada del plan tampoco los nombra', () => {
    const bajada = () => planesVigentes('automotora').planes[1].lema;
    expect(bajada()).toContain('revisa informes');
    datos = { hay: [], informe: false };
    expect(bajada()).toBe('Para una automotora que parte: publica y consulta Garages.');
  });

  it('los informes se leen distinto para el comprador, y el Gratis de cada perfil se reconoce', () => {
    expect(leerPermiso('informes.mes', '', '1', 'AUTOMOTORA')).toBe('1 informe de vehículos al mes');
    expect(leerPermiso('informes.mes', '', '3', 'GARAGE')).toBe('3 informes de otros autos al mes');
    expect(leerPermiso('sugerido.prioridad', 'Primero para instalar', '2')).toBe('Primero para instalar');
    expect(['GRATIS', 'TALLER_GRATIS', 'GARAGE_BASICO', 'TALLER_BASICO'].map(esPlanGratis)).toEqual([true, true, true, false]);
    expect(['TIENDA', 'GARAGE', undefined].map(claveDePerfil)).toEqual(['tiendas', 'garage', undefined]);
  });
});
