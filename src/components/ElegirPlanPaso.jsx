import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { getPlanesPublicosApi } from '../services/api';
import { elegirPlanTallerApi } from '../services/workshopApi';
import { montoCLP } from '../utils/activacionTienda';
import { usePerfilPlanes } from '../hooks/usePerfilPlanes';
import { lanzamientoDe } from '../utils/planBeneficios';
import { loQueSuma } from '../utils/planesPerfil';
import '../styles/activar-tienda.css';

/** El plan que dejó elegido en «Planes y precios». */
const LLAVE = 'rt_plan_taller';

/** Lo que se paga al comienzo si el plan trae rebaja de lanzamiento. */
function precioLanzamiento(plan) {
  const l = lanzamientoDe(plan);
  if (!l) return null;
  const queda = Math.max(0, plan.mensualidad - l.descuento);
  const plazo = l.meses > 1 ? `Primeros ${l.meses} meses` : 'Primer mes';
  return `${plazo}: ${queda ? montoCLP(queda) : 'gratis'}`;
}

/**
 * Paso del registro del taller, después de los documentos: dejar elegido el plan. No cobra ni pide tarjeta; se activa
 * cuando la cuenta queda aprobada. El Gratis no se guarda: es donde queda quien no elige. Si no hay planes que elegir, sigue de largo.
 */
export default function ElegirPlanPaso({ actualCodigo, saltarSiElegido = false, onListo }) {
  const [planes, setPlanes] = useState(null);
  const [actual, setActual] = useState(null);
  const [ocupado, setOcupado] = useState('');
  const [error, setError] = useState('');
  const perfil = usePerfilPlanes('talleres');
  const listo = useRef(onListo);
  listo.current = onListo;

  useEffect(() => {
    let vivo = true;
    getPlanesPublicosApi()
      .then((publicos) => {
        if (!vivo) return;
        const lista = (Array.isArray(publicos) ? publicos : []).filter((p) => p.perfil === 'TALLER' && p.disponible)
          .sort((a, b) => a.mensualidad - b.mensualidad);
        if (!lista.length) { listo.current(); return; }
        const elegidoAntes = window.sessionStorage.getItem(LLAVE);
        const mostrar = (marcado) => { setActual(marcado); setPlanes(lista); };
        // En el registro, quien ya eligió su plan en la página de planes no elige de nuevo (puede cambiarlo después).
        const guardado = lista.find((p) => p.codigo === elegidoAntes);
        if (saltarSiElegido && guardado && !guardado.mensualidad) { window.sessionStorage.removeItem(LLAVE); listo.current(); return; }
        if (saltarSiElegido && guardado) {
          elegirPlanTallerApi(elegidoAntes)
            .then(() => { window.sessionStorage.removeItem(LLAVE); if (vivo) listo.current(elegidoAntes); })
            .catch(() => { if (vivo) mostrar(elegidoAntes); });
          return;
        }
        mostrar(actualCodigo || elegidoAntes);
      })
      .catch(() => { if (vivo) listo.current(); });
    return () => { vivo = false; };
  }, [actualCodigo, saltarSiElegido]);

  const elegir = async ({ codigo, mensualidad }) => {
    if (!mensualidad) { listo.current(); return; }
    setOcupado(codigo);
    setError('');
    try {
      await elegirPlanTallerApi(codigo);
      listo.current(codigo);
    } catch (e) {
      setError(e?.message || 'No pudimos guardar tu plan. Intenta nuevamente.');
      setOcupado('');
    }
  };

  if (!planes) return <p className="at-plan-vacio"><Loader2 size={18} className="spin" /> Cargando planes…</p>;

  const cupo = planes.map((p) => lanzamientoDe(p)).find(Boolean)?.cupo;

  return (
    <div className="at-activar at-paso-plan">
      <p className="at-paso-nota"><strong>Hoy no pagas nada.</strong> Activas el plan cuando aprobemos tus documentos.{cupo ? ` Descuento de lanzamiento para los primeros ${cupo} talleres.` : ''}</p>
      <div className="at-planes">
        {planes.map((p) => {
          const anterior = planes[planes.indexOf(p) - 1];
          return (
            <section key={p.codigo} className={`at-planes-tarjeta${p.codigo === actual ? ' actual' : ''}`} aria-label={`Plan ${p.nombre}`}>
              <h3>{p.nombre}</h3>
              <p className="at-planes-precio"><strong>{montoCLP(p.mensualidad)}</strong> {p.mensualidad ? 'al mes' : 'sin mensualidad'}</p>
              {precioLanzamiento(p) && <p className="at-planes-lanzamiento">{precioLanzamiento(p)}</p>}
              {anterior && <p><b>Todo lo del plan anterior, y además:</b></p>}
              <ul>
                {loQueSuma(perfil, p.codigo).map((texto) => <li key={texto}><Check size={14} aria-hidden="true" /><span>{texto}</span></li>)}
              </ul>
              <button type="button" className="at-planes-elegir" disabled={Boolean(ocupado)} onClick={() => elegir(p)}>
                {ocupado === p.codigo && <Loader2 size={16} className="spin" />} {p.mensualidad ? `Elegir ${p.nombre}` : 'Partir gratis'}
              </button>
            </section>
          );
        })}
      </div>
      {error && (
        <p className="at-aviso at-aviso-error" role="alert">
          {error}{' '}
          <button type="button" className="at-enlace" onClick={() => listo.current()}>Decidir después</button>
        </p>
      )}
    </div>
  );
}
