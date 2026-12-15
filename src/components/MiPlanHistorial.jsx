import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, History } from 'lucide-react';
import PlanPopup from './PlanPopup';

const POR_PAGINA = 5;

/** «Historial de pagos»: un botón que abre los cobros en un popup. */
export default function MiPlanHistorial({ historial, onVerDocumento, abriendoDocumento, error }) {
  const [abierto, setAbierto] = useState(false);
  const [pagina, setPagina] = useState(0);
  const paginas = Math.max(1, Math.ceil(historial.length / POR_PAGINA));
  const paginaActual = Math.min(pagina, paginas - 1);
  const visibles = historial.slice(paginaActual * POR_PAGINA, (paginaActual + 1) * POR_PAGINA);

  return (
    <>
      <button type="button" className="at-plan-historial-boton" onClick={() => { setPagina(0); setAbierto(true); }}>
        <History size={16} aria-hidden="true" /> Historial de pagos
      </button>
      {abierto && (
        <PlanPopup titulo="Historial de pagos" ancho onCerrar={() => setAbierto(false)}>
          {historial.length === 0 && <p className="at-plan-vacio">Todavía no tienes cobros.</p>}
          {historial.length > 0 && (
            <ul className="at-plan-historial">
              {visibles.map((c) => (
                <li key={c.clave}>
                  <strong>{c.concepto}</strong>
                  <strong className="at-cobro-monto">{c.monto}</strong>
                  <span className="at-cobro-fecha">{c.fecha}</span>
                  <span className={`at-plan-estado ${c.estado === 'Pagado' ? 'pagado' : c.estado === 'Sin pagar' ? 'impago' : ''}`}>{c.estado}</span>
                  {c.documento && (
                    <span className="at-cobro-documento">
                      {c.documento}{' '}
                      <button type="button" className="at-enlace" onClick={() => onVerDocumento(c.id)} disabled={abriendoDocumento === c.id}>
                        {abriendoDocumento === c.id ? 'Abriendo…' : 'Ver'}
                      </button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
          {paginas > 1 && (
            <nav className="at-plan-paginas" aria-label="Páginas de cobros">
              <button type="button" aria-label="Cobros más nuevos" disabled={paginaActual === 0} onClick={() => setPagina(paginaActual - 1)}>
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
              <span>{paginaActual + 1} de {paginas}</span>
              <button type="button" aria-label="Cobros anteriores" disabled={paginaActual === paginas - 1} onClick={() => setPagina(paginaActual + 1)}>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </nav>
          )}
          {error && <p className="at-aviso at-aviso-error" role="alert">{error}</p>}
        </PlanPopup>
      )}
    </>
  );
}
