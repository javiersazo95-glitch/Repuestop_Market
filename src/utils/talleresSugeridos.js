import { haversineDistanceKm } from './geoDistance';
import { canBookTaller } from './tallerBooking';
import { isValidPlate, normalizePlate } from './quoteFlow';

/**
 * Talleres que se sugieren para instalar lo comprado, igual que en la app (`mobile/utils/talleres-sugeridos.ts`).
 *
 * Entra un taller si ofrece el servicio que instala alguno de los repuestos **o** es especialista en la marca del
 * vehículo. Se ordena primero por cercanía (misma comuna, misma región, resto del país) y, dentro de cada tramo, van
 * primero los de mayor prioridad según su plan, después los que lo compraron en la Tiendita («Taller sugerido al comprar») y luego por cuánto calza (servicio y marca, solo servicio, solo marca), distancia, agenda en línea y calificación.
 */

// Categoría del repuesto -> opciones del catálogo de servicios de taller que lo instalan, y palabras de respaldo.
const INSTALACION = {
  'accesorios': { servicios: ['Instalación de accesorios', 'Instalación de radio y multimedia', 'Instalación de cámara y sensores'], claves: ['accesorio'] },
  'aceite': { servicios: ['Cambio de aceite y filtro', 'Cambio de aceite a domicilio'], claves: ['aceite'] },
  'admision de aire': { servicios: ['Afinamiento de motor', 'Reparación de motor', 'Cambio de filtros de aire, combustible y habitáculo'], claves: ['admision', 'afinamiento'] },
  'calefaccion y aire acondicionado': {
    servicios: ['Diagnóstico de aire acondicionado', 'Carga de gas refrigerante', 'Detección y reparación de fugas', 'Cambio de compresor', 'Reparación de compresor', 'Cambio de condensador', 'Cambio de evaporador', 'Cambio de filtro de habitáculo', 'Reparación de calefacción', 'Reparación de ventilador y climatizador'],
    claves: ['aire acondicionado', 'calefaccion', 'climatizacion'],
  },
  'carroceria': {
    servicios: ['Cambio de piezas de carrocería', 'Desabolladura tradicional', 'Reparación de parachoques', 'Reparación de plásticos', 'Pintura de una pieza', 'Reparación de luces e iluminación', 'Reparación de vidrios', 'Cambio de parabrisas'],
    claves: ['carroceria', 'desabolladura', 'parachoque'],
  },
  'cerraduras': { servicios: ['Reparación de chapa y cerradura', 'Cambio de cilindro de encendido', 'Reparación de cierre centralizado', 'Reparación de alzavidrios y cierre centralizado'], claves: ['cerradura', 'chapa', 'cerrajeria'] },
  'combustible': { servicios: ['Reparación del sistema de combustible', 'Limpieza de inyectores', 'Cambio de filtros de aire, combustible y habitáculo'], claves: ['combustible', 'inyector'] },
  'correas': { servicios: ['Cambio de correa de accesorios', 'Cambio de correa o cadena de distribución'], claves: ['correa'] },
  'direccion': { servicios: ['Reparación de dirección', 'Reparación de suspensión y tren delantero'], claves: ['direccion', 'tren delantero'] },
  'distribucion': { servicios: ['Cambio de correa o cadena de distribución'], claves: ['distribucion'] },
  'egr': { servicios: ['Reparación de motor', 'Reparación de escape', 'Diagnóstico de check engine'], claves: ['egr'] },
  'ejes delantero y trasero': { servicios: ['Reparación de suspensión y tren delantero'], claves: ['homocinetica', 'tren delantero'] },
  'electrico': {
    servicios: ['Cambio de batería', 'Cambio de batería a domicilio', 'Diagnóstico de fallas eléctricas', 'Reparación de alternador', 'Reparación de motor de partida', 'Reparación de cableado y fusibles', 'Reparación de luces e iluminación'],
    claves: ['electric', 'bateria', 'alternador'],
  },
  'embrague': { servicios: ['Cambio de embrague', 'Reparación de caja de cambios'], claves: ['embrague'] },
  'empaquetaduras y retenes': { servicios: ['Cambio de empaquetadura de culata', 'Reparación de motor'], claves: ['empaquetadura'] },
  'encendido': { servicios: ['Cambio de bujías y bobinas', 'Afinamiento de motor'], claves: ['bujia', 'bobina', 'encendido', 'afinamiento'] },
  'filtros': { servicios: ['Cambio de aceite y filtro', 'Cambio de filtros de aire, combustible y habitáculo', 'Cambio de filtro de habitáculo'], claves: ['filtro'] },
  'frenos': { servicios: ['Cambio de pastillas de freno', 'Cambio de discos de freno', 'Cambio de líquido de frenos', 'Cambio de frenos a domicilio'], claves: ['freno'] },
  'motor': { servicios: ['Reparación de motor', 'Afinamiento de motor', 'Cambio de empaquetadura de culata'], claves: ['reparacion de motor', 'afinamiento'] },
  'neumaticos y llantas': { servicios: ['Venta e instalación de neumáticos', 'Cambio de neumáticos', 'Cambio de llantas', 'Cambio de neumáticos a domicilio'], claves: ['neumatico', 'llanta'] },
  'piolas': { servicios: ['Cambio de embrague'], claves: ['piola', 'embrague'] },
  'refrigeracion': { servicios: ['Reparación del sistema de refrigeración'], claves: ['refrigeracion', 'radiador'] },
  'rodamientos': { servicios: ['Reparación de suspensión y tren delantero'], claves: ['rodamiento', 'tren delantero'] },
  'sensores': { servicios: ['Cambio y calibración de sensores', 'Escáner y diagnóstico computarizado'], claves: ['sensor', 'escaner'] },
  'soportes de motor': { servicios: ['Reparación de motor'], claves: ['soporte de motor', 'reparacion de motor'] },
  'suspension': { servicios: ['Cambio de amortiguadores', 'Reparación de suspensión y tren delantero'], claves: ['suspension', 'amortiguador'] },
};

/** Minúsculas, sin tildes ni signos. */
function normalizar(texto) {
  return String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** «Región Metropolitana de Santiago» y «Metropolitana» son la misma región. */
export function mismaRegion(a, b) {
  const clave = (v) => normalizar(v).split(' ').filter((p) => !['region', 'de', 'del', 'la'].includes(p)).join(' ');
  const x = clave(a);
  const y = clave(b);
  if (!x || !y) return false;
  return x === y || ` ${x} `.includes(` ${y} `) || ` ${y} `.includes(` ${x} `);
}

function instalacionDe(item) {
  const porCategoria = INSTALACION[normalizar(item.productCategory)];
  if (porCategoria) return porCategoria;
  const nombre = ` ${normalizar(item.productName)}`;
  const coincidencias = Object.values(INSTALACION).filter((i) => i.claves.some((c) => nombre.includes(` ${c}`)));
  if (!coincidencias.length) return null;
  return { servicios: coincidencias.flatMap((i) => i.servicios), claves: coincidencias.flatMap((i) => i.claves) };
}

function servicioQueInstala(taller, instalacion) {
  const servicios = taller.services || [];
  for (const buscado of instalacion.servicios) {
    const clave = normalizar(buscado);
    if (servicios.some((s) => normalizar(s.name) === clave || (s.includes || []).some((i) => normalizar(i) === clave))) return buscado;
  }
  return servicios.find((s) => instalacion.claves.some((c) => ` ${normalizar(s.name)}`.includes(` ${c}`)))?.name ?? null;
}

const CANCELADO = /^CANCELAD/i;
export const itemsVigentes = (items) => (items || []).filter((i) => !CANCELADO.test(String(i.status ?? '')) && !i.cancelledAt);

/** Los ítems del pedido tal como llegan del servidor, con el vehículo del ítem o, si no trae, el del pedido. */
export function itemsDeCompra(pedido) {
  return (pedido?.items || []).map((item) => {
    const conAuto = item.vehiculoMarca || item.vehiculoModelo;
    const de = conAuto ? item : pedido;
    return {
      orderId: pedido?.id != null ? String(pedido.id) : '',
      productId: item.productoId != null ? String(item.productoId) : String(item.productId ?? ''),
      productName: item.nombre || item.name || 'Repuesto',
      productCategory: item.categoria || item.category || undefined,
      quantity: Math.max(1, Number(item.cantidad ?? item.quantity) || 1),
      status: item.estado || item.status || 'ACTIVO',
      cancelledAt: item.cancelledAt || null,
      store: item.proveedorNombre || item.sellerName || undefined,
      vehicleBrand: de?.vehiculoMarca || undefined,
      vehicleModel: de?.vehiculoModelo || undefined,
      vehicleYear: de?.vehiculoAnio ? String(de.vehiculoAnio) : undefined,
      vehiclePlate: item.vehiculoPatente || pedido?.vehiculoPatente || undefined,
    };
  });
}

const ORDEN_TRAMO = { comuna: 0, region: 1, pais: 2 };

export function sugerirTalleres(talleres, { items, comuna, region, coords, usuarioId } = {}) {
  const vigentes = itemsVigentes(items).map((item) => ({ item, instalacion: instalacionDe(item) }));
  const comunaBuscada = normalizar(comuna);
  const sugeridos = [];
  for (const taller of talleres || []) {
    if (usuarioId && taller.ownerUserId && String(taller.ownerUserId) === String(usuarioId)) continue;
    let servicio = null;
    let marca = null;
    const relacionados = [];
    for (const { item, instalacion } of vigentes) {
      const hace = instalacion ? servicioQueInstala(taller, instalacion) : null;
      const marcaItem = normalizar(item.vehicleBrand);
      const especialista = marcaItem ? (taller.specialistBrands || []).find((m) => normalizar(m) === marcaItem) ?? null : null;
      if (!hace && !especialista) continue;
      servicio = servicio ?? hace;
      marca = marca ?? especialista;
      relacionados.push(item);
    }
    if (!relacionados.length) continue;
    const tramo = comunaBuscada && normalizar(taller.commune) === comunaBuscada ? 'comuna' : mismaRegion(taller.region, region) ? 'region' : 'pais';
    const distanciaKm = coords && taller.latitude != null && taller.longitude != null
      ? haversineDistanceKm(coords, { latitude: taller.latitude, longitude: taller.longitude })
      : null;
    sugeridos.push({ taller, tramo, servicio, marca, distanciaKm, items: relacionados });
  }
  const calce = (s) => (s.servicio && s.marca ? 0 : s.servicio ? 1 : 2);
  return sugeridos.sort((a, b) => ORDEN_TRAMO[a.tramo] - ORDEN_TRAMO[b.tramo]
    || (b.taller.priorityLevel || 0) - (a.taller.priorityLevel || 0)
    || Number(Boolean(b.taller.suggestedOnPurchase)) - Number(Boolean(a.taller.suggestedOnPurchase))
    || calce(a) - calce(b)
    || (a.distanciaKm ?? Number.MAX_VALUE) - (b.distanciaKm ?? Number.MAX_VALUE)
    || Number(canBookTaller(b.taller)) - Number(canBookTaller(a.taller))
    || (b.taller.rating || 0) - (a.taller.rating || 0)
    || String(a.taller.name).localeCompare(String(b.taller.name)));
}

/** Largo máximo del comentario de la cita (el mismo de la reserva). */
const MAX_COMENTARIO = 300;

/** Lo que se precarga en la cita: a qué va, qué repuesto tiene y para qué vehículo. */
export function citaDesdeCompra(items, codigoPedido) {
  const lista = items.map((i) => `${i.quantity > 1 ? `${i.quantity}x ` : ''}${i.productName}`).join(', ');
  const cierre = ` (pedido ${codigoPedido} en RepuesTop).`;
  const inicio = 'Quiero instalar lo que ya compré: ';
  const espacio = MAX_COMENTARIO - inicio.length - cierre.length;
  const recortada = lista.length > espacio ? `${lista.slice(0, espacio - 1).trimEnd()}…` : lista;
  const conPatente = items.find((i) => isValidPlate(normalizePlate(i.vehiclePlate ?? '')));
  const conVehiculo = conPatente ?? items.find((i) => i.vehicleBrand || i.vehicleModel);
  return {
    comentario: `${inicio}${recortada}${cierre}`,
    patente: conPatente ? normalizePlate(conPatente.vehiclePlate ?? '') : '',
    vehiculo: [conVehiculo?.vehicleBrand, conVehiculo?.vehicleModel, conVehiculo?.vehicleYear].filter(Boolean).join(' '),
  };
}

// En memoria y no en la dirección: la patente no tiene por qué viajar en una URL.
const contextos = new Map();

/**
 * Guarda por qué se llega al perfil de un taller desde una compra (qué destacar y con qué se arma la cita) y devuelve
 * el parámetro `compra` que lo recupera. La cita parte en «ya tengo los repuestos» con lo comprado.
 */
export function guardarContextoCompra(sugerido, codigoPedido) {
  const clave = `${sugerido.taller.id}:${codigoPedido}`;
  contextos.set(clave, {
    servicio: sugerido.servicio,
    marca: sugerido.marca,
    repuestos: sugerido.items.map((i) => i.productName),
    cita: {
      ...citaDesdeCompra(sugerido.items, codigoPedido),
      motivo: 'REPUESTOS',
      parts: sugerido.items.filter((i) => i.orderId && i.productId).map((i) => ({
        orderId: i.orderId, productId: i.productId, name: i.productName, quantity: i.quantity, store: i.store,
      })),
    },
  });
  return codigoPedido;
}

export function leerContextoCompra(tallerId, codigo) {
  return codigo ? contextos.get(`${tallerId}:${codigo}`) ?? null : null;
}
