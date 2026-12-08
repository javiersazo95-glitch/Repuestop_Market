import React, { useState } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import { cambiarPlanTallerApi } from '../../services/workshopApi';
import { diasHasta, fechaLarga, montoCLP } from '../../utils/activacionTienda';
import { beneficiosDelPlanTaller } from '../../utils/planBeneficios';
import PlanPopup from '../PlanPopup';
import { usePlanesTaller } from './planesRegistro';

const detalle = (p) => `${p.servicios} servicios · ${p.fotos} fotos${p.aviso ? ' · aviso propio' : ''}`;

/** El primer mes rebajado, contando lo ya pagado; nulo si el plan se paga completo. */
function descuentoPrimerMes(p, total) {
  if (!(total < Number(p.mensualidad))) return null;
  return total > 0 ? `Primer mes ${montoCLP(total)} en vez de ${montoCLP(p.mensualidad)}` : 'Primer mes gratis';
}

// Beneficios que son una cantidad: al bajar no desaparecen, quedan en menos.
const CANTIDADES = [
  ['servicios.max', 'servicio', 'servicios'],
  ['fotos.max', 'foto', 'fotos'],
  ['marketing.publicaciones_mes', 'publicación en redes al mes', 'publicaciones en redes al mes'],
  ['marketing.reels_mes', 'reel al mes', 'reels al mes'],
];

/** Qué queda en menos y qué se deja de tener al pasar de un plan a otro. */
function diferencias(antes, despues) {
  const menos = [];
  const pierde = [];
  CANTIDADES.forEach(([clave, uno, varios]) => {
    const a = Number(antes[clave]) || 0;
    const d = Number(despues[clave]) || 0;
    if (d >= a) return;
    if (d > 0) menos.push(`${d} ${d === 1 ? uno : varios} en vez de ${a}`);
    else pierde.push(`${a} ${a === 1 ? uno : varios}`);
  });
  const sinCantidades = (b) => beneficiosDelPlanTaller(
    Object.fromEntries(Object.entries(b).filter(([clave]) => !CANTIDADES.some(([c]) => c === clave))));
  const quedan = sinCantidades(despues);
  return { menos, pierde: [...sinCantidades(antes).filter((texto) => !quedan.includes(texto)), ...pierde] };
}

/** Confirmación de una bajada: hasta cuándo sigue el plan actual y qué cambia ese día. */
function Bajada({ actual, nuevo, desde }) {
  const publicos = usePlanesTaller();
  const beneficios = (p) => publicos.find((x) => x.codigo === p.codigo)?.beneficios;
  const antes = beneficios(actual);
  const despues = beneficios(nuevo);
  const cambios = antes && despues ? diferencias(antes, despues) : null;
  const dias = desde ? diasHasta(desde) : 0;
  return (
    <div className="at-plan-explica">
      <p>
        {desde
          ? `Sigues en ${actual.nombre} ${dias === 1 ? '1 día' : `${dias} días`} más, hasta el ${fechaLarga(desde)}. Desde ese día pagas ${montoCLP(nuevo.mensualidad)} al mes.`
          : `Sigues en ${actual.nombre} hasta tu próximo cobro. Desde ese día pagas ${montoCLP(nuevo.mensualidad)} al mes.`}
      </p>
      {!cambios && <p>Lo que pase de {detalle(nuevo)} dejará de mostrarse.</p>}
      {cambios?.pierde.length > 0 && (
        <>
          <h4>Dejas de tener</h4>
          <ul className="at-plan-pierde">
            {cambios.pierde.map((texto) => <li key={texto}><X size={14} aria-hidden="true" /><span>{texto}</span></li>)}
          </ul>
        </>
      )}
      {cambios?.menos.length > 0 && (
        <>
          <h4>Te quedas con menos</h4>
          <ul className="at-plan-pierde">
            {cambios.menos.map((texto) => <li key={texto}><X size={14} aria-hidden="true" /><span>{texto}</span></li>)}
          </ul>
          <p>Lo que sobre no se borra: deja de mostrarse.</p>
        </>
      )}
    </div>
  );
}

/** Lo que incluye un plan; mientras no llegan los beneficios, sus topes. */
function incluidos(publicos, plan) {
  if (!plan) return [];
  const lista = beneficiosDelPlanTaller(publicos.find((x) => x.codigo === plan.codigo)?.beneficios);
  return lista.length ? lista : [detalle(plan)];
}

/** Cabecera de «Mi plan», igual que la de las tiendas: el plan a la vista, su precio y lo que incluye. */
export function PlanTallerCabecera({ titulo, nombre, plan, precio, estado, insignia, children }) {
  const lista = incluidos(usePlanesTaller(), plan);
  return (
    <header className="at-rev-cabecera at-plan-cabecera">
      <div className="at-plan-titulo">
        <h1>{titulo}</h1>
        {insignia}
      </div>
      <p className="at-plan-precio">{nombre && `Plan ${nombre} · `}{precio} al mes</p>
      {estado && <p role="status">{estado}</p>}
      {children}
      {lista.length > 0 && (
        <ul className="at-plan-incluye" aria-label="Lo que incluye tu plan">
          {lista.map((texto) => <li key={texto}><Check size={15} aria-hidden="true" />{texto}</li>)}
        </ul>
      )}
    </header>
  );
}

/** Las tarjetas del popup: el plan actual marcado y los demás con su botón. */
function Tarjetas({ planes, actual, marca, programado, descuento, onElegir }) {
  const publicos = usePlanesTaller();
  return (
    <div className="at-planes">
      {planes.map((p) => (
        <section key={p.codigo} className={`at-planes-tarjeta${p.codigo === actual ? ' actual' : ''}`} aria-label={`Plan ${p.nombre}`}>
          <h3>{p.nombre}</h3>
          <p className="at-planes-precio"><strong>{montoCLP(p.mensualidad)}</strong> al mes</p>
          {descuento?.(p) && <p className="at-planes-descuento">{descuento(p)}</p>}
          <ul>
            {incluidos(publicos, p).map((texto) => (
              <li key={texto}><Check size={14} aria-hidden="true" /><span>{texto}</span></li>
            ))}
          </ul>
          {p.codigo === actual ? <span className="at-planes-marca">{marca}</span>
            : p.codigo === programado ? <span className="at-planes-marca">Programado</span>
              : <button type="button" className="at-planes-elegir" onClick={() => onElegir(p)}>Elegir {p.nombre}</button>}
        </section>
      ))}
    </div>
  );
}

/** Antes de activar: elegir otro plan en el popup solo cambia el que se va a contratar. */
export function PlanTallerElegir({ planes, elegido, onElegir, deshabilitado }) {
  const [abierto, setAbierto] = useState(false);
  if (planes.length < 2) return null;
  return (
    <div className="at-plan-cambio">
      <button type="button" className="at-plan-boton" disabled={deshabilitado} onClick={() => setAbierto(true)}>Elegir otro plan</button>
      {abierto && (
        <PlanPopup titulo="Elige tu plan" ancho onCerrar={() => setAbierto(false)}>
          <Tarjetas planes={planes} actual={elegido} marca="Plan elegido"
            descuento={(p) => descuentoPrimerMes(p, Number(p.cobroHoy))}
            onElegir={(p) => { onElegir(p.codigo); setAbierto(false); }} />
        </PlanPopup>
      )}
    </div>
  );
}

/** Subir o bajar de plan con el plan ya activo. */
export function PlanTallerCambio({ datos, onCambiado }) {
  const [abierto, setAbierto] = useState(false);
  const [elegido, setElegido] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const planes = datos.planes || [];
  const actual = planes.find((p) => p.codigo === datos.planCodigo);
  const pendiente = planes.find((p) => p.codigo === datos.planPendiente);
  if (!actual || planes.length < 2 || !['PRUEBA', 'ACTIVA'].includes(datos.estadoSuscripcion)) return null;

  const cerrar = () => { setAbierto(false); setElegido(null); setError(''); };

  // En el primer mes, subir cobra solo la diferencia: el plan mayor queda con descuento.
  const pagado = (datos.cobros || []).filter((c) => c.estado === 'PAGADO').reduce((suma, c) => suma + Number(c.monto || 0), 0);
  const descuento = (p) => (datos.estadoSuscripcion === 'PRUEBA' && (p.sube || p.codigo === actual.codigo)
    ? descuentoPrimerMes(p, pagado + (p.sube ? Number(p.cobroHoy) : 0))
    : null);

  const cambiar = async (p) => {
    setOcupado(true);
    setError('');
    try {
      await cambiarPlanTallerApi({ planCodigo: p.codigo, cargoHoy: p.cobroHoy });
      cerrar();
      await onCambiado();
    } catch (err) {
      setError(err?.message || 'No pudimos cambiar tu plan.');
    }
    setOcupado(false);
  };

  // El mismo cálculo del backend: fin del periodo sin mensualidad o del último mes pagado.
  const proximoCobro = () => {
    if (datos.estadoSuscripcion === 'PRUEBA') return datos.primerCobro;
    const hasta = (datos.cobros || []).filter((c) => c.estado === 'PAGADO' && c.periodoHasta).map((c) => c.periodoHasta).sort().pop();
    if (!hasta) return null;
    const dia = new Date(`${hasta}T12:00:00`);
    dia.setDate(dia.getDate() + 1);
    return dia.toISOString().slice(0, 10);
  };
  const alerta = error && <p className="at-aviso at-aviso-error" role="alert">{error}</p>;

  return (
    <div className="at-plan-cambio">
      <button type="button" className="at-plan-boton" onClick={() => setAbierto(true)}>Cambiar de plan</button>
      {pendiente && (
        <div className="at-plan-pendiente" role="status">
          <span>El {fechaLarga(datos.planPendienteDesde)} pasas al plan {pendiente.nombre}.</span>
          <button type="button" disabled={ocupado} onClick={() => cambiar(actual)}>
            {ocupado && <Loader2 size={16} className="spin" />} Mantener {actual.nombre}
          </button>
        </div>
      )}
      {!abierto && alerta}
      {abierto && (
        <PlanPopup
          titulo={elegido ? `${elegido.sube ? 'Subir' : 'Bajar'} al plan ${elegido.nombre}` : 'Elige tu plan'}
          ancho={!elegido}
          bloqueado={ocupado}
          onCerrar={cerrar}
          pie={elegido && (
            <>
              <button type="button" className="btn-auth-secondary" disabled={ocupado} onClick={() => setElegido(null)}>Volver</button>
              <button type="button" className="btn-auth-primary" disabled={ocupado} onClick={() => cambiar(elegido)}>
                {ocupado && <Loader2 size={16} className="spin" />} {elegido.sube && elegido.cobroHoy > 0 ? `Pagar ${montoCLP(elegido.cobroHoy)}` : 'Confirmar'}
              </button>
            </>
          )}
        >
          {elegido
            ? (
              <>
                {elegido.sube
                  ? <p className="at-plan-explica">Hoy se cobran {montoCLP(elegido.cobroHoy)} y desde el próximo cobro {montoCLP(elegido.mensualidad)} al mes.</p>
                  : <Bajada actual={actual} nuevo={elegido} desde={proximoCobro()} />}
                {elegido.sube && descuento(elegido) && <p className="at-planes-descuento">{descuento(elegido)}.</p>}
              </>
            )
            : <Tarjetas planes={planes} actual={actual.codigo} marca="Tu plan" programado={pendiente?.codigo} descuento={descuento} onElegir={setElegido} />}
          {alerta}
        </PlanPopup>
      )}
    </div>
  );
}
