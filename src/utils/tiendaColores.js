/** Colores que una tienda puede elegir para su pagina (los codigos vienen del backend). */
export const COLOR_REPUESTOP = '#0F4EC2';

export const COLORES_TIENDA = {
  VERDE: { nombre: 'Verde', valor: '#15803d' },
  ROJO: { nombre: 'Rojo', valor: '#b91c1c' },
  NARANJO: { nombre: 'Naranjo', valor: '#c2410c' },
  MORADO: { nombre: 'Morado', valor: '#6d28d9' },
  GRAFITO: { nombre: 'Grafito', valor: '#334155' },
};

export function colorDeTienda(codigo) {
  return COLORES_TIENDA[codigo]?.valor || COLOR_REPUESTOP;
}
