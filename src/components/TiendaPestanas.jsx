import React, { useEffect, useRef } from 'react';
import { Home, Image, Info, Package, Star } from 'lucide-react';
import '../styles/tienda-vistas.css';

/** Marcas de vehiculo a la vista dentro de «Productos»; el resto queda en «Más marcas». */
const MARCAS_A_LA_VISTA = 4;

export default function TiendaPestanas({ vistas, onOpiniones, children }) {
  const principales = vistas.marcas.slice(0, MARCAS_A_LA_VISTA);
  const resto = vistas.marcas.slice(MARCAS_A_LA_VISTA).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const marcaActiva = vistas.enCatalogo ? vistas.marcaElegida : '';
  const enResto = resto.some((marca) => String(marca.id) === marcaActiva);
  const pestanasRef = useRef(null);

  // En el celular las pestañas se deslizan: la elegida queda a la vista.
  useEffect(() => {
    const fila = pestanasRef.current;
    const elegida = fila?.querySelector('[aria-current]');
    if (elegida) fila.scrollLeft = elegida.offsetLeft - (fila.clientWidth - elegida.offsetWidth) / 2;
  }, [vistas.seccion]);

  const pestana = (clave, Icono, texto, alElegir) => (
    <button key={clave} type="button" className="tv-pestana" aria-current={vistas.seccion === clave ? 'page' : undefined} onClick={alElegir}>
      <Icono size={17} aria-hidden="true" /> {texto}
    </button>
  );
  const chipMarca = (clave, texto, activa, alElegir) => (
    <button key={clave} type="button" className="tv-marca" aria-pressed={activa} onClick={alElegir}>{texto}</button>
  );

  return (
    <div className="container">
      <nav id="tienda-pestanas" className="tv-barra" aria-label="Secciones de la tienda">
        <div className="tv-pestanas" ref={pestanasRef}>
          {pestana('resumen', Home, 'Resumen', () => vistas.abrir(null))}
          {pestana('productos', Package, 'Productos', vistas.abrirTodos)}
          {pestana('galeria', Image, 'Galería', () => vistas.abrir('galeria'))}
          {/* Las opiniones se leen en su ventana, sin salir de la seccion. */}
          {pestana('opiniones', Star, 'Opiniones', onOpiniones)}
          {pestana('informacion', Info, 'Información', () => vistas.abrir('informacion'))}
        </div>
        {children}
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
