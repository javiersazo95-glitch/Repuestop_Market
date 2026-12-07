import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { cambiarPlanTiendaApi, getPlanesPublicosApi } from '../services/api';
import { fechaLarga, montoCLP } from '../utils/activacionTienda';

/** Planes de tienda que hoy se venden, en el orden en que se muestran (de menor a mayor). */
function planesParaCambiar(planes) {
  return (Array.isArray(planes) ? planes : []).filter((p) => p.perfil === 'TIENDA' && p.disponible);
}

/**
 * Subir o bajar de plan desde «Mi plan». Solo aparece si hay otro plan a la venta. Subir rige al momento
 * y bajar desde el próximo cobro; el precio nuevo siempre desde el próximo cobro, sin prorrateo.
 */
export default function MiPlanCambio({ datos, sellerId, onCambio }) {
  const [planes, setPlanes] = useState([]);
  const [abierto, setAbierto] = useState(false);
  const [elegido, setElegido] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const pendiente = datos.planPendiente;
  const actual = datos.plan?.codigo;

  useEffect(() => {
    let vivo = true;
    getPlanesPublicosApi().then((r) => { if (vivo) setPlanes(planesParaCambiar(r)); }).catch(() => {});
    return () => { vivo = false; };
  }, []);

  const posicion = (codigo) => planes.findIndex((p) => p.codigo === codigo);
  const otros = planes.filter((p) => p.codigo !== actual);
  if (!pendiente && otros.length === 0) return null;

  const confirmar = async (codigo) => {
    setOcupado(true);
    setError('');
    try {
      await cambiarPlanTiendaApi(sellerId, codigo);
      setElegido(null);
      setAbierto(false);
      await onCambio?.();
    } catch (e) {
      setError(e?.message || 'No pudimos cambiar tu plan. Intenta nuevamente.');
    } finally {
      setOcupado(false);
    }
  };

  const sube = elegido ? posicion(elegido.codigo) > posicion(actual) : false;

  return (
    <div className="at-plan-cambio">
      {datos.descuentoHasta && (
        <p className="at-plan-nota">Descuento de lanzamiento hasta el {fechaLarga(datos.descuentoHasta)}.</p>
      )}
      {pendiente && (
        <p className="at-plan-nota" role="status">
          Pasarás al plan {pendiente.nombre} el {fechaLarga(pendiente.desde)}.{' '}
          <button type="button" className="at-enlace" disabled={ocupado} onClick={() => confirmar(actual)}>
            Mantener {datos.plan.nombre}
          </button>
        </p>
      )}
      {!abierto && otros.length > 0 && (
        <button type="button" className="at-enlace at-plan-cambiar" onClick={() => setAbierto(true)}>Cambiar de plan</button>
      )}
      {abierto && !elegido && (
        <ul className="at-plan-opciones">
          {otros.map((p) => (
            <li key={p.codigo}>
              <span>{p.nombre} <strong>{montoCLP(p.mensualidad)}</strong>/mes</span>
              <button type="button" className="at-enlace" onClick={() => setElegido(p)}>
                {posicion(p.codigo) > posicion(actual) ? 'Subir' : 'Bajar'}
              </button>
            </li>
          ))}
          <li><button type="button" className="at-enlace" onClick={() => setAbierto(false)}>Cerrar</button></li>
        </ul>
      )}
      {elegido && (
        <div className="at-plan-confirmar">
          <p>
            {sube
              ? `Pasas al plan ${elegido.nombre} desde hoy. ${montoCLP(elegido.mensualidad)}/mes desde tu próximo cobro.`
              : `Mantienes el plan ${datos.plan.nombre} hasta tu próximo cobro; después ${elegido.nombre}, a ${montoCLP(elegido.mensualidad)}/mes.`}
          </p>
          <button type="button" className="at-boton at-boton-principal" disabled={ocupado} onClick={() => confirmar(elegido.codigo)}>
            {ocupado ? <Loader2 size={16} className="spin" /> : null} Confirmar
          </button>{' '}
          <button type="button" className="at-enlace" disabled={ocupado} onClick={() => setElegido(null)}>Volver</button>
        </div>
      )}
      {error && <p className="at-aviso at-aviso-error" role="alert">{error}</p>}
    </div>
  );
}
