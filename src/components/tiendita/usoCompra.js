/** Cuántos trae el servidor de una vez: con más, se busca. */
export const MAXIMO = 40;

/** Qué se le pregunta según lo comprado, y qué decirle si no tiene nada donde usarlo. */
export const ELEGIR = {
  REPUESTO: { pide: '¿Qué repuesto quieres promocionar?', elegir: 'Elegir repuesto', busca: 'Nombre, código o auto', vacio: 'Aún no tienes repuestos publicados.', ir: 'productos', boton: 'Subir un repuesto' },
  ENCARGO: { pide: '¿Qué encargo quieres poner primero?', elegir: 'Elegir encargo', vacio: 'Aún no tienes encargos abiertos.', ir: 'subastas', boton: 'Crear un encargo' },
  FALLA: { pide: '¿Qué falla quieres poner primero?', elegir: 'Elegir falla', vacio: 'Aún no tienes fallas abiertas.', ir: 'mis_fallas', boton: 'Publicar una falla' },
};

export const ORDENES = [['', 'Con stock'], ['precio', 'Mayor precio'], ['recientes', 'Recientes']];

const PARA_QUE = {
  'repuesto-top': 'Saldrá primero en las búsquedas por 30 días.',
  'repuesto-top-3': 'Los 3 saldrán primero en las búsquedas por 30 días.',
  'repuesto-home': 'Saldrá en «Las mejores ofertas» de la web por 30 días.',
  'pack-vitrina': 'Saldrá primero en las búsquedas y en el inicio de la web por 30 días.',
};
/** Qué gana lo que elija. */
export const paraQue = (oferta, tipo) => ({
  ENCARGO: 'Las tiendas lo verán primero mientras siga abierto.',
  FALLA: 'Los talleres la verán primero mientras siga abierta.',
}[tipo] || PARA_QUE[oferta] || 'Se usará en el repuesto que elijas.');

/** Los pasos de la bolsa antes de pagar: uno por cada cosa que hay que elegir, con `cuantos` de esa cosa. `eligeDe` dice qué pide cada oferta. */
export const pasosDe = (bolsa, eligeDe) => bolsa.flatMap((o) => eligeDe(o).map((tipo) => ({ clave: `${o.id}:${tipo}`, oferta: o, tipo, cuantos: o.cuantos || 1 })));

/**
 * Cada cuánto se vuelve a mirar si Flow confirmó: seguido el primer minuto y después más espaciado, por si la persona dejó el pago a
 * medias. Sin nada por confirmar, no se pregunta. `veces`: cuántas respuestas van.
 */
export const cadaCuanto = (compras, veces) => ((Array.isArray(compras) ? compras : []).some((c) => c.estado === 'PENDIENTE') ? (veces <= 15 ? 4000 : 30_000) : false);
