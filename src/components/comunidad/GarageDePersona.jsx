import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CarFront, Clock3, KeyRound, Lock, LockOpen } from 'lucide-react';
import useConsultaGarage from '../../hooks/useConsultaGarage';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { personPath, ROUTES } from '../../routes/paths';
import { abrirGarageComunidad, flotaDeComunidad, pedirAccesoComunidad } from '../../services/comunidadApi';
import { consultarGarage } from '../../services/garageApi';
import { nombreVehiculo } from '../../utils/garage/garage';
import { avisarGuardado, permisoMirarGarage } from '../../utils/permisosTienda';
import FotoAuto from '../garage/FotoAuto';
import Candado from '../planes/Candado';
import ConsultasGarage from '../planes/ConsultasGarage';
import { Aviso, Cargando, Estado, Vacio } from '../vista';
import { useCuentaId } from './usarComunidad';

const titulo = (v) => [nombreVehiculo(v.marca, v.modelo, 'Su auto'), v.anio].filter(Boolean).join(' ');

export const useGarageDe = (usuarioId, enabled = true) => {
  const cuenta = useCuentaId();
  return useQuery({ queryKey: ['comunidad', cuenta, 'garage', usuarioId], queryFn: () => flotaDeComunidad(usuarioId), enabled });
};

/** Entrar a un auto del Garage de alguien: `ver` si está abierto, `pedir` permiso o `abrir` con su PIN. `antes`: a una automotora le dice cuántas consultas le quedan. */
export function useVisitarGarage(autor) {
  const cuenta = useCuentaId();
  const navegar = useNavigate();
  const cliente = useQueryClient();
  const clave = ['comunidad', cuenta, 'garage', autor.usuarioId];
  const { seCuentan, antesDeAbrir } = useConsultaGarage();
  // La patente va en el estado de la navegación, no en la dirección. La ficha ya llegó: se abre sin volver a consultar.
  const entrar = (ficha) => {
    cliente.setQueryData(['garage', 'visita', ficha.patente], ficha);
    navegar(ROUTES.garageConsult, { state: { patente: ficha.patente, directo: true, desde: `${personPath(autor.usuarioId)}?ver=garage` } });
  };
  const ver = useMutation({
    mutationFn: (v) => consultarGarage(v.patente),
    onSuccess: (consulta, v) => {
      avisarGuardado();
      if (consulta.acceso && consulta.ficha) entrar(consulta.ficha);
      else cliente.setQueryData(clave, (l) => l.map((x) => (x.vehiculoId === v.vehiculoId ? { ...x, patente: null, requierePin: consulta.requierePin, solicitud: consulta.solicitud } : x)));
    },
  });
  const pedir = useMutation({
    mutationFn: (v) => pedirAccesoComunidad(autor.usuarioId, v.vehiculoId),
    onSuccess: (_, v) => cliente.setQueryData(clave, (l) => l.map((x) => (x.vehiculoId === v.vehiculoId ? { ...x, solicitud: 'EN_REVISION' } : x))),
  });
  const abrir = useMutation({ mutationFn: ({ v, pin }) => abrirGarageComunidad(autor.usuarioId, v.vehiculoId, pin), onSuccess: (consulta) => { if (consulta.ficha) entrar(consulta.ficha); } });
  return { antes: (v, seguir) => (seCuentan ? antesDeAbrir(v, seguir) : seguir()), ver, pedir, abrir };
}

/** Los autos del Garage de alguien: los abiertos se visitan directo; los cerrados se piden o se abren con su PIN. */
export default function GarageDePersona({ autor }) {
  const [conPin, setConPin] = useState(null);
  const [pin, setPin] = useState('');
  const { data, isPending, error } = useGarageDe(autor.usuarioId);
  const { antes, ver, pedir, abrir } = useVisitarGarage(autor);
  // Un taller mira el Garage de otro según su plan; una automotora, con las consultas del mes.
  const { clave: miPerfil, conCandado } = usePermisosCuenta();
  const suPermiso = permisoMirarGarage(miPerfil);
  const conPlan = (accion) => conCandado(suPermiso, accion).onClick;
  const candado = <Candado clave={suPermiso} />;
  const fallo = error || ver.error || pedir.error || abrir.error;

  return (
    <>
      {fallo && <Aviso tono="rojo">{fallo.message}</Aviso>}
      <ConsultasGarage />
      {isPending && <Cargando filas={2} />}
      {data?.length === 0 && <Vacio icono={CarFront} titulo="Sin autos para mostrar">{autor.nombre} no tiene autos visibles en su Garage.</Vacio>}
      <div className="cs-autos">{data?.map((v) => {
        const enRevision = v.solicitud === 'EN_REVISION';
        const abriendo = ver.isPending && ver.variables?.vehiculoId === v.vehiculoId;
        return (
          <article key={v.vehiculoId} className={`cs-auto ${v.patente ? 'es-abierto' : ''}`}>
            <FotoAuto auto={v} />
            {v.patente ? <Estado tono="verde" icono={LockOpen}>Puedes verlo</Estado> : enRevision ? <Estado tono="ambar" icono={Clock3}>Esperando respuesta</Estado> : <Estado tono="gris" icono={Lock}>Cerrado</Estado>}
            <b>{titulo(v)}</b>
            <small>{enRevision ? 'Te avisamos cuando responda.' : v.solicitud === 'RECHAZADA' ? 'La última vez no aceptó. Puedes pedirlo otra vez.' : [v.version, v.combustible].filter(Boolean).join(' · ')}</small>
            {v.patente && <button type="button" className="vp-boton" disabled={ver.isPending} onClick={conPlan(() => antes(v, () => ver.mutate(v)))}>{abriendo ? 'Abriendo…' : 'Visitar Garage'} {candado}<ArrowRight size={17} aria-hidden="true" /></button>}
            {!v.patente && !enRevision && <button type="button" className="vp-boton" disabled={pedir.isPending} onClick={conPlan(() => pedir.mutate(v))}>{v.solicitud === 'RECHAZADA' ? 'Pedir de nuevo' : 'Pedir verlo'} {candado}</button>}
            {!v.patente && v.requierePin && conPin !== v.vehiculoId && <button type="button" className="vp-boton is-suave" onClick={conPlan(() => { setConPin(v.vehiculoId); setPin(''); abrir.reset(); })}><KeyRound size={17} aria-hidden="true" /> Tengo el PIN {candado}</button>}
            {conPin === v.vehiculoId && !v.patente && (
              <form onSubmit={(e) => { e.preventDefault(); antes(v, () => abrir.mutate({ v, pin })); }}>
                <label className="vp-campo">PIN que te dio su dueño<input value={pin} inputMode="numeric" autoComplete="off" maxLength={6} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} /></label>
                <button type="submit" className="vp-boton" disabled={pin.length < 4 || abrir.isPending}>{abrir.isPending ? 'Abriendo…' : 'Abrir'}</button>
              </form>
            )}
          </article>
        );
      })}</div>
    </>
  );
}
