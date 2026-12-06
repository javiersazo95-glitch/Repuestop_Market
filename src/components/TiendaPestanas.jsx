import React, { useEffect, useRef } from 'react';
import '../styles/tienda-vistas.css';

/** Marcas de vehiculo con pestaña propia; el resto queda en «Más marcas». */
const MARCAS_A_LA_VISTA = 3;

export default function TiendaPestanas({ vistas, children }) {
  const principales = vistas.marcas.slice(0, MARCAS_A_LA_VISTA);
  const resto = vistas.marcas.slice(MARCAS_A_LA_VISTA).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const marcaActiva = vistas.enCatalogo ? vistas.marcaElegida : '';
  const enResto = resto.some((marca) => String(marca.id) === marcaActiva);
  const enTodos = vistas.enCatalogo && !marcaActiva;
  const pestanasRef = useRef(null);

  // En el celular las pestañas se deslizan: la elegida queda a la vista.
  useEffect(() => {
    const fila = pestanasRef.current;
    const elegida = fila?.querySelector('[aria-current], .tv-mas.activa');
    if (elegida) fila.scrollLeft = elegida.offsetLeft - (fila.clientWidth - elegida.offsetWidth) / 2;
  }, [vistas.enCatalogo, marcaActiva, vistas.marcas.length]);

  const pestana = (clave, texto, activa, alElegir) => (
    <button key={clave} type="button" className="tv-pestana" aria-current={activa ? 'page' : undefined} onClick={alElegir}>
      {texto}
    </button>
  );

  return (
    <div className="container">
      <nav id="tienda-pestanas" className="tv-barra" aria-label="Secciones de la tienda">
        <div className="tv-pestanas" ref={pestanasRef}>
          {pestana('inicio', 'Inicio', !vistas.enCatalogo, () => vistas.abrir(null))}
          {principales.map((marca) => pestana(marca.id, marca.nombre, String(marca.id) === marcaActiva, () => vistas.abrirMarca(marca)))}
          {resto.length > 0 && (
            <select className={`tv-mas ${enResto ? 'activa' : ''}`} aria-label="Más marcas de vehículo" value={enResto ? marcaActiva : ''}
              onChange={(e) => {
                const marca = resto.find((m) => String(m.id) === e.target.value);
                if (marca) vistas.abrirMarca(marca);
              }}>
              <option value="">Más marcas</option>
              {/* Sin conteo: al filtrar se suman los repuestos universales y el numero no calzaria. */}
              {resto.map((marca) => <option key={marca.id} value={marca.id}>{marca.nombre}</option>)}
            </select>
          )}
          {pestana('todos', 'Todos los repuestos', enTodos, vistas.abrirTodos)}
        </div>
        {children}
      </nav>
    </div>
  );
}
