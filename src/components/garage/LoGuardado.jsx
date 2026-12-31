import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeftRight, Car, ChevronRight, Inbox, KeyRound, RotateCcw, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { garagePath, profilePath, ROUTES } from '../../routes/paths';
import { quitarDelGarage } from '../../services/garageApi';
import { borrarMisViajes, leerMisViajes, terminarViaje, viajeEnCurso } from '../../services/viajesApi';
import { nombreVehiculo, patenteVisual } from '../../utils/garage/garage';
import ConfirmDialog from '../ConfirmDialog';
import { Aviso } from '../vista';
import { K, mensajeDe, useAccion, useGarage } from './comun';

const Accesos = ({ titulo, items }) => (
  <>
    <h4>{titulo}</h4>
    <ul className="op-accesos">{items.map(([Icono, texto, a]) => <li key={texto}><Link to={a}><Icono size={20} aria-hidden="true" /> {texto}<ChevronRight size={18} aria-hidden="true" /></Link></li>)}</ul>
  </>
);

/**
 * Lo que ya tenía guardado, con el Garage cerrado por su plan: no se pierde, y aunque no contrate puede decidir quién lo ve, entregarlo,
 * recibir otro o borrarlo. `conPlan`: se le ofrece el plan Garage (a una automotora en revisión, no).
 */
export default function LoGuardado({ conPlan }) {
  const garage = useGarage();
  const cache = useQueryClient();
  const autos = garage.data || [];
  const ids = autos.map((a) => a.id);
  const suyo = useQuery({ queryKey: K.guardado(ids), queryFn: () => leerMisViajes(ids), enabled: Boolean(garage.data) });
  const { viajes = [], lugares = [], cargas = [] } = suyo.data || {};
  const enCurso = viajeEnCurso(viajes);
  const [preguntando, setPreguntando] = useState(null);
  const { ocupado, error, correr, setError } = useAccion();
  const uno = autos.length === 1;
  const falla = garage.error || suyo.error;
  // También si falló a medias: lo que alcanzó a borrarse ya no se muestra.
  const hacer = (accion) => correr(async () => {
    try { await accion(); } finally { await cache.invalidateQueries({ queryKey: ['garage'] }); }
    setPreguntando(null);
  });
  const preguntar = (que) => { setError(''); setPreguntando(que); };
  return (
    <>
      {autos.length > 0 && <p>{uno ? 'Tu auto y su historial siguen guardados.' : 'Tus autos y su historial siguen guardados.'}{conPlan && (uno ? ' Al contratar el plan Garage lo vuelves a ver.' : ' Al contratar el plan Garage los vuelves a ver.')}</p>}
      {falla && <Aviso tono="rojo" accion={<button type="button" className="vp-enlace" onClick={() => { if (garage.error) garage.refetch(); else suyo.refetch(); }}><RotateCcw size={18} aria-hidden="true" /> Reintentar</button>}>{mensajeDe(falla)}</Aviso>}
      {enCurso && (
        <>
          <p>Tienes un viaje sin terminar, rumbo a {(enCurso.rumbo ?? enCurso.destino).split(',')[0]}.</p>
          <button type="button" className="vp-boton is-suave" disabled={ocupado} onClick={() => hacer(() => terminarViaje(enCurso.id))}>Terminar mi viaje</button>
        </>
      )}
      {autos.map((a) => (
        <Accesos key={a.id} titulo={[nombreVehiculo(a.marca, a.modelo, 'Tu auto'), patenteVisual(a.patente)].join(' · ')} items={[
          [KeyRound, 'Quién puede verlo', garagePath(a.id, 'llave')],
          [ArrowLeftRight, 'Entregarlo a su nuevo dueño', `${garagePath(a.id, 'vender')}?ver=entregar`],
        ]} />
      ))}
      <Accesos titulo="Entregas y permisos" items={[[Car, 'Recibir un auto', ROUTES.garageReceive], [Inbox, 'Solicitudes', `${profilePath('garage')}?ver=solicitudes`]]} />
      {error && !preguntando && <Aviso tono="rojo">{error}</Aviso>}
      {viajes.length + lugares.length + cargas.length > 0 && <button type="button" className="vp-enlace is-peligro" disabled={ocupado} onClick={() => preguntar('viajes')}><Trash2 size={18} aria-hidden="true" /> Borrar mis viajes y lugares guardados</button>}
      {autos.length > 0 && <button type="button" className="vp-enlace is-peligro" disabled={ocupado} onClick={() => preguntar('autos')}><Trash2 size={18} aria-hidden="true" /> {uno ? 'Quitar mi auto y borrar sus papeles' : 'Quitar mis autos y borrar sus papeles'}</button>}
      <ConfirmDialog isOpen={preguntando === 'autos'} title={`¿Quitar ${uno ? 'tu auto' : `tus ${autos.length} autos`} del Garage?`}
        message={uno ? 'Deja de verse en tu cuenta y se borran los papeles que subiste. Si estaba a la venta, su aviso se pausa. No se puede deshacer.'
          : 'Dejan de verse en tu cuenta y se borran los papeles que subiste. Si estaban a la venta, su aviso se pausa. No se puede deshacer.'}
        confirmLabel={uno ? 'Sí, quitarlo' : 'Sí, quitarlos'} cancelLabel={uno ? 'Conservarlo' : 'Conservarlos'} isBusy={ocupado} error={error}
        onConfirm={() => hacer(async () => { for (const id of ids) await quitarDelGarage(id); })} onCancel={() => setPreguntando(null)} />
      <ConfirmDialog isOpen={preguntando === 'viajes'} title="¿Borrar tus viajes y lugares?"
        message="Se borran tus viajes, los lugares que guardaste y tus cargas de combustible. No se puede deshacer."
        confirmLabel="Sí, borrarlos" cancelLabel="Conservarlos" isBusy={ocupado} error={error}
        onConfirm={() => hacer(() => borrarMisViajes({ viajes, lugares, cargas }))} onCancel={() => setPreguntando(null)} />
    </>
  );
}
