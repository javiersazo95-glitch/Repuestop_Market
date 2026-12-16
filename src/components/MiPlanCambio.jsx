import React, { useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { cambiarPlanTiendaApi } from '../services/api';
import { fechaLarga, montoCLP } from '../utils/activacionTienda';
import { explicarCambio } from '../utils/cambioPlan';
import { PlanesTienda } from './MiPlanPartes';
import { Aviso, HojaVista } from './vista';

/**
 * «Cambiar de plan», más el aviso de un cambio ya programado. La ventana muestra
 * todos los planes: el actual marcado, los que se venden con su botón y los demás como «Pronto». El botón solo
 * aparece si hay otro plan a la venta. Subir rige al momento y cobra ese día la diferencia (en los meses sin
 * mensualidad, además cada mes); bajar rige desde el próximo cobro. Sin prorrateo.
 */
export default function MiPlanCambio({ datos, planes, sellerId, onCambio }) {
  const [abierto, setAbierto] = useState(false);
  const [elegido, setElegido] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const pendiente = datos.planPendiente;
  const actual = datos.plan?.codigo;

  const posicion = (codigo) => planes.findIndex((p) => p.codigo === codigo);
  const hayOtro = planes.some((p) => p.disponible && p.codigo !== actual);
  if (!pendiente && !datos.descuentoHasta && !hayOtro) return null;

  const cerrar = () => { setAbierto(false); setElegido(null); setError(''); };

  const cargoDe = (codigo) => Number(datos.cargosPorCambio?.[codigo] || 0);

  const confirmar = async (codigo) => {
    setOcupado(true);
    setError('');
    try {
      await cambiarPlanTiendaApi(sellerId, codigo, cargoDe(codigo) || undefined);
      cerrar();
      await onCambio?.();
    } catch (e) {
      setError(e?.message || 'No pudimos cambiar tu plan. Intenta nuevamente.');
    } finally {
      setOcupado(false);
    }
  };

  const sube = elegido ? posicion(elegido.codigo) > posicion(actual) : false;
  const cargo = sube ? cargoDe(elegido.codigo) : 0;
  const base = planes.find((p) => p.codigo === 'BASICO')?.mensualidad;
  const explicacion = elegido && explicarCambio({ datos, destino: elegido, base, sube, cargo });
  const alerta = error && <Aviso tono="rojo" icono={AlertCircle}>{error}</Aviso>;

  return (
    <div className="vd-cambio">
      {hayOtro && <button type="button" className="vp-boton" onClick={() => setAbierto(true)}>Cambiar de plan</button>}
      {datos.descuentoHasta && <p>Descuento de lanzamiento hasta el {fechaLarga(datos.descuentoHasta)}.</p>}
      {pendiente && (
        <div className="vd-cambio-pendiente" role="status">
          <span>El {fechaLarga(pendiente.desde)} pasas al plan {pendiente.nombre}.</span>
          <button type="button" className="vp-boton is-suave" disabled={ocupado} onClick={() => confirmar(actual)}>
            {ocupado && <Loader2 size={16} className="spin-icon" aria-hidden="true" />} Mantener {datos.plan.nombre}
          </button>
        </div>
      )}
      {!abierto && alerta}
      {abierto && (
        <HojaVista
          titulo={elegido ? `${sube ? 'Subir' : 'Bajar'} al plan ${elegido.nombre}` : 'Elige tu plan'}
          ancha
          className="vd-hoja-planes"
          fijo={ocupado}
          onCerrar={cerrar}
          pie={elegido && (
            <>
              <button type="button" className="vp-boton is-suave" disabled={ocupado} onClick={() => setElegido(null)}>Volver</button>
              <button type="button" className="vp-boton" disabled={ocupado} onClick={() => confirmar(elegido.codigo)}>
                {ocupado && <Loader2 size={16} className="spin-icon" aria-hidden="true" />} {cargo ? `Pagar ${montoCLP(cargo)}` : 'Confirmar'}
              </button>
            </>
          )}
        >
          {!elegido && (
            <PlanesTienda
              planes={planes}
              actual={actual}
              marcaDe={(p) => (p.codigo === actual ? 'Tu plan' : pendiente?.nombre === p.nombre && 'Programado')}
              onElegir={setElegido}
            />
          )}
          {elegido && (
            <>
              <p className="vp-hoja-para">{explicacion.intro}</p>
              <dl className="vp-cuentas">
                {explicacion.filas.map(([cuando, cuanto]) => (
                  <div key={cuando}><dt>{cuando}</dt><dd>{cuanto}</dd></div>
                ))}
              </dl>
              {cargo > 0 && datos.tarjetaUltimos4 && (
                <p>Se cobra a tu {datos.tarjetaTipo === 'AmericanExpress' ? 'Amex' : datos.tarjetaTipo || 'tarjeta'} •••• {datos.tarjetaUltimos4}.</p>
              )}
            </>
          )}
          {alerta}
        </HojaVista>
      )}
    </div>
  );
}
