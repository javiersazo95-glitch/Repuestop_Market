import { SERVICE_CATEGORIES } from '../data/talleresData';

const FAULT_TYPES = [
  ['Motor', /motor|arranque|humo|aceite|temperatura/i, 'motor'],
  ['Transmisión', /transmisi|cambio|embrague/i, 'transmission'],
  ['Sistema eléctrico', /el[eé]ctric|bater[ií]a|alternador|check|luz/i, 'electric'],
  ['Frenos', /freno|abs|pedal/i, 'brakes'],
  ['Dirección', /direcci[oó]n|volante/i, 'steering'],
  ['Suspensión', /suspensi[oó]n|amortigu|bache/i, 'suspension'],
  ['Aire acondicionado', /aire|climat|a\/c/i, 'air'],
  ['Otros', /.*/i, 'other'],
];

/** Todo lo que se puede buscar de una falla. */
export const textOf = (fault) => [
  fault.titulo, fault.descripcion, fault.antesDelFallo, fault.marca, fault.modelo,
  fault.vehiculo, fault.comuna, fault.region, ...(fault.sintomas || []),
].filter(Boolean).join(' ');

/** Qué tipo de falla es: la categoría elegida o, si no hay, la que se deduce del texto. */
export function faultTypeOf(fault) {
  const selected = SERVICE_CATEGORIES.find((category) => category.id === fault.categoria && category.id !== 'TODAS');
  if (selected) return { label: selected.label, key: 'category' };
  const text = textOf(fault);
  const match = FAULT_TYPES.find(([, pattern]) => pattern.test(text)) || FAULT_TYPES.at(-1);
  return { label: match[0], key: match[2] };
}
