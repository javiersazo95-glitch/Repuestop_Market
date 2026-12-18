import { BadgeCheck, CalendarCheck, Camera, Clock3, Gauge, Hash, LayoutGrid, MapPin, ScanLine, Star, Tag, Truck } from 'lucide-react';

/**
 * Lo que dice Repuestín en las vistas del market, según lo que la persona está haciendo. Frases cortas, que digan qué hacer
 * ahí y por qué conviene. Sin chistes ni promesas que la plataforma no cumple.
 */
const nombreAuto = (v) => [v?.marca, v?.modelo].filter(Boolean).join(' ');

export const dichoCatalogo = ({ vehiculo, total, cargando, buscando, categoria }) => {
  if (vehiculo && !cargando && total === 0) return `No encontré repuestos publicados para tu ${nombreAuto(vehiculo)} con estos filtros. Encárgalo y las tiendas te ofrecen.`;
  if (vehiculo) return `Te muestro solo lo que le sirve a tu ${nombreAuto(vehiculo)}. Así no compras una pieza que no calza.`;
  if (!cargando && total === 0 && (buscando || categoria)) return 'No encontré ese repuesto. Prueba con otra palabra o encárgalo: las tiendas te lo consiguen.';
  if (buscando) return 'Si conoces el código OEM, búscalo tal cual: es la forma más segura de acertar.';
  if (categoria) return 'Pon tu patente y dejo solo los repuestos compatibles con tu auto.';
  return 'Pon tu patente y te muestro solo lo que le sirve a tu auto. Si prefieres, elige una categoría.';
};

export const dichoRepuesto = ({ compatible, activeVehicle, isUniversalPart, quoteOnly, consultarStock }) => {
  if (compatible && activeVehicle) return `Calza con tu ${nombreAuto(activeVehicle)}. Elige cómo recibirlo y compra tranquilo.`;
  if (isUniversalPart) return 'Es universal: sirve para cualquier auto. Revisa medidas y cantidad antes de comprar.';
  if (consultarStock) return 'La tienda lo trae por encargo. Consúltale el plazo antes de decidir.';
  if (quoteOnly) return 'Este repuesto se cotiza: la tienda te responde con precio y plazo.';
  return 'Antes de comprar, revisa la compatibilidad con tu patente. Tu pago queda protegido hasta que lo recibas.';
};

export const dichoTiendas = ({ total, filtrando }) => {
  if (filtrando && total === 0) return 'Ninguna tienda calza con esos filtros. Quita alguno o busca por la comuna vecina.';
  if (filtrando) return 'Entra a la tienda para ver su catálogo, sus marcas y cómo despacha.';
  return 'Todas estas casas de repuestos pasaron la revisión de documentos. Busca por nombre, comuna o la marca de tu auto.';
};

export const dichoTalleres = ({ total, filtrando }) => {
  if (filtrando && total === 0) return 'No hay talleres con esos filtros. Prueba con otra comuna o sin la marca.';
  if (filtrando) return 'Abre el taller para ver sus precios desde, su horario y pedir hora en línea.';
  return 'Dime qué le pasa a tu auto o qué servicio buscas y te muestro talleres revisados cerca de ti.';
};

export const dichoFallas = ({ total, filtrando }) => {
  if (filtrando && total === 0) return 'No hay fallas con esos filtros. Si la tuya no está, publícala y los talleres te orientan.';
  return 'Cuenta qué hace tu auto, con fotos o un video. Los talleres te responden con un diagnóstico y un rango de precio.';
};

export const dichoFalla = ({ propia, vigente, diagnosticos, esTaller, yaDiagnostico }) => {
  if (propia && !vigente) return 'Esta falla está cerrada. Si el problema vuelve, publícala de nuevo y los talleres te responden.';
  if (propia && diagnosticos > 0) return 'Ya tienes diagnósticos. Compáralos por precio y opinión, y pide hora con el taller que te dé más confianza.';
  if (propia) return 'Tu falla ya está publicada. Cuando un taller la diagnostique, lo verás aquí abajo con su rango de precio.';
  if (esTaller && yaDiagnostico) return 'Ya enviaste tu diagnóstico. Si el cliente pregunta algo, respóndele en los comentarios.';
  if (esTaller) return 'Responde con tu diagnóstico y un rango de precio. Solo lo ven el cliente y tu taller.';
  return '¿A tu auto le pasa algo parecido? Publica tu falla y los talleres te orientan sin costo.';
};

export const dichoEncargos = ({ esTienda, total, filtrando }) => {
  if (esTienda) return 'Estos compradores buscan un repuesto. Envía tu oferta con precio y plazo: si te eligen, cierras la venta.';
  if (filtrando && total === 0) return 'No hay encargos con esos filtros. Publica el tuyo y las tiendas te ofrecen.';
  return 'Mientras más detalle des (patente, foto o código OEM), más precisas son las ofertas que recibes.';
};

export const dichoEncargo = ({ esCreador, esTienda, ofertas, abierto }) => {
  if (!abierto) return 'Este encargo ya cerró. Si aún buscas el repuesto, puedes publicarlo de nuevo.';
  if (esCreador && ofertas > 0) return 'Compara las ofertas por precio, plazo y la nota de cada tienda. Al aceptar, pagas protegido.';
  if (esCreador) return 'Las tiendas están revisando tu encargo. Cuando oferten, las verás aquí para comparar.';
  if (esTienda) return 'Envía tu mejor precio y plazo. El comprador compara antes de elegir, así que sé claro con lo que incluye.';
  return '¿Buscas algo parecido? Publica tu propio encargo y las tiendas te ofrecen.';
};

export const dichoCarrito = ({ vacio, tiendas, sinVehiculo }) => {
  if (vacio) return 'Busca por patente y te muestro solo lo compatible con tu auto, o entra al catálogo por categoría.';
  if (sinVehiculo) return 'Antes de pagar, revisa que cada repuesto sea para tu auto. Si tienes dudas, pregúntale a la tienda.';
  if (tiendas > 1) return `Tu pedido viene de ${tiendas} tiendas: cada una despacha lo suyo y lo sigues por separado.`;
  return 'Todo bien. Tu pago queda protegido hasta que recibas el repuesto.';
};

export const dichoPago = (paso) => ({
  pedido: 'Revisa tu pedido: cantidades, precios y la tienda que despacha.',
  vehiculo: 'Con tu patente confirmo que el repuesto sea para tu auto.',
  entrega: 'Elige cómo recibirlo. Si retiras, la tienda te avisa cuando esté listo.',
  pago: 'Revisa tu pedido, elige cómo recibirlo y paga en Flow. Tu compra queda protegida hasta que la recibas.',
}[paso] || 'Revisa tu pedido y paga protegido.');

/* Consejos de Repuestín en la portada con escena de cada vista: contenido de la vista, no promesas generales. */

export const consejosCatalogo = {
  titulo: '3 formas de encontrar tu repuesto',
  items: [
    { icono: ScanLine, texto: 'Con tu patente ves solo lo que le sirve a tu auto' },
    { icono: Hash, texto: 'Con el código OEM, si lo tienes a mano' },
    { icono: LayoutGrid, texto: 'Por categoría, si sabes qué pieza es' },
  ],
};

export function consejosFallas({ esTaller } = {}) {
  return esTaller
    ? {
      titulo: 'Para que el cliente te elija',
      items: [
        { icono: Tag, texto: 'Da un rango de precio, aunque sea aproximado' },
        { icono: Gauge, texto: 'Explica qué revisarías primero y por qué' },
        { icono: MapPin, texto: 'Parte por las fallas de tu comuna' },
      ],
    }
    : {
      titulo: 'Para un mejor diagnóstico, cuenta',
      items: [
        { icono: Clock3, texto: 'Cuándo pasa: en frío, al frenar, en curvas' },
        { icono: Camera, texto: 'Una foto o video del ruido o del tablero' },
        { icono: Gauge, texto: 'Qué luces se encienden en el tablero' },
      ],
    };
}

export const consejosTiendas = {
  titulo: 'Antes de comprar, fíjate en',
  items: [
    { icono: BadgeCheck, texto: 'El sello de documentos revisados' },
    { icono: Truck, texto: 'Cómo despacha y a qué comunas llega' },
    { icono: Tag, texto: 'Las marcas en que se especializa' },
  ],
};

export const consejosTalleres = {
  titulo: 'Antes de agendar, compara',
  items: [
    { icono: Tag, texto: 'El precio desde de cada servicio' },
    { icono: Star, texto: 'Las opiniones de otros clientes' },
    { icono: CalendarCheck, texto: 'Si te da hora en línea' },
  ],
};
