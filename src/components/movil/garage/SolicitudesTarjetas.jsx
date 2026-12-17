import React, { useState } from 'react';
import { aceptarSolicitudTraspaso, HORAS_PERMISO, rechazarSolicitudTraspaso } from '../../../services/garageApi';
import { fechaCompletaLabel, nombreVehiculo, venceEnLabel } from '../../../utils/garage/garage';
import { useRenovar } from '../../garage/Solicitudes';
import VehicleBrandLogo from '../../VehicleBrandLogo';
import { Boton, Confirmar, Estado, Ico, Txt } from '../ui';
import { FotoLibre, Rostro } from './piezasLlave';

const DURACIONES = [['24 horas', HORAS_PERMISO.DIA], ['7 días', HORAS_PERMISO.SEMANA], ['30 días', HORAS_PERMISO.MES]];
export const duracionLabel = (horas) => DURACIONES.find(([, h]) => h === horas)?.[0] ?? `${horas} horas`;
const autoDe = (s) => ({ carroceria: s.carroceria, color: s.color, imagenUrl: s.vehiculoImagenUrl });

/**
 * Responder una entrega de vehículo: aceptarla mueve el auto, así que primero se confirma. `confirmacion` se dibuja una vez.
 * `ocupada` es la clave de la que se está respondiendo.
 */
export function useResponder(alResponder) {
  const renovar = useRenovar();
  const [ocupada, setOcupada] = useState(null);
  const [error, setError] = useState('');
  const [porEntregar, setPorEntregar] = useState(null);
  /** Corre una respuesta de a una; devuelve si resultó. */
  const responder = async (clave, fn) => {
    if (ocupada) return false;
    setOcupada(clave);
    setError('');
    try { await fn(); return true; } catch (e) { setError(e?.message || 'No pudimos responder la solicitud.'); return false; } finally { setOcupada(null); }
  };
  const responderEntrega = async (s, acepta) => {
    const bien = await responder(`t${s.id}`, () => (acepta ? aceptarSolicitudTraspaso : rechazarSolicitudTraspaso)(s.id));
    setPorEntregar(null);
    if (bien) { alResponder?.(acepta, s); setTimeout(renovar, 60); }
  };
  const confirmacion = porEntregar && <Confirmar peligro icono="swap-horizontal" titulo="Entregar el vehículo" texto={`${porEntregar.patente} pasará al Garage de ${porEntregar.nombre} con su historial y saldrá del tuyo. No se puede deshacer.`} confirmar="Entregar" ocupado={Boolean(ocupada)} onCerrar={() => setPorEntregar(null)} onConfirmar={() => responderEntrega(porEntregar, true)} />;
  return { ocupada, error, setError, responder, responderEntrega, entregar: setPorEntregar, confirmacion, renovar };
}

/** Por cuánto tiempo se da el acceso al aceptar una solicitud. */
export function Duracion({ horas, onElegir }) {
  return (
    <div className="al-duracion">
      <Txt v="h3" as="h3"><Ico n="time-outline" s={24} c="var(--p)" /> Tiempo de acceso</Txt>
      <div role="group" aria-label="Tiempo de acceso">{DURACIONES.map(([texto, h]) => <button key={h} type="button" aria-pressed={h === horas} onClick={() => onElegir(h)}><Txt v="strong">{texto}</Txt></button>)}</div>
      <Txt v="caption" c="muted" as="p">Si aceptas, verá la ficha y el historial durante ese tiempo. Puedes quitar el acceso en la Llave digital.</Txt>
    </div>
  );
}

/** Mi vehículo en una solicitud: foto, marca y la placa con sus pernos. */
function MiVehiculo({ s }) {
  return <div className="al-mio"><FotoLibre auto={autoDe(s)} ancho="min(180px, 33vw)" /><hr /><div><span>{s.marca && <VehicleBrandLogo brand={s.marca} />}<Txt v="strong" l={2}>{nombreVehiculo(s.marca, s.modelo, 'Vehículo')}</Txt></span><Txt v="h3" as="b" className="al-patente">{s.patente}</Txt></div></div>;
}

/** Una solicitud de acceso por responder: quién pide, cuál de mis vehículos, por cuánto tiempo y la respuesta. */
export function TarjetaAcceso({ solicitud: s, horas, onElegirHoras, enviando, ocupado, onPerfil, onAceptar, onRechazar }) {
  return (
    <article className="al-carta al-solicitud es-viva">
      <header className="al-cinta"><Ico n="key" s={24} c="var(--p)" /><div><Txt v="h3" c="primary" as="h3">Solicitud de acceso</Txt><Txt v="caption" c="muted" as="p">Pedida el {fechaCompletaLabel(s.fecha)}</Txt></div></header>
      <button type="button" className="al-persona" aria-label={`Ver el perfil de ${s.nombre}`} onClick={onPerfil}><Rostro src={s.imagenUrl} nombre={s.nombre} s={60} /><i /><span><Txt v="h3" as="strong">{s.nombre}</Txt><Txt v="caption" c="muted">Quiere ver tu {nombreVehiculo(s.marca, s.modelo)} · {s.patente}</Txt><Txt v="strong" c="primary">Ver perfil</Txt></span></button>
      <MiVehiculo s={s} />
      <Duracion horas={horas} onElegir={onElegirHoras} />
      <div className="al-mitades"><Boton tipo="borde" alto="lg" disabled={ocupado} onClick={onRechazar}>Rechazar</Boton><Boton alto="lg" cargando={enviando} disabled={ocupado} onClick={onAceptar}>Aceptar</Boton></div>
    </article>
  );
}

const ENTREGA = { PENDIENTE: ['Por responder', 'amber', 'time'], ACEPTADA: ['Entregado', 'green', 'checkmark-circle'], RECHAZADA: ['Rechazada', 'red', 'close-circle'], VENCIDA: ['Sin respuesta', 'neutral', 'help-circle'] };

/** Alguien ingresó el código de entrega de uno de mis vehículos: acepto o rechazo. */
export function TarjetaEntrega({ solicitud: s, enviando, ocupado, onAceptar, onRechazar }) {
  const pendiente = s.estado === 'PENDIENTE';
  const [texto, tono, icono] = ENTREGA[s.estado] || ENTREGA.VENCIDA;
  return (
    <article className="al-carta al-solicitud">
      <header className={`al-cinta ${pendiente ? '' : 'es-resuelta'}`}><Ico n="swap-horizontal" s={24} c="var(--p)" /><div><Txt v="h3" c="primary" as="h3">Solicitud de recibir vehículo</Txt><Txt v="caption" c="muted" as="p">Pedida el {fechaCompletaLabel(s.fecha)}</Txt></div>{!pendiente && <Estado tono={tono} icono={icono} chico>{texto}</Estado>}</header>
      <div className="al-persona"><Rostro src={s.imagenUrl} nombre={s.nombre} s={52} /><span><Txt v="strong">{s.nombre}</Txt><Txt v="caption" c="muted">{pendiente ? 'Ingresó el código de entrega de tu vehículo.' : 'Ingresó el código de entrega.'}</Txt></span></div>
      <div className="al-mio"><FotoLibre auto={autoDe(s)} ancho={110} /><hr /><div className="es-junto"><Txt v="strong" l={2}>{nombreVehiculo(s.marca, s.modelo, 'Vehículo')}</Txt>{s.anio && <Txt v="caption" c="muted">Año {s.anio}</Txt>}<Txt v="strong" c="primary" className="al-placa es-fina">{s.patente}</Txt></div></div>
      {pendiente ? (
        <>
          <Txt v="caption" c="muted" as="p">Si aceptas, el vehículo pasa al Garage de quien lo pidió con su historial, y sale del tuyo. Tus notas, tu PIN y tus accesos no se traspasan. Si no reconoces a esta persona, recházala.</Txt>
          <div className="al-mitades"><Boton tipo="borde" alto="lg" disabled={ocupado} onClick={onRechazar}>Rechazar</Boton><Boton alto="lg" cargando={enviando} disabled={ocupado} onClick={onAceptar}>Aceptar</Boton></div>
        </>
      ) : s.respondidaAt && <Txt v="caption" c="muted" as="p">Respondida el {fechaCompletaLabel(s.respondidaAt)}</Txt>}
    </article>
  );
}

/** En qué quedó una solicitud: [título, tono, icono, nota, fechas]. */
function resumen(s) {
  if (s.estado === 'RECHAZADA') return ['Rechazada', 'red', 'close-circle', 'No tuvo acceso', [['Pedida el', s.fecha], ['Rechazada el', s.respondidaAt]]];
  if (s.estado !== 'ACEPTADA') return ['Sin respuesta', 'neutral', 'help-circle', 'No tuvo acceso', [['Pedida el', s.fecha]]];
  const desde = ['Acceso desde', s.respondidaAt];
  if (s.accesoEstado === 'VIGENTE') return ['Acceso vigente', 'green', 'checkmark-circle', s.accesoHasta && venceEnLabel(s.accesoHasta), [desde, ['Hasta', s.accesoHasta]]];
  if (s.accesoEstado === 'QUITADO') return ['Acceso quitado', 'amber', 'remove-circle', null, [desde, ['Quitado el', s.accesoHasta]]];
  if (s.accesoEstado === 'VENCIDO') return ['Acceso vencido', 'neutral', 'time', null, [desde, ['Venció el', s.accesoHasta]]];
  return ['Acceso terminado', 'neutral', 'time', null, [desde, ['Hasta', s.accesoHasta]]];
}

/** Una solicitud ya resuelta: en qué quedó, cuál vehículo, quién lo pidió y desde y hasta cuándo. */
export function TarjetaResuelta({ solicitud: s, onPerfil }) {
  const [titulo, tono, icono, nota, fechas] = resumen(s);
  const persona = <><Rostro src={s.imagenUrl} nombre={s.nombre} /><Txt v="strong" l={1}>{s.nombre}</Txt></>;
  return (
    <article className="al-carta al-solicitud">
      <header className={`al-resultado ap-estado es-${tono}`}><Ico n={icono} s={20} /><Txt v="strong" as="h3">{titulo}</Txt>{nota && <Txt v="label">{nota}</Txt>}</header>
      <MiVehiculo s={s} />
      {onPerfil ? <button type="button" className="al-persona es-chica" aria-label={`Ver el perfil de ${s.nombre}`} onClick={onPerfil}>{persona}<Txt v="label" c="primary">Ver perfil</Txt><Ico n="chevron-forward" s={16} c="var(--p)" /></button> : <div className="al-persona es-chica">{persona}</div>}
      <dl className="al-fechas">{fechas.map(([rotulo, fecha]) => <div key={rotulo}><Txt v="caption" c="muted" as="dt">{rotulo}</Txt><Txt v="label" as="dd">{fecha ? fechaCompletaLabel(fecha) : 'Sin dato'}</Txt></div>)}</dl>
    </article>
  );
}
