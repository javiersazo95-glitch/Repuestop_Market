import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { guardarMiComunidad } from '../../../services/comunidadApi';
import { NORMAS_COMUNIDAD } from '../../../utils/comunidad';
import { useCuentaId } from '../../comunidad/usarComunidad';
import { Aviso, Boton, Campo, Hoja, Txt } from '../ui';
import '../../../styles/movil-comunidad.css';

/** Guarda las normas aceptadas y el alias, y deja la cuenta al día en las dos vistas que la leen. */
function useGuardarYo(onListo) {
  const cuenta = useCuentaId();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: guardarMiComunidad,
    onSuccess: (nuevo, { apodo }) => {
      cliente.setQueryData(['comunidad', cuenta, 'yo'], nuevo);
      cliente.setQueryData(['ventas', 'yo'], nuevo);
      if (apodo !== undefined) cliente.invalidateQueries({ queryKey: ['comunidad', cuenta] });
      onListo?.(nuevo);
    },
  });
}

const esPersona = (yo) => yo.perfiles.length === 1 && yo.perfiles[0].perfil === 'COMPRADOR';

/** Antes de escribir por primera vez: las normas y, para una persona, su alias. */
export default function Normas({ yo, onAceptadas }) {
  const [apodo, setApodo] = useState(yo.apodo || '');
  const guardar = useGuardarYo(onAceptadas);
  const nombre = yo.perfiles[0]?.nombre;
  const corto = apodo.trim().length > 0 && apodo.trim().length < 3;
  return (
    <section className="ac-normas">
      <Txt v="h3">Normas de la comunidad</Txt>
      <ul>{NORMAS_COMUNIDAD.map((norma) => <li key={norma}><Txt v="caption">• {norma}</Txt></li>)}</ul>
      {esPersona(yo) && (
        <Campo etiqueta="Tu alias (opcional)" error={corto && 'Escribe al menos 3 letras.'} ayuda={`Es como te distinguen de otros con el mismo auto. Si lo dejas vacío apareces como "${nombre}".`}>
          <input value={apodo} maxLength={30} autoComplete="off" placeholder={nombre} onChange={(e) => setApodo(e.target.value)} />
        </Campo>
      )}
      {guardar.isError && <Txt v="caption" c="error" as="p" role="alert">{guardar.error.message}</Txt>}
      <Boton ancho disabled={corto} cargando={guardar.isPending} onClick={() => guardar.mutate({ aceptaNormas: true, ...(esPersona(yo) && apodo.trim() ? { apodo: apodo.trim() } : {}) })}>Acepto las normas</Boton>
    </section>
  );
}

/** Cambiar el alias desde el propio perfil. */
export function HojaAlias({ yo, onCerrar, onListo }) {
  const [apodo, setApodo] = useState(yo.apodo || '');
  const limpio = apodo.trim();
  const guardar = useGuardarYo(() => { onListo('Alias guardado'); onCerrar(); });
  return (
    <Hoja titulo="Cambiar mi alias" fijo={guardar.isPending} onCerrar={onCerrar} pie={<Boton ancho disabled={limpio.length > 0 && limpio.length < 3} cargando={guardar.isPending} onClick={() => guardar.mutate({ apodo: limpio })}>Guardar</Boton>}>
      <Campo etiqueta="Tu alias" error={guardar.error?.message} ayuda="Es como te distinguen de otros con el mismo auto."><input value={apodo} maxLength={30} autoComplete="off" onChange={(e) => setApodo(e.target.value)} /></Campo>
    </Hoja>
  );
}

export const Suspendido = ({ yo }) => (yo?.suspendido ? <Aviso tono="red" icono="ban-outline" titulo="Tu participación está suspendida">Puedes seguir leyendo la comunidad.</Aviso> : null);
