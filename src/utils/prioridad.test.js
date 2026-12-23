import { expect, it } from 'vitest';
import { recientesConPrioridad } from './prioridad';

it('los que pagaron van primero y el resto por fecha', () => {
  const lista = [
    { id: 1, createdAt: '2026-12-20T10:00:00Z' },
    { id: 2, createdAt: '2026-12-22T10:00:00Z' },
    { id: 3, createdAt: '2026-12-18T10:00:00Z', prioritario: true },
    { id: 4, createdAt: '2026-12-19T10:00:00Z', prioritaria: true },
  ];
  expect([...lista].sort(recientesConPrioridad()).map((x) => x.id)).toEqual([4, 3, 2, 1]);
  expect(lista.map((encargo) => ({ encargo })).sort(recientesConPrioridad((f) => f.encargo)).map((x) => x.encargo.id)).toEqual([4, 3, 2, 1]);
});
