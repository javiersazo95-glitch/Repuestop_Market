import { describe, it, test, expect } from 'vitest';
import type { Antecedente, FichaGarage, GarageMantencion } from '../../services/garageApi';
import { antesDeComprar, indicadoresMecanica, indicadoresResumen, puntajeRepuestop, evaluarLegal, evaluarMecanica, juzgarPrecio, kilometrajeBajo, kmPorAnio, leerMonto, veredicto, vistaAntecedente } from './compra';

const m = (codigo: string, estado: GarageMantencion['estado'], porcentaje = 50): GarageMantencion => ({
  codigo, nombre: codigo, descripcion: null, icono: null, aviso: null, intervaloKm: 10000, intervaloMeses: null, intervaloPropio: false,
  estado, porcentaje, kmRestantes: 1000, diasRestantes: null, ultimoKm: null, ultimaFecha: '2026-01-01',
});

const base: FichaGarage = {
  patente: 'ABCD12', marca: 'KIA', modelo: 'RIO', anio: 2020, version: null, color: null, carroceria: 'SEDAN', combustible: null,
  kmActual: 60000, saludPuntaje: 85, nivel: 'FICHA_HISTORIAL', via: 'PERMISO', mantenciones: [m('ACEITE_MOTOR', 'OK', 20)], registros: [],
  compra: {
    documentos: [
      { tipo: 'PERMISO_CIRCULACION', nombre: 'Permiso de circulación', vence: '2027-03-31', estimado: false, estado: 'AL_DIA', dias: 100, detalle: '' },
      { tipo: 'SOAP', nombre: 'SOAP', vence: '2027-03-31', estimado: false, estado: 'AL_DIA', dias: 100, detalle: '' },
    ],
    lecturasKm: [],
    tasacion: { tasacionFiscal: 9e6, anioFiscal: 2026, precioVenta: 10_000_000, precioVentaMin: 9_000_000, precioVentaMax: 11_000_000, precioAutomotora: 8e6, consultadaAt: null },
    comparables: null,
  },
};

describe('veredicto de compra', () => {
  it('todo en orden y precio justo: buena señal', () => {
    const v = veredicto(base, 10_200_000);
    expect(v.estado).toBe('bien');
    expect(v.areas.map((a) => a.estado)).toEqual(['bien', 'bien', 'bien']);
  });

  it('sin precio pedido falta información, nunca lo da por bueno', () => {
    expect(veredicto(base, null).estado).toBe('sinInfo');
  });

  it('dos piezas vencidas o salud baja es riesgo mecánico', () => {
    expect(evaluarMecanica({ ...base, mantenciones: [m('A', 'VENCIDO', 110), m('B', 'TOCA', 95)] }).estado).toBe('riesgo');
    expect(evaluarMecanica({ ...base, saludPuntaje: 30 }).estado).toBe('riesgo');
    expect(evaluarMecanica({ ...base, saludPuntaje: 60 }).estado).toBe('ojo');
  });

  it('sin datos mecánicos ni documentos queda sin información', () => {
    const v = veredicto({ ...base, mantenciones: [], saludPuntaje: null, compra: null }, null);
    expect(v.areas.every((a) => a.estado === 'sinInfo')).toBe(true);
    expect(v.titulo).toBe('Aún hay poca información');
  });
});

describe('precio pedido frente al mercado', () => {
  const rango = { referencia: 10_000_000, minimo: 9_000_000, maximo: 11_000_000, fuente: 'mercado' as const };
  it('caro, algo caro, justo, buen precio y sospechosamente barato', () => {
    expect(juzgarPrecio(13_000_000, rango).estado).toBe('riesgo');
    expect(juzgarPrecio(11_500_000, rango).estado).toBe('ojo');
    expect(juzgarPrecio(10_000_000, rango).titulo).toBe('Precio justo');
    expect(juzgarPrecio(8_500_000, rango).titulo).toBe('Buen precio');
    expect(juzgarPrecio(6_000_000, rango).titulo).toBe('Sospechosamente barato');
  });
});

describe('kilometraje y lista de revisión', () => {
  it('km por año y odómetro que baja', () => {
    expect(kmPorAnio({ anio: 2020, kmActual: 60000 }, new Date(2026, 0, 1))).toBe(10000);
    expect(kilometrajeBajo([{ fecha: '2025-01-01', km: 50000, fuente: null }, { fecha: '2026-01-01', km: 40000, fuente: null }])).toBe(true);
  });

  it('lo grave va primero y siempre recomienda certificado e inspección', () => {
    const lista = antesDeComprar({ ...base, mantenciones: [m('PASTILLAS', 'VENCIDO', 110)] }, 13_000_000);
    expect(lista[0].nivel).toBe('riesgo');
    expect(lista.at(-1)?.texto).toMatch(/inspección precompra/);
    expect(lista.some((p) => /certificado de anotaciones/.test(p.texto))).toBe(true);
  });

  it('lee montos escritos de varias formas', () => {
    expect(leerMonto('$12.500.000')).toBe(12_500_000);
    expect(leerMonto('abc')).toBeNull();
  });
});

describe('multas, encargo por robo y recalls', () => {
  const ant = (tipo: Antecedente['tipo'], estado: Antecedente['estado'], extra: Partial<Antecedente> = {}): Antecedente => ({
    tipo, estado, monto: null, registros: null, consultadoAt: null, fuente: 'placapi', ...extra,
  });
  const conAntecedentes = (antecedentes: Antecedente[]): FichaGarage => ({ ...base, compra: { ...base.compra!, antecedentes } });

  it('sin consulta nunca dice que no hay multas', () => {
    expect(vistaAntecedente(undefined, 'ENCARGO_ROBO')).toBeNull();
    expect(vistaAntecedente(ant('MULTAS_TAG', 'SIN_CONSULTA'), 'MULTAS_TAG')).toBeNull();
    expect(evaluarLegal(base).resumen).toContain('aún sin información');
  });

  it('un encargo por robo o multas impagas son riesgo; las multas de tránsito y los recalls, ojo', () => {
    expect(vistaAntecedente(ant('ENCARGO_ROBO', 'CON_REGISTROS'), 'ENCARGO_ROBO')?.estado).toBe('riesgo');
    expect(vistaAntecedente(ant('MULTAS_IMPAGAS', 'CON_REGISTROS', { monto: 85000 }), 'MULTAS_IMPAGAS')?.texto).toContain('$85.000');
    expect(vistaAntecedente(ant('MULTAS_TRANSITO', 'CON_REGISTROS', { registros: 2 }), 'MULTAS_TRANSITO')?.etiqueta).toBe('2 multas');
    expect(vistaAntecedente(ant('RECALL', 'CON_REGISTROS', { registros: 1 }), 'RECALL')?.estado).toBe('ojo');
  });

  it('marca el dato de ejemplo', () => {
    expect(vistaAntecedente(ant('RECALL', 'SIN_REGISTROS', { fuente: 'ejemplo' }), 'RECALL')?.texto).toContain('dato de ejemplo');
  });

  it('el área legal sube a riesgo con un encargo vigente y baja a bien con todo limpio', () => {
    const robo = conAntecedentes([ant('ENCARGO_ROBO', 'CON_REGISTROS')]);
    expect(evaluarLegal(robo).estado).toBe('riesgo');
    expect(evaluarLegal(robo).resumen).toContain('Encargo por robo vigente');
    const limpio = conAntecedentes(['ENCARGO_ROBO', 'MULTAS_IMPAGAS', 'MULTAS_TRANSITO', 'MULTAS_TAG'].map((t) => ant(t as Antecedente['tipo'], 'SIN_REGISTROS')));
    expect(evaluarLegal(limpio).estado).toBe('bien');
    expect(evaluarLegal(limpio).resumen).toContain('Sin multas ni encargo por robo');
  });

  it('un recall pendiente deja la mecánica en ojo y entra a la lista de revisión', () => {
    const ficha = conAntecedentes([ant('RECALL', 'CON_REGISTROS', { registros: 2 })]);
    expect(evaluarMecanica(ficha).estado).toBe('ojo');
    expect(antesDeComprar(ficha, null).some((p) => p.texto.includes('convocó a revisión'))).toBe(true);
  });
});

describe('puntaje RepuesTop y señales rápidas', () => {
  it('promedia salud, legal y valor; lo que no tiene información no entra', () => {
    // Salud 85, legal bien (100), valor con precio justo (100): (85+100+100)/3 = 95.
    expect(puntajeRepuestop(base, 10_200_000)).toEqual({ valor: 95, etiqueta: 'Bueno', estado: 'bien' });
    // Sin precio pedido el valor no cuenta: (85+100)/2 = 93.
    expect(puntajeRepuestop(base, null)?.valor).toBe(93);
  });

  it('salud baja y documentos vencidos bajan el puntaje a Atención', () => {
    const vencido = { ...base, saludPuntaje: 30, compra: { ...base.compra!, documentos: [{ ...base.compra!.documentos[0], estado: 'VENCIDO' as const }] } };
    const p = puntajeRepuestop(vencido, null);
    expect(p?.etiqueta).toBe('Atención');
    expect(p!.valor).toBeLessThan(50);
  });

  it('sin ningún dato no inventa un puntaje', () => {
    expect(puntajeRepuestop({ ...base, saludPuntaje: null, mantenciones: [], compra: null }, null)).toBeNull();
  });

  it('las señales rápidas dicen documentos, mantenciones, fallas y precio', () => {
    const conFalla = { ...base, mantenciones: [m('A', 'TOCA', 95)], registros: [{ tipo: 'FALLA' } as FichaGarage['registros'][number]] };
    const ind = indicadoresResumen(conFalla, 10_200_000);
    expect(ind.map((i) => i.texto)).toEqual(['Documentos al día', 'Mantención atrasada', '1 falla registrada', 'Precio competitivo']);
    expect(indicadoresResumen(base, null)[3].texto).toBe('Referencia $10.000.000');
  });
});

describe('resumen corto de cada área (tarjetas del resumen)', () => {
  it('mecánica: lo más grave primero y como máximo dos datos', () => {
    const a = evaluarMecanica({ ...base, saludPuntaje: 45, mantenciones: [m('A', 'VENCIDO', 110), m('B', 'TOCA', 95)], registros: [{ tipo: 'FALLA' } as FichaGarage['registros'][number]] });
    expect(a.corto).toBe('2 piezas por cambiar\n1 falla registrada');
    expect(evaluarMecanica(base).corto).toBe('Salud 85/100');
  });

  it('legal: un problema va antes que los documentos; sin consultar se dice', () => {
    expect(evaluarLegal(base).corto).toBe('Permiso y SOAP al día\nMultas sin consultar');
    const robo: Antecedente = { tipo: 'ENCARGO_ROBO', estado: 'CON_REGISTROS', monto: null, registros: 1, consultadoAt: null, fuente: 'placapi', nota: null, portalUrl: null, items: [] };
    expect(evaluarLegal({ ...base, compra: { ...base.compra!, antecedentes: [robo] } }).corto).toBe('Encargo por robo\nPermiso y SOAP al día');
  });

  it('valor: referencia sin precio pedido y el juicio cuando lo hay', () => {
    expect(veredicto(base, null).areas[2].corto).toBe('Referencia $10.000.000\nIngresa cuánto te piden');
    expect(veredicto(base, 13_000_000).areas[2].corto).toBe('Precio alto\nRef. $10.000.000');
    expect(veredicto({ ...base, compra: null }, null).areas[2].corto).toBe('Sin precio de mercado');
  });
});

describe('señales de la pestaña Mecánica', () => {
  it('son piezas, fallas, revisión técnica y kilometraje (nada de documentos ni precio)', () => {
    const f = { ...base, mantenciones: [m('A', 'VENCIDO', 110), m('B', 'TOCA', 95)], registros: [{ tipo: 'FALLA' } as FichaGarage['registros'][number]], nivel: 'FICHA_HISTORIAL' as const };
    const ind = indicadoresMecanica(f, new Date('2026-12-10'));
    expect(ind.map((i) => `${i.rotulo}: ${i.valor}`)).toEqual(['Piezas: 2 por cambiar', 'Fallas: 1 registrada', 'Rev. técnica: Sin datos', 'Kilometraje: 10.000 km/año']);
    expect(ind[0].estado).toBe('riesgo');
  });

  it('sin historial compartido no afirma que no haya fallas', () => {
    expect(indicadoresMecanica({ ...base, nivel: 'FICHA' })[1]).toEqual(expect.objectContaining({ valor: 'No compartidas', estado: 'sinInfo' }));
  });
});
