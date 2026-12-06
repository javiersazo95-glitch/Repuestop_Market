import React, { useEffect, useState } from 'react';
import { elegirPlanTiendaApi, getPlanesPublicosApi } from '../services/api';
import { montoCLP } from '../utils/activacionTienda';

/**
 * Antes de pagar, la tienda aún puede cambiar el plan que contrata. Solo aparece si hay más de un plan a la
 * venta; con uno solo no hay nada que elegir.
 */
export default function ElegirPlanActivacion({ datos, sellerId, onCambio, deshabilitado }) {
  const [planes, setPlanes] = useState([]);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let vivo = true;
    getPlanesPublicosApi()
      .then((r) => { if (vivo) setPlanes((Array.isArray(r) ? r : []).filter((p) => p.perfil === 'TIENDA' && p.disponible)); })
      .catch(() => {});
    return () => { vivo = false; };
  }, []);

  if (planes.length < 2) return null;

  const elegir = async (codigo) => {
    if (codigo === datos.plan.codigo) return;
    setOcupado(true);
    setError('');
    try {
      await elegirPlanTiendaApi(sellerId, codigo);
      await onCambio?.();
    } catch (e) {
      setError(e?.message || 'No pudimos cambiar el plan. Intenta nuevamente.');
    } finally {
      setOcupado(false);
    }
  };

  return (
    <fieldset className="at-plan-elegir" disabled={ocupado || deshabilitado}>
      <legend>Plan</legend>
      {planes.map((p) => (
        <label key={p.codigo}>
          <input type="radio" name="plan" checked={p.codigo === datos.plan.codigo} onChange={() => elegir(p.codigo)} />
          {p.nombre} <strong>{montoCLP(p.mensualidad)}</strong>/mes
        </label>
      ))}
      {error && <p className="at-aviso at-aviso-error" role="alert">{error}</p>}
    </fieldset>
  );
}
