import React from 'react';
import { FileText, Home, Info, LayoutGrid, MessagesSquare, Package, Star } from 'lucide-react';
import { PerfilPestanas } from './PerfilPublico';
import '../styles/tienda-vistas.css';

/** Marcas de vehiculo a la vista dentro de «Productos»; el resto queda en «Más marcas». */
const MARCAS_A_LA_VISTA = 4;

export default function TiendaPestanas({ vistas, productos, opiniones }) {
  const principales = vistas.marcas.slice(0, MARCAS_A_LA_VISTA);
  const resto = vistas.marcas.slice(MARCAS_A_LA_VISTA).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const marcaActiva = vistas.enCatalogo ? vistas.marcaElegida : '';
  const enResto = resto.some((marca) => String(marca.id) === marcaActiva);
  const conCantidad = (texto, cantidad) => (cantidad > 0 ? `${texto} (${cantidad.toLocaleString('es-CL')})` : texto);
  const pestana = (clave, Icono, texto, elegir) => ({ clave, Icono, texto, elegir });
  const chipMarca = (clave, texto, activa, alElegir) => (
    <button key={clave} type="button" className="tv-marca" aria-pressed={activa} onClick={alElegir}>{texto}</button>
  );

  return (
    <div className="container">
      <PerfilPestanas id="tienda-pestanas" etiqueta="Secciones de la tienda" elegida={vistas.seccion} pestanas={[
        pestana('inicio', Home, 'Inicio', () => vistas.abrir(null)),
        pestana('productos', Package, conCantidad('Productos', productos), vistas.abrirTodos),
        pestana('categorias', LayoutGrid, 'Categorías', () => vistas.abrir('categorias')),
        pestana('opiniones', Star, conCantidad('Opiniones', opiniones), () => vistas.abrir('opiniones')),
        pestana('informacion', Info, 'Información de la tienda', () => vistas.abrir('informacion')),
        pestana('politicas', FileText, 'Políticas', () => vistas.abrir('politicas')),
        pestana('preguntas', MessagesSquare, 'Preguntas', () => vistas.abrir('preguntas')),
      ]} />
      {vistas.enCatalogo && principales.length > 0 && (
        <div className="tv-marcas" role="group" aria-label="Marca de vehículo">
          {chipMarca('todas', 'Todas las marcas', !marcaActiva, vistas.abrirTodos)}
          {principales.map((m) => chipMarca(m.id, m.nombre, String(m.id) === marcaActiva, () => vistas.abrirMarca(m)))}
          {resto.length > 0 && (
            <select className={`tv-mas ${enResto ? 'activa' : ''}`} aria-label="Más marcas de vehículo" value={enResto ? marcaActiva : ''}
              onChange={(e) => {
                const elegida = resto.find((m) => String(m.id) === e.target.value);
                if (elegida) vistas.abrirMarca(elegida);
              }}>
              <option value="">Más marcas</option>
              {/* Sin conteo: al filtrar se suman los repuestos universales y el numero no calzaria. */}
              {resto.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
            </select>
          )}
        </div>
      )}
    </div>
  );
}
