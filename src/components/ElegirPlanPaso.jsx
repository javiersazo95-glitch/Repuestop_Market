import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { elegirPlanTiendaApi, getActivacionTiendaApi, getPlanesPublicosApi } from '../services/api';
import { elegirPlanTallerApi } from '../services/workshopApi';
import { montoCLP } from '../utils/activacionTienda';
import { beneficiosDelPlan, beneficiosDelPlanTaller } from '../utils/planBeneficios';
import '../styles/activar-tienda.css';

/** Lo que se paga al comienzo si el plan de taller trae descuento de lanzamiento. */
function precioLanzamiento({ lanzamiento, mensualidad }) {
  if (!lanzamiento?.monto) return null;
  const queda = Math.max(0, mensualidad - lanzamiento.monto);
  const plazo = lanzamiento.meses > 1 ? `Primeros ${lanzamiento.meses} meses` : 'Primer mes';
  return `${plazo}: ${queda ? montoCLP(queda) : 'gratis'}`;
}

/**
 * Paso del registro, después de los documentos: dejar elegido el plan. No cobra ni pide tarjeta; se activa
 * cuando la cuenta queda aprobada. Si no hay planes que elegir, sigue de largo.
 */
export default function ElegirPlanPaso({ perfil, sellerId, actualCodigo, onListo }) {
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
        setActual(activacion?.plan?.codigo || actualCodigo || null);
        setPlanes(lista);
      })
      .catch(() => { if (vivo) listo.current(); });
    return () => { vivo = false; };
  }, [perfil, sellerId, actualCodigo]);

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

  const cupo = perfil === 'TALLER' ? planes.find((p) => p.lanzamiento?.monto)?.lanzamiento.cupo : null;

  return (
    <div className="at-activar at-paso-plan">
      <p className="at-paso-nota"><strong>Hoy no pagas nada.</strong> Activas el plan cuando aprobemos tus documentos.{cupo ? ` Descuento de lanzamiento para los primeros ${cupo} talleres.` : ''}</p>
      <div className="at-planes">
        {planes.map((p) => {
          const incluye = perfil === 'TIENDA'
            ? beneficiosDelPlan(p.beneficios).filter((b) => !b.pronto).map((b) => b.texto)
            : beneficiosDelPlanTaller(p.beneficios);
          return (
            <section key={p.codigo} className={`at-planes-tarjeta${p.codigo === actual ? ' actual' : ''}`} aria-label={`Plan ${p.nombre}`}>
              <h3>{p.nombre}</h3>
              <p className="at-planes-precio"><strong>{montoCLP(p.mensualidad)}</strong> al mes</p>
              {perfil === 'TALLER' && precioLanzamiento(p) && <p className="at-planes-lanzamiento">{precioLanzamiento(p)}</p>}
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
