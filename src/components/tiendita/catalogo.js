// Tiendita RepuesTop: lo que se vende y a quién, en pesos chilenos con IVA. Lo que se muestra y se cobra sale del backend
// (CatalogoTiendita.java, la misma lista; ver `ofertasDe`): el precio de aquí es el respaldo si no se pudo leer.
//
// Cada oferta: { id, categoria, titulo, gancho, precio, antes?, periodo, perfiles, escena, zona, sello?, popular?, incluye? }
// - `escena`: qué vista previa se arma (ver Escenas.jsx).
// - `zona`: dónde aparece, en palabras del cliente.
// - `sello`: la cinta de la tarjeta («Recomendado», «Nuevo»…).
// - `popular`: orden en «Recomendados» (1 = el primero). Sin él no sale ahí.
// - `incluye`: en los packs, los ids que trae.
// - `cuantos` y `de`: la misma pieza varias veces, cada una en algo distinto (3 repuestos en búsquedas).

const COMERCIOS = ['seller', 'workshop', 'dealer'];
const NEGOCIOS = ['seller', 'workshop'];

export const OFERTAS = [
  // Destacar perfil
  { id: 'perfil-home', categoria: 'perfil', titulo: 'Portada del inicio', gancho: 'Tu negocio entre los destacados del inicio de la web. Sirve si recién partes y quieres que te conozcan.', precio: 19990, periodo: '30 días', perfiles: COMERCIOS, escena: 'home-perfil', zona: 'Inicio de la web · vitrina destacada', sello: 'Recomendado', popular: 1, tono: '#ff8a1f' },
  { id: 'perfil-comunidad', categoria: 'perfil', titulo: 'Promociona en la Comunidad', gancho: 'Tu negocio aparece por turnos entre las publicaciones, mientras la gente conversa de autos.', precio: 9990, periodo: '30 días', perfiles: COMERCIOS, escena: 'comunidad', zona: 'Comunidad · publicaciones', popular: 4, tono: '#7c3aed' },
  { id: 'perfil-personas', categoria: 'perfil', titulo: 'Promociona en «Personas»', gancho: 'Sales entre los primeros, por turnos, cuando alguien busca gente en la Comunidad.', precio: 7990, periodo: '30 días', perfiles: NEGOCIOS, escena: 'personas', zona: 'Comunidad · búsqueda de personas', tono: '#0ea5e9' },
  { id: 'perfil-directorio', categoria: 'perfil', titulo: 'Primero en el directorio', gancho: 'Vas arriba en la lista de tu rubro, con sello de promocionado. Sirve si hay varios como tú en tu zona.', precio: 4990, periodo: '30 días', perfiles: NEGOCIOS, escena: 'directorio', zona: 'Listado de tu rubro', sello: 'Precio de entrada', popular: 3, tono: '#0e8a52' },
  { id: 'taller-compra', categoria: 'perfil', titulo: 'Taller sugerido al comprar', gancho: 'Cuando alguien de tu zona paga un repuesto que instalas, tu taller aparece primero.', precio: 12990, periodo: '30 días', perfiles: ['workshop'], escena: 'taller-compra', zona: 'Compra lista · ¿Quién te lo instala?', sello: 'Clientes listos', popular: 2, tono: '#0b6b44' },

  // Destacar repuesto
  { id: 'repuesto-home', categoria: 'repuesto', titulo: 'Promociona en el inicio', gancho: 'Eliges un repuesto y sale por turnos en «Las mejores ofertas» del inicio. Sirve para mover tu stock.', precio: 14990, periodo: '30 días por repuesto', perfiles: ['seller'], escena: 'repuesto-home', zona: 'Inicio de la web · mejores ofertas', sello: 'Recomendado', popular: 2, tono: '#ff8a1f' },
  { id: 'repuesto-top', categoria: 'repuesto', titulo: 'Promociona en búsquedas', gancho: 'Eliges un repuesto y sale primero cuando lo buscan, con sello. Sirve si varias tiendas venden lo mismo.', precio: 7990, periodo: '30 días por repuesto', perfiles: ['seller'], escena: 'repuesto-top', zona: 'Catálogo y ficha del repuesto', sello: 'Recomendado', popular: 1, tono: '#f2a000' },
  { id: 'repuesto-top-3', categoria: 'repuesto', titulo: 'Promociona 3 repuestos', gancho: 'Eliges 3 repuestos y salen primero cuando los buscan. Pagas menos por cada uno.', precio: 19990, periodo: '30 días por repuesto', perfiles: ['seller'], escena: 'repuesto-top', zona: 'Catálogo y ficha del repuesto', cuantos: 3, de: 'repuesto-top', sello: 'Conviene', popular: 3, tono: '#f2a000' },

  // Reels
  { id: 'reel', categoria: 'reels', titulo: 'Reel publicitario', gancho: 'Nos mandas fotos o un video y te armamos un reel vertical de 15 s. Queda en tu perfil.', precio: 14990, periodo: 'por reel', perfiles: COMERCIOS, escena: 'reel-perfil', zona: 'Tu perfil público', popular: 5, tono: '#e11d74' },
  { id: 'reel-home', categoria: 'reels', titulo: 'Reel en el inicio', gancho: 'Te armamos un reel y lo mostramos en el inicio. Los 30 días cuentan desde que se publica.', precio: 24990, periodo: '30 días', perfiles: COMERCIOS, escena: 'reel-home', zona: 'Inicio de la web · reels', sello: 'Nuevo', tono: '#e11d74' },

  // Comprador: priorizar consultas
  { id: 'encargo', categoria: 'prioridad', titulo: 'Encargo prioritario', gancho: 'Tu encargo va arriba de la lista que revisan las tiendas mientras siga abierto. Sirve si te urge el repuesto.', precio: 2990, periodo: 'por encargo', perfiles: ['buyer'], escena: 'encargo', zona: 'Encargos · lo que ven las tiendas', sello: 'Recomendado', popular: 1, tono: '#ff8a1f' },
  { id: 'falla', categoria: 'prioridad', titulo: 'Falla prioritaria', gancho: 'Tu consulta va primero en la lista de los talleres mientras siga abierta. Sirve si tu auto no puede esperar.', precio: 2990, periodo: 'por consulta', perfiles: ['buyer'], escena: 'falla', zona: 'Fallas automotrices', popular: 2, tono: '#c8141b' },

  // Extras de plan (el «agrandado»)
  { id: 'productos', categoria: 'extras', titulo: '+500 repuestos', gancho: 'Publica 500 repuestos más sin cambiarte de plan. Se suman a los que ya trae el tuyo.', precio: 5000, periodo: 'al mes', perfiles: ['seller'], escena: 'extra', zona: 'Tu cupo de productos', medida: ['Repuestos publicados', 1000, 1500], tono: '#0F4EC2' },
  { id: 'citas', categoria: 'extras', titulo: '+10 citas', gancho: 'Recibe 10 citas más por 30 días. Sirve si tu plan se llena antes de fin de mes.', precio: 5000, periodo: 'al mes', perfiles: ['workshop'], escena: 'extra', zona: 'Tu agenda', medida: ['Citas del mes', 20, 30], tono: '#0b6b44' },
  { id: 'autos', categoria: 'extras', titulo: '+5 autos en venta', gancho: 'Publica 5 autos más a la vez, sin cambiarte de plan.', precio: 9990, periodo: 'al mes', perfiles: ['dealer'], escena: 'extra', zona: 'Tu flota', medida: ['Autos publicados', 10, 15], tono: '#8f1d35' },
  { id: 'informe-dealer', categoria: 'extras', titulo: 'Informe de vehículo', gancho: 'Revisa la patente de un auto antes de comprarlo o recibirlo en parte de pago.', precio: 2990, periodo: 'por informe', perfiles: ['dealer'], escena: 'extra', zona: 'Informes', medida: ['Informes por usar', 0, 1], tono: '#8f1d35' },
  { id: 'pack-informes-dealer', categoria: 'extras', titulo: 'Pack de 10 informes', gancho: 'Revisa 10 autos antes de comprarlos. Sale más barato que pagar uno por uno.', precio: 27990, periodo: '10 informes', perfiles: ['dealer'], escena: 'extra', zona: 'Informes', medida: ['Informes por usar', 0, 10], tono: '#8f1d35' },
  { id: 'vehiculo', categoria: 'extras', titulo: 'Otro auto en tu Garage', gancho: 'Suma otro auto a tu Garage, con sus mantenciones, papeles y recordatorios.', precio: 5000, periodo: 'al mes', perfiles: ['buyer'], escena: 'extra', zona: 'Mi Garage', medida: ['Vehículos', 1, 2], popular: 3, tono: '#0F4EC2' },
  { id: 'informe', categoria: 'extras', titulo: 'Informe de otro auto', gancho: 'Revisa la patente de un auto usado antes de comprarlo.', precio: 3990, periodo: 'por informe', perfiles: ['buyer'], escena: 'extra', zona: 'Informes', medida: ['Informes por usar', 0, 1], tono: '#0e8a52' },
  { id: 'pack-informes', categoria: 'extras', titulo: 'Pack de 3 informes', gancho: 'Revisa 3 autos y compara antes de decidir. Sale más barato que pagar uno por uno.', precio: 9990, periodo: '3 informes', perfiles: ['buyer'], escena: 'extra', zona: 'Informes', medida: ['Informes por usar', 0, 3], popular: 4, tono: '#0e8a52' },
  { id: 'viajes', categoria: 'extras', titulo: '+5 viajes guiados', gancho: 'Cinco viajes más en la app, hasta 500 km en total. Se usan después de los de tu plan y no vencen.', precio: 1990, periodo: 'por 5 viajes', perfiles: ['buyer'], escena: 'extra', zona: 'Viajes', medida: ['Viajes', 10, 15], tono: '#7c3aed' },
  { id: 'conversaciones', categoria: 'extras', titulo: '+50 consultas a Repuestín', gancho: 'Pregúntale por ruidos, luces del tablero o repuestos. Se usan después de las de tu plan y no vencen.', precio: 1990, periodo: 'por 50 consultas', perfiles: ['buyer'], escena: 'extra', zona: 'Repuestín', medida: ['Consultas', 5, 55], tono: '#0ea5e9' },

  // Packs (resumen)
  { id: 'pack-vitrina', categoria: 'resumen', titulo: 'Pack Vitrina Top', gancho: 'Tu tienda en el inicio. Un repuesto sale primero en las búsquedas y, por turnos, en las mejores ofertas.', precio: 34990, periodo: '30 días', perfiles: ['seller'], escena: 'pack', incluye: ['perfil-home', 'repuesto-home', 'repuesto-top'], sello: 'Recomendado', tono: '#ff8a1f' },
  { id: 'pack-despega', categoria: 'resumen', titulo: 'Pack Despega', gancho: 'Tres lugares para que te conozcan: el inicio, la Comunidad y el listado de tu rubro.', precio: 24990, periodo: '30 días', perfiles: NEGOCIOS, escena: 'pack', incluye: ['perfil-home', 'perfil-comunidad', 'perfil-directorio'], tono: '#0F4EC2' },
  { id: 'pack-taller', categoria: 'resumen', titulo: 'Pack Taller Primero', gancho: 'Sales en el inicio, primero en el directorio y cuando alguien compra un repuesto que instalas.', precio: 29990, periodo: '30 días', perfiles: ['workshop'], escena: 'pack', incluye: ['perfil-home', 'taller-compra', 'perfil-directorio'], sello: 'Recomendado', tono: '#0b6b44' },
  { id: 'pack-estrella', categoria: 'resumen', titulo: 'Pack Estrella', gancho: 'El inicio, la Comunidad y un reel que armamos por ti. Lo más completo para darte a conocer.', precio: 44990, periodo: '30 días', perfiles: COMERCIOS, escena: 'pack', incluye: ['perfil-home', 'perfil-comunidad', 'reel-home'], sello: 'Todo incluido', tono: '#e11d74' },
  { id: 'pack-automotora', categoria: 'resumen', titulo: 'Pack Automotora Visible', gancho: 'Tu automotora en el inicio y entre las publicaciones de la Comunidad.', precio: 24990, periodo: '30 días', perfiles: ['dealer'], escena: 'pack', incluye: ['perfil-home', 'perfil-comunidad'], sello: 'Recomendado', tono: '#8f1d35' },
  { id: 'pack-urgente', categoria: 'resumen', titulo: 'Pack Lo Necesito Ya', gancho: 'Tu encargo va primero para las tiendas y tu falla, para los talleres.', precio: 4990, periodo: 'una vez', perfiles: ['buyer'], escena: 'pack', incluye: ['encargo', 'falla'], tono: '#c8141b' },
];

export const porId = (id) => OFERTAS.find((o) => o.id === id);

const INFORMES = ['informe', 'pack-informes', 'informe-dealer', 'pack-informes-dealer'];
export const esInforme = (id) => INFORMES.includes(id);
const POR_USO = { 'repuesto-home': 'REPUESTO', 'repuesto-top': 'REPUESTO', 'repuesto-top-3': 'REPUESTO', encargo: 'ENCARGO', falla: 'FALLA' };
/** Lo que hay que elegir antes de pagar una oferta: el repuesto, el encargo o la falla. Un pack puede pedir dos. */
export const eligeDe = (oferta) => [...new Set(piezas(oferta).map((id) => POR_USO[id]).filter(Boolean))];

/** Se gastan al usarlos y no vencen. */
export const seGasta = (id) => id === 'viajes' || id === 'conversaciones';

/**
 * Las ofertas con el precio que manda el servidor (`GET /tiendita/catalogo`). El informe de un auto cuesta distinto según el
 * plan de cada cuenta, y hay extras que no le sirven a todas o que están apagados: se ofrece solo lo que viene en la respuesta. `suelto`: lo que cuesta un pack comprando cada cosa por separado.
 */
export function ofertasDe(servidor) {
  const reales = new Map((Array.isArray(servidor) ? servidor : []).map((o) => [o.id, Number(o.precio)]));
  const gratis = new Map((Array.isArray(servidor) ? servidor : []).map((o) => [o.id, Number(o.gratis) || 0]));
  // Por qué hoy no le serviría pagarlo (su negocio no se ve): se muestra igual, sin venderlo.
  const bloqueos = new Map((Array.isArray(servidor) ? servidor : []).map((o) => [o.id, o.bloqueo]));
  const precio = (id) => (reales.get(id) > 0 ? reales.get(id) : porId(id)?.precio || 0);
  // Con la respuesta del servidor va solo lo que vende hoy a esta cuenta; sin ella, lo que siempre se vende.
  const leido = reales.size > 0;
  return OFERTAS.filter((o) => (leido ? reales.get(o.id) > 0 : !(esInforme(o.id) || seGasta(o.id) || o.id === 'citas')))
    .map((o) => ({ ...o, precio: precio(o.id), gratis: gratis.get(o.id) || 0, bloqueo: bloqueos.get(o.id) || null, suelto: o.incluye ? o.incluye.reduce((total, id) => total + precio(id), 0) : o.cuantos ? o.cuantos * precio(o.de) : null }));
}

/** Nombre de cada menú, según el perfil. */
export const categoriasDe = (perfil) => {
  const quien = { seller: 'mi tienda', workshop: 'mi taller', dealer: 'mi automotora' }[perfil];
  return [
    { id: 'resumen', nombre: 'Recomendados', bajada: 'Packs y favoritos' },
    quien && { id: 'perfil', nombre: `Promocionar ${quien}`, bajada: 'Zonas estratégicas' },
    perfil === 'seller' && { id: 'repuesto', nombre: 'Promocionar repuestos', bajada: 'Búsquedas e inicio' },
    perfil !== 'buyer' && { id: 'reels', nombre: 'Reels', bajada: 'Videos publicitarios' },
    perfil === 'buyer' && { id: 'prioridad', nombre: 'Pasar primero', bajada: 'Encargos y fallas' },
    { id: 'extras', nombre: 'Agranda tu plan', bajada: 'Extras sin cambiar de plan' },
  ].filter(Boolean);
};

export const dinero = (n) => `$${Number(n).toLocaleString('es-CL')}`;

/** Lo que trae una oferta: un pack, sus piezas; lo suelto, sí mismo. */
export const piezas = (oferta) => (oferta?.incluye?.length ? oferta.incluye : [oferta?.id].filter(Boolean));

/**
 * Los lugares donde te muestran (portada, directorio, Comunidad…) no se pueden tener dos veces a la vez. Un reel suelto, un
 * repuesto destacado, un encargo o un cupo extra sí se pueden volver a comprar: son otro uso. Igual que en el backend.
 */
export const exclusiva = (id) => porId(id)?.categoria === 'perfil' || id === 'reel-home';

/**
 * Por qué no se puede agregar `oferta` a la bolsa: cada lugar exclusivo que ya viene en otra oferta de la bolsa (`con`) o que
 * la cuenta ya tiene activo (`hasta`, de `vigentes`: pieza -> fecha). Vacío si se puede.
 */
export function choques(oferta, bolsa, vigentes = {}) {
  const salida = [];
  for (const pieza of piezas(oferta)) {
    // Dentro de la bolsa solo choca un lugar exclusivo: un segundo sello Top o otros +500 son otro uso, no lo mismo dos veces.
    const con = exclusiva(pieza) && bolsa.map(porId).find((otra) => otra && otra.id !== oferta.id && piezas(otra).includes(pieza));
    if (con) salida.push({ pieza, titulo: porId(pieza)?.titulo || pieza, con });
    else if (exclusiva(pieza) && vigentes[pieza]) salida.push({ pieza, titulo: porId(pieza)?.titulo || pieza, hasta: vigentes[pieza] });
  }
  return salida;
}

/** El perfil del Market como lo nombra el backend. */
export const PERFIL_API = { seller: 'TIENDA', workshop: 'TALLER', dealer: 'AUTOMOTORA', buyer: 'COMPRADOR' };

/** «12-01» para decir hasta cuándo. */
export const diaMes = (fecha) => {
  if (!fecha) return '';
  const [, m, d] = String(fecha).slice(0, 10).split('-');
  return `${d}-${m}`;
};
