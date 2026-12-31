import React, { useState } from 'react';
import { CalendarClock, Check, Loader2, X } from 'lucide-react';
import { cambiarPlanTallerApi } from '../../services/workshopApi';
import { diasHasta, fechaLarga, montoCLP, proximoCobroTaller } from '../../utils/activacionTienda';
import { diferenciasEntre, loQueIncluye } from '../../utils/planesPerfil';
import { Aviso, HojaVista } from '../vista';
import { usePlanesTaller } from './planesRegistro';

/** El primer mes rebajado, contando lo ya pagado; nulo si el plan se paga completo. */
function descuentoPrimerMes(p, total) {
  if (!(total < Number(p.mensualidad))) return null;
  return total > 0 ? `Primer mes ${montoCLP(total)} en vez de ${montoCLP(p.mensualidad)}` : 'Primer mes gratis';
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
  const { perfil } = usePlanesTaller();
  const { sube } = nuevo;
  const cambios = diferenciasEntre(perfil, (sube ? nuevo : actual).codigo, (sube ? actual : nuevo).codigo);
  const cantidades = cambios.cantidades.map(({ mayor, menor }) => `${sube ? mayor : menor} (hoy: ${sube ? menor : mayor})`);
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
      <Lista titulo={sube ? 'Ganas' : 'Dejas de tener'} textos={cambios.solo} sube={sube} />
      <Lista titulo={sube ? 'Y tienes más' : 'Te quedas con menos'} textos={cantidades} sube={sube} />
      {!sube && cantidades.length > 0 && <p>Lo que sobre no se borra: deja de mostrarse.</p>}
    </>
  );
}

/** Lo que incluye un plan, de la misma tabla de «Planes y precios». */
const incluidos = ({ perfil }, plan) => loQueIncluye(perfil, plan?.codigo);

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
  const deTaller = usePlanesTaller();
  return (
    <div className="vg-planes">
      {planes.map((p) => (
        <section key={p.codigo} className={p.codigo === actual ? 'is-actual' : ''} aria-label={`Plan ${p.nombre}`}>
          <h4>{p.nombre}</h4>
          <p><strong>{montoCLP(p.mensualidad)}</strong> al mes</p>
          {descuento?.(p) && <p className="vg-descuento">{descuento(p)}</p>}
          <ul className="vg-incluye is-gana">
            {incluidos(deTaller, p).map((texto) => <li key={texto}><Check size={17} aria-hidden="true" /> {texto}</li>)}
          </ul>
          {p.codigo === actual ? <b>{marca}</b>
            : p.codigo === programado ? <b>Programado</b>
              : <button type="button" className="vp-boton" onClick={() => onElegir(p)}>Elegir {p.nombre}</button>}
        </section>
      ))}
    </div>
  );
}

/** Subir o bajar de plan con el plan ya activo. `pedido`: el que tocó en «Planes y precios»; se abre ya elegido. */
export function PlanTallerCambio({ datos, pedido, onCambiado }) {
  const inicial = (datos.planes || []).find((p) => p.codigo === pedido && p.codigo !== datos.planCodigo) || null;
  const [abierto, setAbierto] = useState(Boolean(inicial));
  const [elegido, setElegido] = useState(inicial);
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
  const proximoCobro = () => proximoCobroTaller(datos);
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
