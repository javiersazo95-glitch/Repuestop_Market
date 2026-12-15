import React, { useEffect, useState } from 'react';
import { Check, Clock, Loader2 } from 'lucide-react';
import { elegirPlanTiendaApi, getPlanesPublicosApi } from '../services/api';
import { montoCLP } from '../utils/activacionTienda';
import { beneficiosDelPlan } from '../utils/planBeneficios';

/**
 * Antes de pagar, la tienda ve todos los planes y aún puede cambiar el que contrata: el elegido marcado, los
 * que se venden con su botón y los demás como «Pronto».
 */
export default function ElegirPlanActivacion({ datos, sellerId, onCambio, onCambiando, deshabilitado }) {
  const [planes, setPlanes] = useState([]);
  const [ocupado, setOcupado] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let vivo = true;
    getPlanesPublicosApi()
      .then((r) => { if (vivo) setPlanes((Array.isArray(r) ? r : []).filter((p) => p.perfil === 'TIENDA')); })
      .catch(() => {});
    return () => { vivo = false; };
  }, []);

  if (!planes.length) return null;

  const elegir = async (codigo) => {
    // La tarjeta se marca ya; si el servidor no acepta, vuelve sola al plan que había.
    setOcupado(codigo);
    onCambiando?.(true);
    setError('');
    try {
      await elegirPlanTiendaApi(sellerId, codigo);
      await onCambio?.();
    } catch (e) {
      setError(e?.message || 'No pudimos cambiar el plan. Intenta nuevamente.');
    } finally {
      setOcupado('');
      onCambiando?.(false);
    }
  };

  return (
    <div className="at-act-planes">
      <div className="at-planes">
        {planes.map((p) => {
          const elegido = p.codigo === (ocupado || datos.plan.codigo);
          return (
            <section key={p.codigo} className={`at-planes-tarjeta${elegido ? ' actual' : ''}`} aria-label={`Plan ${p.nombre}`}>
              <h3>{p.nombre}</h3>
              <p className="at-planes-precio"><strong>{montoCLP(p.mensualidad)}</strong> al mes</p>
              <ul>
                {beneficiosDelPlan(p.beneficios).map(({ texto, pronto }) => (
                  <li key={texto} className={pronto ? 'pronto' : undefined}>
                    {pronto ? <Clock size={14} aria-hidden="true" /> : <Check size={14} aria-hidden="true" />}
                    <span>{texto}{pronto && ' · Pronto'}</span>
                  </li>
                ))}
              </ul>
              {elegido ? (
                <span className="at-planes-marca">{ocupado && <Loader2 size={16} className="spin" />} Plan elegido</span>
              )
                : !p.disponible ? <span className="at-planes-marca apagada">Pronto</span>
                  : (
                    <button type="button" className="at-planes-elegir" disabled={Boolean(ocupado) || deshabilitado} onClick={() => elegir(p.codigo)}>
                      Elegir {p.nombre}
                    </button>
                  )}
            </section>
          );
        })}
      </div>
      {error && <p className="at-aviso at-aviso-error" role="alert">{error}</p>}
    </div>
  );
}
