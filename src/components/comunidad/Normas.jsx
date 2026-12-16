import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { guardarMiComunidad } from '../../services/comunidadApi';
import { NORMAS_COMUNIDAD } from '../../utils/comunidad';
import { RepuestinAvatar } from '../assistant/AssistantBits';
import { Aviso, HojaVista } from '../vista';
import { useCuentaId, useMiComunidad } from './usarComunidad';

/** Las normas y, si la cuenta es de una persona, su alias. `modo`: 'aceptar' (antes de escribir), 'ver' o 'alias'. */
export function HojaNormas({ yo, modo = 'ver', onCerrar, onListo }) {
  const cuenta = useCuentaId();
  const cliente = useQueryClient();
  const [apodo, setApodo] = useState(yo.apodo || '');
  const limpio = apodo.trim();
  const conAlias = modo !== 'ver' && yo.perfiles.length === 1 && yo.perfiles[0].perfil === 'COMPRADOR';
  const mal = conAlias && limpio.length > 0 && limpio.length < 3;
  const guardar = useMutation({
    mutationFn: () => guardarMiComunidad({ ...(modo === 'aceptar' ? { aceptaNormas: true } : {}), ...(conAlias && limpio !== (yo.apodo || '') ? { apodo: limpio } : {}) }),
    onSuccess: (nuevo) => {
      cliente.setQueryData(['comunidad', cuenta, 'yo'], nuevo);
      cliente.setQueryData(['ventas', 'yo'], nuevo);
      if (limpio !== (yo.apodo || '')) cliente.invalidateQueries({ queryKey: ['comunidad', cuenta] });
      onListo?.(nuevo);
    },
  });
  const textos = {
    aceptar: ['Normas de la comunidad', 'Se aceptan una sola vez.', 'Acepto las normas'],
    ver: ['Normas de la comunidad', null, 'Entendido'],
    alias: ['Tu alias', 'El nombre con que te ven en la Comunidad.', 'Guardar'],
  }[modo];
  return (
    <HojaVista
      titulo={textos[0]} bajada={textos[1]} icono={<RepuestinAvatar size={46} />} fijo={guardar.isPending} onCerrar={onCerrar}
      pie={<button type="button" className="vp-boton" disabled={mal || guardar.isPending} onClick={() => (modo === 'ver' ? onCerrar() : guardar.mutate())}>{guardar.isPending ? 'Guardando…' : textos[2]}</button>}
    >
      {modo !== 'alias' && <ul className="co-normas">{NORMAS_COMUNIDAD.map((norma) => <li key={norma}><Check size={18} aria-hidden="true" /> {norma}</li>)}</ul>}
      {conAlias && (
        <label className="vp-campo">Tu alias (opcional)
          <input value={apodo} maxLength={30} autoComplete="off" onChange={(e) => setApodo(e.target.value)} />
          <small className={mal ? 'is-mal' : ''}>{mal ? 'Escribe al menos 3 letras.' : yo.apodo ? 'Es como te distinguen de otros con el mismo auto.' : `Es como te distinguen de otros con el mismo auto. Si lo dejas vacío apareces como "${yo.perfiles[0].nombre}".`}</small>
        </label>
      )}
      {guardar.isError && <Aviso tono="rojo">{guardar.error.message}</Aviso>}
    </HojaVista>
  );
}

/** Antes de escribir: `exigir(hacer)` sigue de largo si ya aceptó las normas; si no, primero las muestra. */
export function useNormas() {
  const { data: yo } = useMiComunidad();
  const [pendiente, setPendiente] = useState(null);
  const exigir = (hacer) => {
    if (!yo || yo.suspendido) return;
    if (yo.normasAceptadas) hacer(); else setPendiente(() => hacer);
  };
  return { yo, exigir, hojaNormas: pendiente && yo && <HojaNormas yo={yo} modo="aceptar" onCerrar={() => setPendiente(null)} onListo={() => { pendiente(); setPendiente(null); }} /> };
}

export function AvisoSuspendido({ yo }) {
  return yo?.suspendido ? <Aviso tono="rojo" titulo="Tu participación está suspendida">Puedes seguir leyendo la comunidad.</Aviso> : null;
}
