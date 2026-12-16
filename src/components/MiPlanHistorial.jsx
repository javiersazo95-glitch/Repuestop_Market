import React, { useState } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, FileText, History } from 'lucide-react';
import { Aviso, Estado, Ficha, HojaVista, Vacio } from './vista';

const POR_PAGINA = 5;

/** «Historial de pagos»: un botón que abre los cobros en una ventana. */
export default function MiPlanHistorial({ historial, onVerDocumento, abriendoDocumento, error }) {
  const [abierto, setAbierto] = useState(false);
  const [pagina, setPagina] = useState(0);
  const paginas = Math.max(1, Math.ceil(historial.length / POR_PAGINA));
  const paginaActual = Math.min(pagina, paginas - 1);
  const visibles = historial.slice(paginaActual * POR_PAGINA, (paginaActual + 1) * POR_PAGINA);

  return (
    <>
      <button type="button" className="vp-boton is-suave" onClick={() => { setPagina(0); setAbierto(true); }}>
        <History size={17} aria-hidden="true" /> Historial de pagos
      </button>
      {abierto && (
        <HojaVista titulo="Historial de pagos" bajada="Los cobros de tu plan." icono={<span className="vd-icono"><History size={22} aria-hidden="true" /></span>} onCerrar={() => setAbierto(false)}>
          {historial.length === 0 && <Vacio icono={History} titulo="Todavía no tienes cobros." />}
          <div className="vp-lista">
            {visibles.map((c) => (
              <Ficha
                key={c.clave}
                titulo={c.concepto}
                datos={[c.fecha, c.documento]}
                precio={c.monto}
                estado={<Estado tono={c.estado === 'Pagado' ? 'verde' : c.estado === 'Sin pagar' ? 'rojo' : 'gris'}>{c.estado}</Estado>}
                acciones={c.documento && (
                  <button type="button" className="vp-enlace" onClick={() => onVerDocumento(c.id)} disabled={abriendoDocumento === c.id}>
                    <FileText size={16} aria-hidden="true" /> {abriendoDocumento === c.id ? 'Abriendo…' : 'Ver documento'}
                  </button>
                )}
              />
            ))}
          </div>
          {paginas > 1 && (
            <nav className="vd-paginas" aria-label="Páginas de cobros">
              <button type="button" className="vp-boton is-suave" aria-label="Cobros más nuevos" disabled={paginaActual === 0} onClick={() => setPagina(paginaActual - 1)}><ChevronLeft size={18} aria-hidden="true" /></button>
              <span>{paginaActual + 1} de {paginas}</span>
              <button type="button" className="vp-boton is-suave" aria-label="Cobros anteriores" disabled={paginaActual === paginas - 1} onClick={() => setPagina(paginaActual + 1)}><ChevronRight size={18} aria-hidden="true" /></button>
            </nav>
          )}
          {error && <Aviso tono="rojo" icono={AlertCircle}>{error}</Aviso>}
        </HojaVista>
      )}
    </>
  );
}
