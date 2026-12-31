import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { getPlanesPublicosApi } from '../services/api';
import { elegirPlanTallerApi } from '../services/workshopApi';
import { montoCLP } from '../utils/activacionTienda';
import { beneficiosDelPlanTaller, lanzamientoDe } from '../utils/planBeneficios';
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
 * cuando la cuenta queda aprobada. Si no hay planes que elegir, sigue de largo.
 */
export default function ElegirPlanPaso({ actualCodigo, saltarSiElegido = false, onListo }) {
  const [planes, setPlanes] = useState(null);
  const [actual, setActual] = useState(null);
  const [ocupado, setOcupado] = useState('');
  const [error, setError] = useState('');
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
        if (saltarSiElegido && lista.some((p) => p.codigo === elegidoAntes)) {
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

  const elegir = async (codigo) => {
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
          const incluye = beneficiosDelPlanTaller(p.beneficios);
          return (
            <section key={p.codigo} className={`at-planes-tarjeta${p.codigo === actual ? ' actual' : ''}`} aria-label={`Plan ${p.nombre}`}>
              <h3>{p.nombre}</h3>
              <p className="at-planes-precio"><strong>{montoCLP(p.mensualidad)}</strong> al mes</p>
              {precioLanzamiento(p) && <p className="at-planes-lanzamiento">{precioLanzamiento(p)}</p>}
              <ul>
                {incluye.map((texto) => <li key={texto}><Check size={14} aria-hidden="true" /><span>{texto}</span></li>)}
              </ul>
              <button type="button" className="at-planes-elegir" disabled={Boolean(ocupado)} onClick={() => elegir(p.codigo)}>
                {ocupado === p.codigo && <Loader2 size={16} className="spin" />} Elegir {p.nombre}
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
