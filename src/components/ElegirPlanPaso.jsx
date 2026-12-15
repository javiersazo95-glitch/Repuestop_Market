import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { elegirPlanTiendaApi, getActivacionTiendaApi, getPlanesPublicosApi } from '../services/api';
import { elegirPlanTallerApi } from '../services/workshopApi';
import { montoCLP } from '../utils/activacionTienda';
import { beneficiosDelPlan, beneficiosDelPlanTaller, lanzamientoDe } from '../utils/planBeneficios';
import '../styles/activar-tienda.css';

/** Lo que se paga al comienzo si el plan trae rebaja de lanzamiento. */
export function precioLanzamiento(plan, planes) {
  const l = lanzamientoDe(plan, planes);
  if (!l) return null;
  const queda = Math.max(0, plan.mensualidad - l.descuento);
  const plazo = l.meses > 1 ? `Primeros ${l.meses} meses` : 'Primer mes';
  return `${plazo}: ${queda ? montoCLP(queda) : 'gratis'}`;
}

/**
 * Paso del registro, después de los documentos: dejar elegido el plan. No cobra ni pide tarjeta; se activa
 * cuando la cuenta queda aprobada. Si no hay planes que elegir, sigue de largo.
 */
export default function ElegirPlanPaso({ perfil, sellerId, actualCodigo, saltarSiElegido = false, onListo }) {
  const [planes, setPlanes] = useState(null);
  const [actual, setActual] = useState(null);
  const [ocupado, setOcupado] = useState('');
  const [error, setError] = useState('');
  const listo = useRef(onListo);
  listo.current = onListo;

  useEffect(() => {
    let vivo = true;
    const tienda = perfil === 'TIENDA';
    Promise.all([getPlanesPublicosApi(), tienda ? getActivacionTiendaApi(sellerId) : null])
      .then(([publicos, activacion]) => {
        if (!vivo) return;
        const lista = (Array.isArray(publicos) ? publicos : []).filter((p) => p.perfil === perfil && p.disponible)
          .sort((a, b) => a.mensualidad - b.mensualidad);
        if (!lista.length || (tienda && !activacion?.pendienteActivacion)) { listo.current(); return; }
        const llave = tienda ? 'rt_plan_elegido' : 'rt_plan_taller';
        const elegidoAntes = window.sessionStorage.getItem(llave);
        const mostrar = (marcado) => { setActual(marcado); setPlanes(lista); };
        // En el registro, quien ya eligió su plan en la página de planes no elige de nuevo (puede cambiarlo después).
        if (saltarSiElegido && lista.some((p) => p.codigo === elegidoAntes)) {
          (tienda ? elegirPlanTiendaApi(sellerId, elegidoAntes) : elegirPlanTallerApi(elegidoAntes))
            .then(() => { window.sessionStorage.removeItem(llave); if (vivo) listo.current(elegidoAntes); })
            .catch(() => { if (vivo) mostrar(elegidoAntes); });
          return;
        }
        mostrar(activacion?.plan?.codigo || actualCodigo || elegidoAntes);
      })
      .catch(() => { if (vivo) listo.current(); });
    return () => { vivo = false; };
  }, [perfil, sellerId, actualCodigo, saltarSiElegido]);

  const elegir = async (codigo) => {
    setOcupado(codigo);
    setError('');
    try {
      if (perfil === 'TIENDA') await elegirPlanTiendaApi(sellerId, codigo);
      else await elegirPlanTallerApi(codigo);
      listo.current(codigo);
    } catch (e) {
      setError(e?.message || 'No pudimos guardar tu plan. Intenta nuevamente.');
      setOcupado('');
    }
  };

  if (!planes) return <p className="at-plan-vacio"><Loader2 size={18} className="spin" /> Cargando planes…</p>;

  const cupo = planes.map((p) => lanzamientoDe(p, planes)).find(Boolean)?.cupo;
  const quienes = perfil === 'TIENDA' ? 'las primeras ' + cupo + ' tiendas de cada plan' : 'los primeros ' + cupo + ' talleres';

  return (
    <div className="at-activar at-paso-plan">
      <p className="at-paso-nota"><strong>Hoy no pagas nada.</strong> Activas el plan cuando aprobemos tus documentos.{cupo ? ` Descuento de lanzamiento para ${quienes}.` : ''}</p>
      <div className="at-planes">
        {planes.map((p) => {
          const incluye = perfil === 'TIENDA'
            ? beneficiosDelPlan(p.beneficios).filter((b) => !b.pronto).map((b) => b.texto)
            : beneficiosDelPlanTaller(p.beneficios);
          return (
            <section key={p.codigo} className={`at-planes-tarjeta${p.codigo === actual ? ' actual' : ''}`} aria-label={`Plan ${p.nombre}`}>
              <h3>{p.nombre}</h3>
              <p className="at-planes-precio"><strong>{montoCLP(p.mensualidad)}</strong> al mes</p>
              {precioLanzamiento(p, planes) && <p className="at-planes-lanzamiento">{precioLanzamiento(p, planes)}</p>}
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
