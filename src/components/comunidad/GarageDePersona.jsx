import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CarFront, Clock3, KeyRound, Lock, LockOpen } from 'lucide-react';
import { ROUTES } from '../../routes/paths';
import { abrirGarageComunidad, flotaDeComunidad, pedirAccesoComunidad } from '../../services/comunidadApi';
import { consultarGarage } from '../../services/garageApi';
import { nombreVehiculo } from '../../utils/garage/garage';
import FotoAuto from '../garage/FotoAuto';
import { Aviso, Cargando, HojaVista, Vacio } from '../vista';
import { useCuentaId } from './usarComunidad';

const titulo = (v) => [nombreVehiculo(v.marca, v.modelo, 'Su auto'), v.anio].filter(Boolean).join(' ');

/** Los autos del Garage de alguien: los abiertos se ven; los cerrados se piden o se abren con su PIN. */
export default function GarageDePersona({ autor, onCerrar }) {
  const cuenta = useCuentaId();
  const navegar = useNavigate();
  const cliente = useQueryClient();
  const clave = ['comunidad', cuenta, 'garage', autor.usuarioId];
  const [conPin, setConPin] = useState(null);
  const [pin, setPin] = useState('');
  const { data, isPending, error } = useQuery({ queryKey: clave, queryFn: () => flotaDeComunidad(autor.usuarioId) });
  // La patente va en el estado de la navegación, no en la dirección.
  const entrar = (patente) => navegar(ROUTES.garageConsult, { state: { patente } });
  const ver = useMutation({
    mutationFn: (v) => consultarGarage(v.patente),
    onSuccess: (consulta, v) => {
      if (consulta.acceso && consulta.ficha) entrar(consulta.ficha.patente);
      else cliente.setQueryData(clave, (l) => l.map((x) => (x.vehiculoId === v.vehiculoId ? { ...x, patente: null, requierePin: consulta.requierePin, solicitud: consulta.solicitud } : x)));
    },
  });
  const pedir = useMutation({
    mutationFn: (v) => pedirAccesoComunidad(autor.usuarioId, v.vehiculoId),
    onSuccess: (_, v) => cliente.setQueryData(clave, (l) => l.map((x) => (x.vehiculoId === v.vehiculoId ? { ...x, solicitud: 'EN_REVISION' } : x))),
  });
  const abrir = useMutation({ mutationFn: (v) => abrirGarageComunidad(autor.usuarioId, v.vehiculoId, pin), onSuccess: (consulta) => { if (consulta.ficha) entrar(consulta.ficha.patente); } });
  const fallo = error || ver.error || pedir.error || abrir.error;

  return (
    <HojaVista titulo={`Garage de ${autor.nombre}`} bajada="Cada dueño decide quién puede ver su auto." onCerrar={onCerrar}>
      {isPending && <Cargando filas={2} />}
      {data?.length === 0 && <Vacio icono={CarFront} titulo="Sin autos para mostrar">{autor.nombre} no tiene autos visibles en su Garage.</Vacio>}
      {data?.map((v) => (
        <section key={v.vehiculoId} className="co-garage">
          <FotoAuto auto={v} />
          <div><b>{titulo(v)}</b><small>{v.patente ? <><LockOpen size={16} aria-hidden="true" /> Puedes verlo</> : v.solicitud === 'EN_REVISION' ? <><Clock3 size={16} aria-hidden="true" /> Esperando su respuesta</> : <><Lock size={16} aria-hidden="true" /> Cerrado</>}</small></div>
          <div className="co-garage-acciones">
            {v.patente && <button type="button" className="vp-boton" disabled={ver.isPending} onClick={() => ver.mutate(v)}>Visitar Garage <ArrowRight size={17} aria-hidden="true" /></button>}
            {!v.patente && v.solicitud !== 'EN_REVISION' && <button type="button" className="vp-boton" disabled={pedir.isPending} onClick={() => pedir.mutate(v)}>{v.solicitud === 'RECHAZADA' ? 'Pedir de nuevo' : 'Pedir verlo'}</button>}
            {!v.patente && v.requierePin && conPin !== v.vehiculoId && <button type="button" className="vp-boton is-suave" onClick={() => { setConPin(v.vehiculoId); setPin(''); abrir.reset(); }}><KeyRound size={17} aria-hidden="true" /> Tengo el PIN</button>}
          </div>
          {v.solicitud === 'EN_REVISION' && <p>Ya pediste acceso. Te avisamos cuando responda.</p>}
          {v.solicitud === 'RECHAZADA' && <p>La última vez no aceptó. Puedes pedirlo otra vez.</p>}
          {conPin === v.vehiculoId && !v.patente && (
            <form onSubmit={(e) => { e.preventDefault(); abrir.mutate(v); }}>
              <label className="vp-campo">PIN que te dio su dueño<input value={pin} inputMode="numeric" autoComplete="off" maxLength={6} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} /></label>
              <button type="submit" className="vp-boton" disabled={pin.length < 4 || abrir.isPending}>{abrir.isPending ? 'Abriendo…' : 'Abrir'}</button>
            </form>
          )}
        </section>
      ))}
      {fallo && <Aviso tono="rojo">{fallo.message}</Aviso>}
    </HojaVista>
  );
}
