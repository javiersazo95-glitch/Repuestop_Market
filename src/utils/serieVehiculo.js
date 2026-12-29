/** El servidor tapa con «•» el VIN y el número de motor a quien no es el dueño verificado del auto. */
export function serieOculta(valor) {
  return String(valor ?? '').includes('•');
}
