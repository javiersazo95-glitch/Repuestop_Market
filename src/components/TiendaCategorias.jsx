import React from 'react';
import { ChevronRight, LayoutGrid } from 'lucide-react';
import { findCategoryBySlugOrName, useCategories } from '../data/categories';
import '../styles/tienda-perfil.css';

const A_LA_VISTA = 7;

/** Las categorias con repuestos en la tienda, con foto: las principales en «Inicio» y todas en su pestaña. */
export default function TiendaCategorias({ categorias, onElegir, onVerTodas }) {
  const catalogo = useCategories();
  const enInicio = Boolean(onVerTodas);
  if (!categorias.length) {
    return enInicio ? null : <section className="tp-tarjeta"><h2>Categorías</h2><p>La tienda aún no tiene repuestos publicados.</p></section>;
  }

  return (
    <section className="tp-tarjeta" aria-label="Categorías de la tienda">
      <header className="tp-titulo">
        <h2><LayoutGrid size={22} aria-hidden="true" /> {enInicio ? 'Categorías destacadas' : 'Todas las categorías'}</h2>
        {enInicio && <button type="button" onClick={onVerTodas}>Ver todas las categorías <ChevronRight size={16} aria-hidden="true" /></button>}
      </header>
      <div className={`tp-categorias ${enInicio ? '' : 'is-todas'}`}>
        {(enInicio ? categorias.slice(0, A_LA_VISTA) : categorias).map((categoria) => {
          const conocida = findCategoryBySlugOrName(catalogo, categoria);
          const foto = catalogo.CATEGORY_VISUALS[conocida?.id]?.image || '/category-parts/catalogo-general-v1.png';
          return (
            <button key={categoria.id} type="button" onClick={() => onElegir(categoria)}>
              <img src={foto} alt="" loading="lazy" />
              <strong>{categoria.nombre}</strong>
              {!enInicio && <small>{categoria.productos.toLocaleString('es-CL')} {categoria.productos === 1 ? 'repuesto' : 'repuestos'}</small>}
            </button>
          );
        })}
      </div>
    </section>
  );
}
