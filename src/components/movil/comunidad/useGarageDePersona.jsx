import React, { useState } from 'react';
import { nombreVehiculo, viaConsultaLabel } from '../../../utils/garage/garage';
import { useGarageDe, useVisitarGarage } from '../../comunidad/GarageDePersona';
import FotoAuto from '../../garage/FotoAuto';
import ConsultasGarage from '../../planes/ConsultasGarage';
import { Boton, Campo, Cargando, Estado, Fallo, Hoja, Ico, Txt, Vacio } from '../ui';
import { Cara } from './piezas';

const acceso = (v) => (v.via && v.patente ? ['green', 'checkmark-circle', viaConsultaLabel(v.via)] : v.solicitud === 'EN_REVISION' ? ['blue', 'time', 'En revisión'] : v.solicitud === 'RECHAZADA' ? ['red', 'close-circle', 'Solicitud rechazada'] : ['neutral', 'lock-closed', v.requierePin ? 'Cerrado · abre con PIN' : 'Cerrado · pide permiso']);

function Fila({ v, cargando, disabled, onElegir }) {
  const [tono, icono, texto] = acceso(v);
  return (
    <li><button type="button" className="ac-vehiculo" aria-busy={cargando || undefined} disabled={disabled} onClick={onElegir}>
      <FotoAuto auto={v} />
      <span>
        <Txt v="strong" l={2}>{nombreVehiculo(v.marca, v.modelo, 'Vehículo')}</Txt>
        <Txt v="caption" c="muted" l={2}>{[v.anio, v.version, v.combustible].filter(Boolean).join(' · ')}</Txt>
        {v.patente ? <Txt v="label" c="primary" className="ac-placa">{v.patente}</Txt> : <Txt v="caption" c="muted">Patente oculta</Txt>}
        <Estado chico tono={tono} icono={icono}>{texto}</Estado>
      </span>
      {cargando ? <span className="ap-giro" aria-label="Abriendo" /> : <Ico n="chevron-forward" s={20} c="var(--marino)" />}
    </button></li>
  );
}

/** Este Garage está cerrado: pedir acceso o abrirlo con su PIN. */
function Cerrado({ v, antes, pedir, abrir, onCerrar }) {
  const [pin, setPin] = useState('');
  const enRevision = v.solicitud === 'EN_REVISION';
  const rechazada = v.solicitud === 'RECHAZADA';
  const nombre = v.patente || [nombreVehiculo(v.marca, v.modelo, ''), v.anio].filter(Boolean).join(' ') || 'este vehículo';
  const error = pedir.error || abrir.error;
  return (
    <Hoja titulo="Este Garage está cerrado" icono={<Ico n="lock-closed" s={32} c="var(--p)" />} className="ac-ventana ac-cerrado" fijo={pedir.isPending || abrir.isPending} onCerrar={onCerrar}>
      <Txt c="muted" as="p" centro>{enRevision ? `Ya pediste acceso al Garage de ${nombre}. Te avisaremos si el dueño lo acepta.` : rechazada ? `El dueño de ${nombre} rechazó tu solicitud. Podrás volver a pedirla en unos días.` : `El dueño de ${nombre} no lo dejó abierto. ¿Quieres solicitarle acceso?`}</Txt>
      {error && <Txt v="caption" c="error" as="p" centro role="alert">{error.message}</Txt>}
      {!enRevision && !rechazada && <Boton ancho cargando={pedir.isPending} onClick={() => pedir.mutate(v)}>Solicitar acceso</Boton>}
      {v.requierePin && (
        <form onSubmit={(e) => { e.preventDefault(); if (pin.length >= 4) antes(v, () => abrir.mutate({ v, pin })); }}>
          <Campo etiqueta="PIN que te dio el dueño"><input type="password" inputMode="numeric" autoComplete="off" maxLength={6} placeholder="4 a 6 dígitos" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} /></Campo>
          <Boton type="submit" tipo="borde" ancho cargando={abrir.isPending} disabled={pin.length < 4}>Abrir con PIN</Boton>
        </form>
      )}
      <Boton tipo={enRevision || rechazada ? 'primario' : 'plano'} ancho onClick={onCerrar}>{enRevision || rechazada ? 'Entendido' : 'Ahora no'}</Boton>
    </Hoja>
  );
}

/**
 * Entrar al Garage de alguien desde su perfil. Con varios vehículos se elige en una ventana (`viendo`, que va en la dirección: al volver de la
 * visita sigue abierta); con uno se entra de inmediato. Lo cerrado se pide o se abre con su PIN.
 */
export default function useGarageDePersona({ autor, activo, viendo, onVer, decir }) {
  const flota = useGarageDe(autor?.usuarioId, activo);
  const { antes, ver, pedir, abrir } = useVisitarGarage(autor || {});
  const [cerrado, setCerrado] = useState(null);
  const mostrarCerrado = (v) => { pedir.reset(); abrir.reset(); onVer(false); setCerrado(v.vehiculoId); };
  const elegir = (v) => (v.patente ? antes(v, () => ver.mutate(v, { onSuccess: (c) => { if (!c.acceso || !c.ficha) mostrarCerrado(v); }, onError: (e) => decir(e.message) })) : mostrarCerrado(v));
  const entrar = () => {
    if (flota.isError) { decir(flota.error.message); flota.refetch(); } else if (!flota.data?.length) decir(`${autor.nombre} no tiene vehículos visibles en su Garage.`);
    else if (flota.data.length === 1) elegir(flota.data[0]);
    else onVer(true);
  };
  const elCerrado = flota.data?.find((v) => v.vehiculoId === cerrado);
  const ventanas = !activo ? null : elCerrado ? <Cerrado key={cerrado} v={elCerrado} antes={antes} pedir={pedir} abrir={abrir} onCerrar={() => setCerrado(null)} /> : viendo && (
    <Hoja titulo={autor.nombre} bajada="Elige el vehículo que quieres consultar" icono={<Cara autor={autor} s={48} />} className="ac-ventana" onCerrar={() => onVer(false)}>
      <ConsultasGarage />
      {flota.isPending ? <Cargando filas={2} alto={104} /> : flota.isError ? <Fallo onReintentar={flota.refetch}>{flota.error.message}</Fallo> : !flota.data.length ? <Vacio icono="car-sport-outline" titulo="Sin vehículos para mostrar" />
        : <ul className="ap-lista">{flota.data.map((v) => <Fila key={v.vehiculoId} v={v} disabled={ver.isPending} cargando={ver.isPending && ver.variables?.vehiculoId === v.vehiculoId} onElegir={() => elegir(v)} />)}</ul>}
    </Hoja>
  );
  return { entrar, cargando: activo && (flota.isPending || ver.isPending), ventanas };
}
