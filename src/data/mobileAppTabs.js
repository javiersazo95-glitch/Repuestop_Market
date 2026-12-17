import { COMUNIDAD_ACTIVA } from '../config/comunidad';
import { ROUTES } from '../routes/paths';

// Barra inferior del celular (<=768px): las mismas pestañas, etiquetas e iconos ilustrados que la app según el perfil (`AppBottomTabBar.tsx`).
// Es una sola para todo el market y la cuenta. `tab` abre esa sección de la cuenta; `to`, una página pública. «Más» va en la barra de arriba.
const comunidad = { key: 'comunidad', label: 'Comunidad', icono: 'comunidad', to: ROUTES.community };
const TABS = {
  buyer: [
    // El inicio del market es donde se busca por patente: la pestaña «Vehículo» de la app.
    { key: 'inicio', label: 'Vehículo', icono: 'vehiculo', to: ROUTES.home },
    { key: 'fallas', label: 'Fallas', icono: 'fallas', tab: 'mis_fallas' },
    { key: 'repuestos', label: 'Repuestos', icono: 'repuestos', tab: 'repuestos' },
    { key: 'busco', label: 'Encargar', icono: 'encargar', tab: 'subastas' },
    comunidad,
  ],
  seller: [
    { key: 'inicio', label: 'Inicio', icono: 'panel', tab: 'resumen' },
    { key: 'pedidos', label: 'Pedidos', icono: 'pedidos', tab: 'pedidos' },
    { key: 'inventario', label: 'Inventario', icono: 'inventario', tab: 'productos' },
    { key: 'buscan', label: 'Encargos', icono: 'encargar', tab: 'buscan' },
    comunidad,
  ],
  workshop: [
    { key: 'inicio', label: 'Inicio', icono: 'panel', tab: 'resumen' },
    { key: 'fallas', label: 'Fallas', icono: 'fallas', to: ROUTES.faults },
    { key: 'repuestos', label: 'Repuestos', icono: 'repuestos', tab: 'repuestos' },
    { key: 'busco', label: 'Encargar', icono: 'encargar', tab: 'subastas' },
    comunidad,
  ],
  dealer: [
    { key: 'inicio', label: 'Panel', icono: 'panel', tab: 'resumen' },
    { key: 'flota', label: 'Flota', icono: 'mi_garage', tab: 'flota' },
    { key: 'bandeja', label: 'Bandeja', icono: 'bandeja', tab: 'bandeja' },
    { key: 'comprar', label: 'Comprar', icono: 'vehiculos_venta', to: ROUTES.vehicles },
    comunidad,
  ],
};

/** Con la Comunidad apagada, su lugar lo ocupa «Más». */
export const pestanasDeCelular = (perfil) => (COMUNIDAD_ACTIVA ? TABS[perfil] : [...TABS[perfil].filter((t) => t !== comunidad), { key: 'mas', label: 'Más', mas: true }]);
