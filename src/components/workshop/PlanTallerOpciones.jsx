import React, { useState } from 'react';
import { CalendarClock, Check, Loader2, X } from 'lucide-react';
import { cambiarPlanTallerApi } from '../../services/workshopApi';
import { diasHasta, fechaLarga, montoCLP } from '../../utils/activacionTienda';
import { beneficiosDelPlanTaller } from '../../utils/planBeneficios';
import { Aviso, HojaVista } from '../vista';
import { usePlanesTaller } from './planesRegistro';

const detalle = (p) => `${p.servicios} servicios · ${p.fotos} fotos${p.aviso ? ' · aviso propio' : ''}`;

/** El primer mes rebajado, contando lo ya pagado; nulo si el plan se paga completo. */
function descuentoPrimerMes(p, total) {
  if (!(total < Number(p.mensualidad))) return null;
  return total > 0 ? `Primer mes ${montoCLP(total)} en vez de ${montoCLP(p.mensualidad)}` : 'Primer mes gratis';
}

// Beneficios que son una cantidad: entre planes no aparecen ni desaparecen, cambia cuántos son.
const CANTIDADES = [
  ['servicios.max', 'servicio', 'servicios'],
  ['fotos.max', 'foto', 'fotos'],
  ['marketing.publicaciones_mes', 'publicación en redes al mes', 'publicaciones en redes al mes'],
  ['marketing.reels_mes', 'reel al mes', 'reels al mes'],
];

/** Lo que el plan mayor tiene y el menor no: `solo` (beneficios propios) y `cantidades` (cuánto da cada uno). */
function diferencias(mayor, menor) {
  const solo = [];
  const cantidades = [];
  CANTIDADES.forEach(([clave, uno, varios]) => {
    const a = Number(mayor[clave]) || 0;
    const b = Number(menor[clave]) || 0;
    if (a <= b) return;
    if (b > 0) cantidades.push({ mayor: a, menor: b, uno, varios });
    else solo.push(`${a} ${a === 1 ? uno : varios}`);
  });
  const sinCantidades = (beneficios) => beneficiosDelPlanTaller(
    Object.fromEntries(Object.entries(beneficios).filter(([clave]) => !CANTIDADES.some(([c]) => c === clave))));
  const delMenor = sinCantidades(menor);
  return { solo: [...sinCantidades(mayor).filter((texto) => !delMenor.includes(texto)), ...solo], cantidades };
}

function Lista({ titulo, textos, sube }) {
  if (!textos.length) return null;
  const Icono = sube ? Check : X;
  return (
    <>
      <h4>{titulo}</h4>
      <ul className={`vg-incluye ${sube ? 'is-gana' : 'is-pierde'}`}>
        {textos.map((texto) => <li key={texto}><Icono size={17} aria-hidden="true" /> {texto}</li>)}
      </ul>
    </>
  );
}

/** Confirmación de un cambio: cuánto se paga, desde cuándo y qué se gana o se pierde. */
function Cambio({ actual, nuevo, desde, descuento }) {
  const publicos = usePlanesTaller();
  const beneficios = (p) => publicos.find((x) => x.codigo === p.codigo)?.beneficios;
  const antes = beneficios(actual);
  const despues = beneficios(nuevo);
  const { sube } = nuevo;
  const cambios = antes && despues ? diferencias(sube ? despues : antes, sube ? antes : despues) : null;
  const cantidades = (cambios?.cantidades || []).map(({ mayor, menor, uno, varios }) => {
    const [queda, habia] = sube ? [mayor, menor] : [menor, mayor];
    return `${queda} ${queda === 1 ? uno : varios} en vez de ${habia}`;
  });
  const dias = desde ? diasHasta(desde) : 0;
  const hasta = desde ? `${dias === 1 ? '1 día' : `${dias} días`} más, hasta el ${fechaLarga(desde)}` : 'hasta tu próximo cobro';
  return (
    <>
      <p className="vp-hoja-para">
        {sube
          ? `Hoy se cobran ${montoCLP(nuevo.cobroHoy)} y desde el próximo cobro ${montoCLP(nuevo.mensualidad)} al mes.`
          : `Sigues en ${actual.nombre} ${hasta}. Desde ese día pagas ${montoCLP(nuevo.mensualidad)} al mes.`}
      </p>
      {sube && descuento && <p className="vg-descuento">{descuento}.</p>}
      {!sube && !cambios && <p>Lo que pase de {detalle(nuevo)} dejará de mostrarse.</p>}
      <Lista titulo={sube ? 'Ganas' : 'Dejas de tener'} textos={cambios?.solo || []} sube={sube} />
      <Lista titulo={sube ? 'Y tienes más' : 'Te quedas con menos'} textos={cantidades} sube={sube} />
      {!sube && cantidades.length > 0 && <p>Lo que sobre no se borra: deja de mostrarse.</p>}
    </>
  );
}

/** Lo que incluye un plan; mientras no llegan los beneficios, sus topes. */
function incluidos(publicos, plan) {
  if (!plan) return [];
  const lista = beneficiosDelPlanTaller(publicos.find((x) => x.codigo === plan.codigo)?.beneficios);
  return lista.length ? lista : [detalle(plan)];
}

/** Lo primero de «Mi plan»: qué plan es, cuánto vale, cómo está y qué incluye. */
export function PlanTallerCabecera({ titulo, nombre, plan, precio, estado, insignia, children }) {
  const lista = incluidos(usePlanesTaller(), plan);
  return (
    <section className="vp-caja vg-plan" aria-label="Tu plan">
      <div className="vg-plan-arriba">
        <div>
          <h3>{titulo}</h3>
          {estado && <p role="status">{estado}</p>}
        </div>
        <div className="vg-plan-precio">
          {insignia}
          <p>{nombre && <small>Plan {nombre}</small>}<strong>{precio}</strong> al mes</p>
        </div>
      </div>
      {lista.length > 0 && (
        <ul className="vg-incluye is-gana is-columnas" aria-label="Lo que incluye tu plan">
          {lista.map((texto) => <li key={texto}><Check size={17} aria-hidden="true" /> {texto}</li>)}
        </ul>
      )}
      {children}
    </section>
  );
}

/** Los planes para elegir: el actual marcado y los demás con su botón. */
function Tarjetas({ planes, actual, marca, programado, descuento, onElegir }) {
  const publicos = usePlanesTaller();
  return (
    <div className="vg-planes">
      {planes.map((p) => (
        <section key={p.codigo} className={p.codigo === actual ? 'is-actual' : ''} aria-label={`Plan ${p.nombre}`}>
          <h4>{p.nombre}</h4>
          <p><strong>{montoCLP(p.mensualidad)}</strong> al mes</p>
          {descuento?.(p) && <p className="vg-descuento">{descuento(p)}</p>}
          <ul className="vg-incluye is-gana">
            {incluidos(publicos, p).map((texto) => <li key={texto}><Check size={17} aria-hidden="true" /> {texto}</li>)}
          </ul>
          {p.codigo === actual ? <b>{marca}</b>
            : p.codigo === programado ? <b>Programado</b>
              : <button type="button" className="vp-boton" onClick={() => onElegir(p)}>Elegir {p.nombre}</button>}
        </section>
      ))}
    </div>
  );
}

/** Antes de activar: elegir otro plan aquí solo cambia el que se va a contratar. */
export function PlanTallerElegir({ planes, elegido, onElegir, deshabilitado }) {
  const [abierto, setAbierto] = useState(false);
  if (planes.length < 2) return null;
  return (
    <div className="vp-ficha-acciones">
      <button type="button" className="vp-boton is-suave" disabled={deshabilitado} onClick={() => setAbierto(true)}>Elegir otro plan</button>
      {abierto && (
        <HojaVista titulo="Elige tu plan" ancha onCerrar={() => setAbierto(false)}>
          <Tarjetas planes={planes} actual={elegido} marca="Plan elegido"
            descuento={(p) => descuentoPrimerMes(p, Number(p.cobroHoy))}
            onElegir={(p) => { onElegir(p.codigo); setAbierto(false); }} />
        </HojaVista>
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
  const alerta = error && <Aviso tono="rojo">{error}</Aviso>;

  return (
    <>
      <button type="button" className="vp-boton is-suave" onClick={() => setAbierto(true)}>Cambiar de plan</button>
      {pendiente && (
        <div className="vg-plan-pendiente" role="status">
          <Aviso tono="ambar" icono={CalendarClock}
            accion={(
              <button type="button" className="vp-boton is-suave" disabled={ocupado} onClick={() => cambiar(actual)}>
                {ocupado && <Loader2 size={17} className="spin-icon" aria-hidden="true" />} Mantener {actual.nombre}
              </button>
            )}>
            El {fechaLarga(datos.planPendienteDesde)} pasas al plan {pendiente.nombre}.
          </Aviso>
        </div>
      )}
      {!abierto && alerta}
      {abierto && (
        <HojaVista
          titulo={elegido ? `${elegido.sube ? 'Subir' : 'Bajar'} al plan ${elegido.nombre}` : 'Elige tu plan'}
          ancha={!elegido}
          fijo={ocupado}
          onCerrar={cerrar}
          pie={elegido && (
            <>
              <button type="button" className="vp-boton is-suave" disabled={ocupado} onClick={() => setElegido(null)}>Volver</button>
              <button type="button" className="vp-boton" disabled={ocupado} onClick={() => cambiar(elegido)}>
                {ocupado && <Loader2 size={17} className="spin-icon" aria-hidden="true" />} {elegido.sube && elegido.cobroHoy > 0 ? `Pagar ${montoCLP(elegido.cobroHoy)}` : 'Confirmar'}
              </button>
            </>
          )}
        >
          {elegido
            ? <Cambio actual={actual} nuevo={elegido} desde={elegido.sube ? null : proximoCobro()} descuento={descuento(elegido)} />
            : <Tarjetas planes={planes} actual={actual.codigo} marca="Tu plan" programado={pendiente?.codigo} descuento={descuento} onElegir={setElegido} />}
          {alerta}
        </HojaVista>
      )}
    </>
  );
}
