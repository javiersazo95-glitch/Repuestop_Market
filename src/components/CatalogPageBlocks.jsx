import React from 'react';
import { Link } from 'react-router-dom';
import { CATALOG_PAGES } from '../data/catalogPages';
import '../styles/catalogo-paginas.css';

/**
 * Lo propio de una página fija de categoría o pieza (`src/data/catalogPages.js`): su texto y, en el
 * celular, su título. En escritorio el título va en la portada del catálogo.
 */
export function CatalogPageIntro({ page, conTitulo }) {
  return (
    <div className="cp-intro">
      {conTitulo && <h1>{page.h1.join(' ')}</h1>}
      <p>{page.intro}</p>
    </div>
  );
}

function Enlaces({ titulo, paginas }) {
  if (!paginas.length) return null;
  return (
    <div className="cp-grupo">
      <h2>{titulo}</h2>
      <ul>
        {paginas.map((page) => <li key={page.path}><Link to={page.path}>{page.nombre}</Link></li>)}
      </ul>
    </div>
  );
}

/**
 * Enlaces entre las páginas fijas. Son `<a>` reales: es el camino por el que Google llega desde el
 * catálogo a cada categoría y pieza (los exploradores de categorías usan botones, que no sigue).
 */
export function CatalogPageLinks({ page = null }) {
  const categorias = CATALOG_PAGES.filter((item) => !item.pieza);
  if (!page) {
    return (
      <nav className="cp-enlaces" aria-label="Repuestos por categoría y pieza">
        <Enlaces titulo="Repuestos por categoría" paginas={categorias} />
        <Enlaces titulo="Repuestos por pieza" paginas={CATALOG_PAGES.filter((item) => item.pieza)} />
      </nav>
    );
  }
  const familia = CATALOG_PAGES.filter((item) => item.categoria === page.categoria && item.path !== page.path);
  return (
    <nav className="cp-enlaces" aria-label="Más repuestos por categoría y pieza">
      <Enlaces titulo={page.pieza ? `Más de ${page.categoriaNombre}` : `Piezas de ${page.categoriaNombre}`} paginas={familia} />
      <Enlaces titulo="Otras categorías" paginas={categorias.filter((item) => item.categoria !== page.categoria)} />
    </nav>
  );
}
