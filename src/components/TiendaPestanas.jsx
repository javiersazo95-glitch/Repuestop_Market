import React, { useEffect, useRef } from 'react';
import { FileText, Home, Info, LayoutGrid, MessagesSquare, Package, Star } from 'lucide-react';
import '../styles/tienda-perfil.css';
import '../styles/tienda-vistas.css';

/** Marcas de vehiculo a la vista dentro de «Productos»; el resto queda en «Más marcas». */
const MARCAS_A_LA_VISTA = 4;

export default function TiendaPestanas({ vistas, productos, opiniones }) {
  const principales = vistas.marcas.slice(0, MARCAS_A_LA_VISTA);
  const resto = vistas.marcas.slice(MARCAS_A_LA_VISTA).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const marcaActiva = vistas.enCatalogo ? vistas.marcaElegida : '';
  const enResto = resto.some((marca) => String(marca.id) === marcaActiva);
  const pestanasRef = useRef(null);

  // Si no caben, las pestañas se deslizan: la elegida queda a la vista.
  useEffect(() => {
    const fila = pestanasRef.current;
    const elegida = fila?.querySelector('[aria-current]');
    if (elegida) fila.scrollLeft = elegida.offsetLeft - (fila.clientWidth - elegida.offsetWidth) / 2;
  }, [vistas.seccion]);

  const conCantidad = (texto, cantidad) => (cantidad > 0 ? `${texto} (${cantidad.toLocaleString('es-CL')})` : texto);
  const pestana = (clave, Icono, texto, alElegir) => (
    <button key={clave} type="button" className="tp-pestana" aria-current={vistas.seccion === clave ? 'page' : undefined} onClick={alElegir}>
      <Icono size={22} strokeWidth={1.8} aria-hidden="true" /> {texto}
    </button>
  );
  const chipMarca = (clave, texto, activa, alElegir) => (
    <button key={clave} type="button" className="tv-marca" aria-pressed={activa} onClick={alElegir}>{texto}</button>
  );

  return (
    <div className="container">
      <nav id="tienda-pestanas" className="tp-barra" aria-label="Secciones de la tienda">
        <div className="tp-pestanas" ref={pestanasRef}>
          {pestana('inicio', Home, 'Inicio', () => vistas.abrir(null))}
          {pestana('productos', Package, conCantidad('Productos', productos), vistas.abrirTodos)}
          {pestana('categorias', LayoutGrid, 'Categorías', () => vistas.abrir('categorias'))}
          {pestana('opiniones', Star, conCantidad('Opiniones', opiniones), () => vistas.abrir('opiniones'))}
          {pestana('informacion', Info, 'Información de la tienda', () => vistas.abrir('informacion'))}
          {pestana('politicas', FileText, 'Políticas', () => vistas.abrir('politicas'))}
          {pestana('preguntas', MessagesSquare, 'Preguntas', () => vistas.abrir('preguntas'))}
        </div>
      </nav>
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
