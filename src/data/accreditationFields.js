/** Límites y caracteres permitidos en la acreditación del taller. Los topes caben en las columnas del servidor. */
export const LIMITES = { nombreNegocio: 120, giro: 180, responsable: 80, direccion: 160, referido: 40 };

const NO_PERMITIDO = {
  nombreNegocio: /[^\p{L}\p{N} .,&'()/-]/gu,
  giro: /[^\p{L}\p{N} .,&()/-]/gu,
  responsable: /[^\p{L} '-]/gu,
  referido: /[^A-Za-z0-9-]/g,
};

/** Quita lo que no se puede escribir en el campo y corta en su largo máximo. */
export const limpiarCampo = (campo, valor) => {
  const limpio = NO_PERMITIDO[campo] ? valor.replace(NO_PERMITIDO[campo], '') : valor;
  return LIMITES[campo] ? limpio.slice(0, LIMITES[campo]) : limpio;
};

const letras = (valor) => (valor.match(/\p{L}/gu) || []).length;

/** Mensaje de lo que le falta a cada campo; null si está bien. */
export function problemasCampos(form, rutValido) {
  const nombre = form.nombreNegocio.trim();
  const giro = form.giro.trim();
  const responsable = form.responsable.trim();
  const direccion = form.direccion.trim();
  return {
    nombreNegocio: letras(nombre) < 3 ? 'Escribe el nombre del negocio (mínimo 3 letras).' : null,
    rutNegocio: rutValido ? null : 'Ingresa un RUT válido, con dígito verificador.',
    giro: letras(giro) < 3 ? 'Escribe el giro del negocio (mínimo 3 letras).' : null,
    responsable: responsable.split(/\s+/).filter(Boolean).length < 2 ? 'Ingresa nombre y apellido.' : null,
    regionId: form.regionId ? null : 'Selecciona la región.',
    comunaId: form.comunaId ? null : 'Selecciona la comuna.',
    direccion: !direccion || !/\d/.test(direccion) ? 'Escribe la calle y el número.' : null,
    telefono: /^9\d{8}$/.test(form.telefono) ? null : 'Ingresa un celular de 9 dígitos que empiece con 9.',
  };
}
