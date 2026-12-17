import {
  CalendarCheck, MapPin, RectangleEllipsis, ShieldCheck, Store, Wrench,
} from 'lucide-react';
import { DEFAULT_STORE_COVER } from '../services/adapters';
import { FILAS_PLAN, INCLUIDO_EN_TODOS, LEMAS_TIENDA, catalogoTienda, incluyeTienda } from './planesTienda';
import { FILAS_PLAN_TALLER, INCLUIDO_EN_TODOS_TALLER, LEMAS_TALLER, catalogoTaller, incluyeTaller } from './planesTaller';

/** `TALLER_MEDIO` y `MEDIO` comparten lema, ícono y color. */
export const tipoDe = (plan) => plan.codigo.replace('TALLER_', '');

/** Lo que cambia entre casas de repuestos y talleres en la página de planes; la estructura es la misma. */
export const VISTAS_PLANES = {
  tiendas: {
    foto: DEFAULT_STORE_COVER,
    fotoAlt: 'Una casa de repuestos con sus productos a la vista',
    fotoFoco: '60% 50%',
    ventajasTitulo: 'Todo lo que necesitas para vender más',
    ventajas: [
      { Icono: Store, tono: '#0F4EC2', titulo: 'Tu tienda online', texto: 'Publica tu catálogo y compártelo con un enlace o un QR.' },
      { Icono: RectangleEllipsis, tono: '#d9480f', titulo: 'Te buscan por patente', texto: 'El comprador ve solo lo compatible con su vehículo.' },
      { Icono: ShieldCheck, tono: '#0e7a4b', titulo: 'Pagos con respaldo', texto: 'Pago con Flow, retiro por transferencia y mediación.' },
    ],
    planesTitulo: 'Elige el plan para tu negocio',
    piezas: ['/planes/pieza-frenos.svg', '/planes/pieza-aceite.svg'],
    perfil: 'TIENDA',
    lemas: LEMAS_TIENDA,
    filas: FILAS_PLAN,
    incluye: incluyeTienda,
    catalogo: catalogoTienda,
    tope: 'productos.max',
    unidad: 'productos',
    datoPie: 'en tu catálogo',
    quienes: (cupo) => `Para las primeras ${cupo} tiendas de cada plan`,
    incluido: INCLUIDO_EN_TODOS,
  },
  talleres: {
    foto: '/taller_cover.webp',
    fotoAlt: 'Un taller mecánico con autos en los elevadores',
    fotoFoco: '0% 50%',
    ventajasTitulo: 'Todo para llenar tu agenda',
    ventajas: [
      { Icono: MapPin, tono: '#d9480f', titulo: 'Te encuentran cerca', texto: 'Por comuna y por la marca de su vehículo.' },
      { Icono: CalendarCheck, tono: '#0e7a4b', titulo: 'Reservas en línea', texto: 'El cliente pide hora y tú la confirmas.' },
      { Icono: Wrench, tono: '#0F4EC2', titulo: 'Fallas por diagnosticar', texto: 'Compradores describen su problema y tú los orientas.' },
    ],
    planesTitulo: 'Elige el plan para tu taller',
    piezas: ['/planes/pieza-motor.svg', '/planes/pieza-rueda.svg'],
    perfil: 'TALLER',
    lemas: LEMAS_TALLER,
    filas: FILAS_PLAN_TALLER,
    incluye: incluyeTaller,
    catalogo: catalogoTaller,
    tope: 'servicios.max',
    unidad: 'servicios',
    datoPie: 'publicados en tu perfil',
    quienes: (cupo) => `Para los primeros ${cupo} talleres, en cualquier plan`,
    incluido: INCLUIDO_EN_TODOS_TALLER,
    local: '/planes/taller-fachada.svg',
  },
};
