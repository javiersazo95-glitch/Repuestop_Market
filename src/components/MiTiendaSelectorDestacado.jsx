import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, Package, X } from 'lucide-react';
import { getSellerInventoryApi, getSellerInventoryCategoriesApi } from '../services/api';
import { adaptProduct } from '../services/adapters';
import { formatCLP } from '../utils/partAssistant';
import { elegisteDe, porcentajeRebaja } from '../utils/promociones';
import { MAX_SEARCH_LENGTH } from '../utils/inputLimits';
import PrecioOfertaCampo from './PrecioOfertaCampo';

const POR_PAGINA = 8;

function resumen(producto) {
  const partes = [];
  if (producto.skuProveedor) partes.push(`SKU ${producto.skuProveedor}`);
  partes.push(producto.soloCotizacion ? 'A cotizar' : formatCLP(producto.precio));
  partes.push(producto.stock > 0 ? `${producto.stock} en stock` : 'Sin stock');
  return partes.join(' · ');
}

/**
 * Buscador del inventario propio, de a pocos resultados: sirve igual con 10 que con 3.000 repuestos.
 * Con `conOferta` pregunta el precio de oferta antes de agregar: `onElegir(dto, precioOferta)`.
 */
export default function MiTiendaSelectorDestacado({ sellerId, elegidos, maximo, conOferta = false, onElegir, onCerrar }) {
  const [preguntando, setPreguntando] = useState(null);
  const [oferta, setOferta] = useState(null);
  const [texto, setTexto] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [categorias, setCategorias] = useState([]);
  const [pagina, setPagina] = useState(0);
  const [filas, setFilas] = useState([]);
  const [quedan, setQuedan] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getSellerInventoryCategoriesApi(sellerId)
      .then((lista) => setCategorias(Array.isArray(lista) ? lista : []))
      .catch(() => undefined);
  }, [sellerId]);

  useEffect(() => {
    const alPresionar = (evento) => { if (evento.key === 'Escape') onCerrar(); };
    document.addEventListener('keydown', alPresionar);
    return () => document.removeEventListener('keydown', alPresionar);
  }, [onCerrar]);

  useEffect(() => {
    const control = new AbortController();
    setCargando(true);
    const espera = setTimeout(() => {
      getSellerInventoryApi(sellerId, {
        page: pagina, size: POR_PAGINA, texto: texto.trim() || undefined,
        categoriaId: categoriaId || undefined, signal: control.signal,
      })
        .then((respuesta) => {
          const lista = respuesta?.content || [];
          setFilas((actual) => (pagina === 0 ? lista : [...actual, ...lista]));
          setQuedan(respuesta?.last === undefined ? lista.length === POR_PAGINA : !respuesta.last);
          setError('');
          setCargando(false);
        })
        .catch((err) => {
          if (control.signal.aborted) return;
          setError(err?.message || 'No pudimos buscar en tu inventario.');
          setCargando(false);
        });
    }, 300);
    return () => { clearTimeout(espera); control.abort(); };
  }, [sellerId, texto, categoriaId, pagina]);

  // Los pausados no se ofrecen.
  const publicados = filas.filter((p) => p.activo !== false);

  return createPortal(
    <div className="pt-fondo" onClick={onCerrar}>
      <div className="pt-selector" role="dialog" aria-modal="true" aria-label="Elegir repuesto" onClick={(e) => e.stopPropagation()}>
        <header>
          <h3>{conOferta ? elegisteDe(elegidos.length, maximo) : `Elegir repuesto (${elegidos.length} de ${maximo})`}</h3>
          <button type="button" className="pt-cerrar" onClick={onCerrar} aria-label="Cerrar"><X size={20} /></button>
        </header>
        <div className="pt-filtros">
          <input type="search" autoFocus value={texto} onChange={(e) => { setTexto(e.target.value); setPagina(0); }}
            maxLength={MAX_SEARCH_LENGTH} aria-label="Buscar por nombre o SKU" placeholder="Buscar por nombre o SKU" />
          <select value={categoriaId} onChange={(e) => { setCategoriaId(e.target.value); setPagina(0); }} aria-label="Categoría">
            <option value="">Todas las categorías</option>
            {categorias.map((c) => (
              <option key={c.categoriaId} value={c.categoriaId}>{c.categoriaNombre} ({c.total})</option>
            ))}
          </select>
        </div>
        <ul className="pt-resultados">
          {publicados.map((dto) => {
            const producto = adaptProduct(dto);
            const yaEsta = elegidos.includes(dto.id);
            const impedida = yaEsta ? 'Ya está'
              : elegidos.length >= maximo ? 'Máximo'
                : conOferta && producto.soloCotizacion ? 'Sin precio'
                  : conOferta && dto.precioOferta ? 'Ya en oferta' : '';
            const valida = porcentajeRebaja(producto.precio, oferta) > 0;
            const agregar = () => { onElegir(dto, oferta); setPreguntando(null); };
            return (
              <li key={dto.id} className={preguntando === dto.id && !yaEsta ? 'con-pregunta' : ''}>
                <div className="pt-miniatura">
                  {producto.imagen ? <img src={producto.imagen} alt="" loading="lazy" /> : <Package size={18} aria-hidden="true" />}
                </div>
                <div className="pt-resumen">
                  <span className="pt-nombre">{producto.titulo}</span>
                  <span className="pt-dato">{resumen(producto)}</span>
                </div>
                {preguntando === dto.id && !yaEsta ? (
                  <form className="pt-pregunta" onSubmit={(e) => { e.preventDefault(); if (valida) agregar(); }}>
                    <span>¿Cuál es el precio con oferta?</span>
                    <PrecioOfertaCampo autoFocus atajos precio={producto.precio} valor={oferta} onCambio={setOferta}
                      etiqueta={`Precio con oferta de ${producto.titulo}`} />
                    <button type="submit" className="pt-boton principal" disabled={!valida}>Agregar</button>
                  </form>
                ) : (
                  <button type="button" className="pt-boton" disabled={Boolean(impedida)}
                    onClick={() => { if (conOferta) { setOferta(null); setPreguntando(dto.id); } else onElegir(dto); }}>
                    {impedida || 'Agregar'}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {error && <p className="pt-mensaje error" role="alert">{error}</p>}
        {cargando && <p className="pt-estado"><Loader2 size={18} className="spin" /> Buscando…</p>}
        {!cargando && !error && publicados.length === 0 && <p className="pt-estado">No hay repuestos publicados que coincidan.</p>}
        <footer>
          {quedan && !error && (
            <button type="button" className="pt-boton" disabled={cargando} onClick={() => setPagina((n) => n + 1)}>Ver más</button>
          )}
          <button type="button" className="pt-boton principal" onClick={onCerrar}>Listo</button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
