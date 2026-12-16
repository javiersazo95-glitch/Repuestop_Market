import { describe, it, expect } from 'vitest';
import type { GarageMantencion, GarageVehiculo } from '../../services/garageApi';
import { avisosDelGarage, CONSEJOS, consejoDeCodigo, listarConsejos, recomendacionesDelGarage, soloProxima } from './consejos';

const m = (codigo: string, estado: GarageMantencion['estado'], porcentaje = 50): GarageMantencion => ({
  codigo, nombre: codigo === 'PASTILLAS' ? 'Pastillas de freno' : 'Aceite de motor', descripcion: null, icono: null, aviso: null,
  intervaloKm: 10000, intervaloMeses: null, intervaloPropio: false, estado, porcentaje,
  kmRestantes: estado === 'VENCIDO' ? -300 : 900, diasRestantes: null, ultimoKm: null, ultimaFecha: null,
});
const auto = (id: number, modelo: string, proxima: GarageMantencion | null = null) =>
  ({ id, marca: 'Kia', modelo, alias: null, patente: `AAAA0${id}`, proxima }) as GarageVehiculo;

const base = { filtro: 'paraTi' as const, categoria: 'todo' as const, busqueda: '', guardados: [], soloMisVehiculos: false };

describe('avisos del consejo según el estado de los autos', () => {
  it('lo urgente va antes que lo que se acerca, de cualquier auto', () => {
    const avisos = avisosDelGarage(
      soloProxima([auto(1, 'Rio', m('ACEITE_MOTOR', 'PRONTO', 88)), auto(2, 'Sportage', m('PASTILLAS', 'VENCIDO', 110))]),
    );
    expect(avisos.map((a) => a.nivel)).toEqual(['urgente', 'pronto']);
    expect(avisos[0]).toMatchObject({
      titulo: 'Pastillas de freno: vencido',
      texto: 'Kia Sportage · Te pasaste por 300 km',
      vehiculoId: 2,
      codigo: 'PASTILLAS',
    });
    expect(avisos[0].consejo.categoria).toBe('frenos');
  });

  it('sin alertas pide los datos que faltan', () => {
    const [aviso] = avisosDelGarage(soloProxima([auto(1, 'Rio')]));
    expect(aviso).toMatchObject({ nivel: 'sinDato', vehiculoId: 1, codigo: null });
    expect(aviso.titulo).toBe('Faltan datos de tu Kia Rio');
  });

  it('con todo al día da un consejo que cambia con el día', () => {
    const entradas = soloProxima([auto(1, 'Rio', m('ACEITE_MOTOR', 'OK'))]);
    const lunes = avisosDelGarage(entradas, new Date(2026, 10, 30));
    const martes = avisosDelGarage(entradas, new Date(2026, 11, 1));
    expect(lunes).toHaveLength(1);
    expect(lunes[0].nivel).toBe('ok');
    expect(lunes[0].texto).toContain('Kia Rio está al día.');
    expect(martes[0].consejo.id).not.toBe(lunes[0].consejo.id);
    expect(lunes[0].consejo.foto).toBeTruthy();
  });

  it('sin vehículos también hay consejo', () => {
    expect(avisosDelGarage([])[0].nivel).toBe('general');
  });
});

describe('lista del panel de consejos', () => {
  const entradas = soloProxima([auto(2, 'Sportage', m('PASTILLAS', 'TOCA', 96))]);

  it('"Para ti" pone primero lo que el auto necesita y dice para cuál', () => {
    const lista = listarConsejos({ ...base, entradas });
    expect(lista[0]).toMatchObject({ id: 'senales-frenos', para: 'Para tu Kia Sportage', urgente: true });
    expect(lista).toHaveLength(CONSEJOS.length);
  });

  it('filtra por categoría y busca sin importar las tildes', () => {
    expect(listarConsejos({ ...base, entradas: [], categoria: 'frenos' }).every((c) => c.categoria === 'frenos')).toBe(true);
    expect(listarConsejos({ ...base, entradas: [], busqueda: 'BATERIA' }).map((c) => c.id)).toContain('bateria');
    expect(listarConsejos({ ...base, entradas: [], busqueda: 'zzzz' })).toEqual([]);
  });

  it('guardados, solo mis vehículos, recientes y populares', () => {
    expect(listarConsejos({ ...base, entradas, filtro: 'guardados', guardados: ['luces'] }).map((c) => c.id)).toEqual(['luces']);
    expect(listarConsejos({ ...base, entradas, soloMisVehiculos: true }).map((c) => c.id)).toEqual(['senales-frenos']);
    expect(listarConsejos({ ...base, entradas, filtro: 'recientes' })[0].id).toBe(CONSEJOS[CONSEJOS.length - 1].id);
    expect(listarConsejos({ ...base, entradas, filtro: 'populares' })).toEqual([]);
  });

  it('todos los consejos tienen foto y solo los dos de neumáticos la comparten', () => {
    expect(CONSEJOS.every((c) => c.foto)).toBe(true);
    expect(new Set(CONSEJOS.map((c) => c.foto)).size).toBe(CONSEJOS.length - 1);
  });

  it('el catálogo no repite ids y cada mantención del Garage tiene su consejo', () => {
    expect(new Set(CONSEJOS.map((c) => c.id)).size).toBe(CONSEJOS.length);
    const codigos = ['ACEITE_MOTOR', 'FILTRO_ACEITE', 'FILTRO_AIRE', 'FILTRO_POLEN', 'PASTILLAS', 'DISCOS',
      'LIQUIDO_FRENOS', 'BUJIAS', 'REFRIGERANTE', 'DISTRIBUCION', 'BATERIA', 'NEUMATICOS'];
    codigos.forEach((codigo) => expect(consejoDeCodigo(codigo).codigos).toContain(codigo));
  });
});

describe('recomendaciones del Garage (hasta 3, según el estado de las piezas)', () => {
  it('lo más grave primero y completa con consejos hasta 3', () => {
    const r = recomendacionesDelGarage(soloProxima([auto(1, 'Rio', m('ACEITE_MOTOR', 'PRONTO', 88)), auto(2, 'Sportage', m('PASTILLAS', 'VENCIDO', 110))]));
    expect(r).toHaveLength(3);
    expect(r.map((a) => a.nivel)).toEqual(['urgente', 'pronto', 'general']);
    expect(r[0].codigo).toBe('PASTILLAS');
  });

  it('nunca pasa de 3 aunque haya más alertas', () => {
    const autos = [1, 2, 3, 4].map((i) => auto(i, `M${i}`, m('ACEITE_MOTOR', 'TOCA', 90 + i)));
    const r = recomendacionesDelGarage(soloProxima(autos));
    expect(r).toHaveLength(3);
    expect(r.every((a) => a.nivel === 'urgente')).toBe(true);
  });

  it('con todo al día son consejos distintos marcados "al día"', () => {
    const r = recomendacionesDelGarage(soloProxima([auto(1, 'Rio', m('ACEITE_MOTOR', 'OK', 20))]));
    expect(r).toHaveLength(3);
    expect(r.every((a) => a.nivel === 'ok')).toBe(true);
    expect(new Set(r.map((a) => a.consejo.id)).size).toBe(3);
  });

  it('sin datos pide completarlos y sin vehículos da consejos generales; cambia con el día', () => {
    expect(recomendacionesDelGarage(soloProxima([auto(1, 'Rio')]))[0].nivel).toBe('sinDato');
    expect(recomendacionesDelGarage([]).every((a) => a.nivel === 'general')).toBe(true);
    const lunes = recomendacionesDelGarage([], new Date(2026, 10, 30));
    const martes = recomendacionesDelGarage([], new Date(2026, 11, 1));
    expect(lunes[0].consejo.id).not.toBe(martes[0].consejo.id);
  });
});
