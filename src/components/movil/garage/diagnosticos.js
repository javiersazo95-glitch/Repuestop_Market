export const ESTADO_PIEZA = {
  PENDIENTE: { texto: 'Por comprar', tono: 'red' },
  NO_ENCONTRADO: { texto: 'No encontrado', tono: 'amber' },
  EN_CARRO: { texto: 'En el carro', tono: 'blue' },
  COMPRADO: { texto: 'Comprado', tono: 'green' },
  LO_TENGO: { texto: 'Comprado por fuera', tono: 'neutral' },
};

export const ESTADO_DIAGNOSTICO = {
  ABIERTO: { texto: 'Repuestos por comprar', tono: 'red' },
  PIEZAS_LISTAS: { texto: 'Repuestos listos', tono: 'blue' },
  ARREGLO_AGENDADO: { texto: 'Trabajo agendado', tono: 'amber' },
  CERRADO: { texto: 'Trabajo realizado', tono: 'green' },
};

export const piezaLista = (item) => ['EN_CARRO', 'COMPRADO', 'LO_TENGO'].includes(item.estado);

/** Repuestos que pidió un taller y aún no se compran. */
export const porComprar = (diagnosticos) => diagnosticos.filter((d) => d.estado !== 'CERRADO').reduce((n, d) => n + d.items.filter((i) => !piezaLista(i)).length, 0);
