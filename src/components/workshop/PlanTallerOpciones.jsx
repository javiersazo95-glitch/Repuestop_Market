import React, { useState } from 'react';
import { cambiarPlanTallerApi } from '../../services/workshopApi';
import { fechaLarga, montoCLP } from '../../utils/activacionTienda';

const detalle = (p) => `${p.servicios} servicios · ${p.fotos} fotos${p.aviso ? ' · aviso propio' : ''}`;

/** Elegir plan antes de activar. Los topes y montos vienen del backend. */
export function PlanTallerElegir({ planes, elegido, onElegir, deshabilitado }) {
  return (
    <fieldset className="at-plan-caja" disabled={deshabilitado}>
      <legend><strong>Elige tu plan</strong></legend>
      {planes.map((p) => (
        <label key={p.codigo} className="at-acepto">
          <input type="radio" name="plan-taller" checked={elegido === p.codigo} onChange={() => onElegir(p.codigo)} />
          <span><strong>{p.nombre} · {montoCLP(p.mensualidad)} al mes</strong><br /><small>{detalle(p)}</small></span>
        </label>
      ))}
    </fieldset>
  );
}

/** Subir o bajar de plan con el plan ya activo. */
export function PlanTallerCambio({ datos, onCambiado }) {
  const [ocupado, setOcupado] = useState('');
  const [error, setError] = useState('');
  const planes = datos.planes || [];
  const actual = planes.find((p) => p.codigo === datos.planCodigo);
  const pendiente = planes.find((p) => p.codigo === datos.planPendiente);
  if (!actual || planes.length < 2 || !['PRUEBA', 'ACTIVA'].includes(datos.estadoSuscripcion)) return null;

  const cambiar = async (p, pregunta) => {
    if (pregunta && !window.confirm(pregunta)) return;
    setOcupado(p.codigo);
    setError('');
    try {
      await cambiarPlanTallerApi({ planCodigo: p.codigo, cargoHoy: p.cobroHoy });
      await onCambiado();
    } catch (err) {
      setError(err?.message || 'No pudimos cambiar tu plan.');
    }
    setOcupado('');
  };

  const pregunta = (p) => (p.sube
    ? `Subes a ${p.nombre}: hoy se cobran ${montoCLP(p.cobroHoy)} y desde el próximo cobro ${montoCLP(p.mensualidad)} al mes.`
    : `Bajas a ${p.nombre} (${montoCLP(p.mensualidad)}) desde tu próximo cobro. Lo que pase de ${detalle(p)} dejará de mostrarse.`);

  return (
    <section className="at-plan-caja">
      <h2>Cambiar de plan</h2>
      {pendiente && (
        <p role="status">
          Pasas a {pendiente.nombre} el {fechaLarga(datos.planPendienteDesde)}.{' '}
          <button type="button" className="at-enlace" disabled={Boolean(ocupado)} onClick={() => cambiar(actual)}>Mantener {actual.nombre}</button>
        </p>
      )}
      <dl className="at-plan-datos">
        {planes.filter((p) => p.codigo !== actual.codigo && p.codigo !== datos.planPendiente).map((p) => (
          <div key={p.codigo}>
            <dt>{p.nombre} · {montoCLP(p.mensualidad)}<br /><small>{detalle(p)}</small></dt>
            <dd>
              <button type="button" className="at-enlace" disabled={Boolean(ocupado)} onClick={() => cambiar(p, pregunta(p))}>
                {ocupado === p.codigo ? 'Cambiando…' : p.sube ? 'Subir' : 'Bajar'}
              </button>
            </dd>
          </div>
        ))}
      </dl>
      {error && <p className="at-aviso at-aviso-error" role="alert">{error}</p>}
    </section>
  );
}
