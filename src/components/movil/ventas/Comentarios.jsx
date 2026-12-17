import React, { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { personPath } from '../../../routes/paths';
import { comentariosDeVenta, comentarVenta, eliminarComentarioDeVenta, quitarRespuestaDeVenta, responderComentarioDeVenta } from '../../../services/ventasApi';
import { ETIQUETA_PERFIL, haceCuanto, perfilPorDefecto } from '../../../utils/comunidad';
import { Reportar, useNormas, useRefrescarVentas, useYo } from '../../ventas/comun';
import { Boton, Cargando, Confirmar, Ico, MenuPuntos, Tocable, Txt } from '../ui';
import { LineaAviso } from './Ofertas';
import { Avatar, Normas } from './piezas';

const PERFIL = { COMPRADOR: 'person', TIENDA: 'storefront', TALLER: 'construct', AUTOMOTORA: 'business' };

/** Escribir, corregir o quitar la respuesta pública de una pregunta. */
function useResponder(pregunta, onListo) {
  const refrescar = useRefrescarVentas();
  const { conNormas, hojaNormas } = useNormas();
  const [texto, setTexto] = useState(null); // null: no está respondiendo
  const [quitando, setQuitando] = useState(false);
  const { mutate, isPending, error } = useMutation({
    mutationFn: (quitar) => (quitar === true ? quitarRespuestaDeVenta(pregunta.id) : responderComentarioDeVenta(pregunta.id, texto.trim())),
    onSuccess: () => { setTexto(null); setQuitando(false); onListo?.(); return refrescar(); },
  });
  const enviar = (e) => { e.preventDefault(); if (texto.trim()) conNormas(() => mutate()); };
  return {
    escribiendo: texto != null, empezar: () => setTexto(pregunta.respuesta || ''), pedirQuitar: () => setQuitando(true),
    formulario: texto != null && (
      <form className="av-responder" onSubmit={enviar}>
        <textarea rows={2} autoFocus maxLength={1000} aria-label="Tu respuesta" placeholder="Escribe tu respuesta. Queda pública en el aviso." value={texto} onChange={(e) => setTexto(e.target.value)} />
        {error && <Txt v="caption" c="error" role="alert">{error.message}</Txt>}
        <div className="av-par"><Boton tipo="plano" alto="sm" disabled={isPending} onClick={() => setTexto(null)}>Cancelar</Boton><Boton type="submit" alto="sm" cargando={isPending} disabled={!texto.trim()}>Publicar respuesta</Boton></div>
      </form>
    ),
    capas: <>{hojaNormas}{quitando && <Confirmar peligro icono="trash-outline" titulo="¿Quitar tu respuesta?" texto="La pregunta vuelve a quedar sin responder." confirmar="Quitar" ocupado={isPending} error={error?.message} onCerrar={() => setQuitando(false)} onConfirmar={() => mutate(true)} />}</>,
  };
}

/** Una pregunta de un aviso en la bandeja de la automotora (`TarjetaPregunta`), con su respuesta o el campo para escribirla. */
export function TarjetaPregunta({ pregunta: p, aviso, onListo }) {
  const r = useResponder(p, onListo);
  return (
    <article className="ap-carta av-carta">
      <LineaAviso aviso={aviso} seccion="preguntas" estado={p.respuesta ? ['Respondida', 'green'] : ['Sin responder', 'amber']} />
      <div><Txt v="caption" c="muted">{p.autor.nombre} · {haceCuanto(p.creadoEn)}</Txt><Txt as="p">{p.texto}</Txt></div>
      {p.respuesta && !r.escribiendo && <div className="av-cita es-verde"><Txt v="overline">Tu respuesta</Txt><Txt as="p">{p.respuesta}</Txt><div className="av-linea"><Boton tipo="plano" alto="sm" onClick={r.empezar}>Editar</Boton><Boton tipo="plano" alto="sm" onClick={r.pedirQuitar}>Quitar</Boton></div></div>}
      {r.formulario}
      {!p.respuesta && !r.escribiendo && <Boton alto="sm" onClick={r.empezar}>Responder</Boton>}
      {r.capas}
    </article>
  );
}

function Comentario({ c, esDueno, onEliminar, onReportar }) {
  const r = useResponder(c);
  return (
    <li className="av-comentario">
      <Tocable to={personPath(c.autor.usuarioId)} aria-label={`Ver perfil de ${c.autor.nombre}`}><Avatar autor={c.autor} s={34} /></Tocable>
      <div>
        <header><Txt v="label" w={800} l={1}>{c.autor.nombre}</Txt><span className={`av-perfil es-${c.autor.perfil?.toLowerCase()}`}><Ico n={PERFIL[c.autor.perfil] || PERFIL.COMPRADOR} s={11} />{(c.autor.perfil !== 'COMPRADOR' && ETIQUETA_PERFIL[c.autor.perfil]) || 'Comprador'}</span><Txt v="label" c="muted">· {haceCuanto(c.creadoEn)}</Txt>
          <MenuPuntos className="av-menu" etiqueta="Opciones del comentario" opciones={[c.propio || esDueno ? { icono: 'trash-outline', texto: 'Eliminar', peligro: true, alTocar: onEliminar } : { icono: 'flag-outline', texto: 'Reportar', alTocar: onReportar }]} /></header>
        <Txt v="caption" as="p">{c.texto}</Txt>
        {c.respuesta && !r.escribiendo && <div className="av-respuesta"><Txt v="label" w={800} c="primary">Respuesta de la automotora</Txt><Txt v="caption" as="p">{c.respuesta}</Txt></div>}
        {c.puedeResponder && !r.escribiendo && <Boton alto="sm" tipo={c.respuesta ? 'plano' : 'tonal'} onClick={r.empezar}>{c.respuesta ? 'Editar respuesta' : 'Responder'}</Boton>}
        {r.formulario}{r.capas}
      </div>
    </li>
  );
}

/** Comentarios de un aviso. En los de automotora son preguntas y solo ella las responde. */
export default function Comentarios({ ventaId, esDueno, deAutomotora }) {
  const [texto, setTexto] = useState('');
  const [borrar, setBorrar] = useState(null);
  const [reportar, setReportar] = useState(null);
  const { data, isPending, isError, error, refetch } = useQuery({ queryKey: ['ventas', 'preguntas', ventaId], queryFn: () => comentariosDeVenta(ventaId) });
  const { data: yo } = useYo();
  const autor = yo && perfilPorDefecto(yo.perfiles);
  const enviar = useMutation({ mutationFn: () => comentarVenta(ventaId, autor.perfil, texto.trim()), onSuccess: () => { setTexto(''); return refetch(); } });
  const quitar = useMutation({ mutationFn: (id) => eliminarComentarioDeVenta(id), onSuccess: () => { setBorrar(null); return refetch(); } });
  const titulo = deAutomotora ? 'Preguntas' : 'Comentarios';
  const puede = autor && yo.normasAceptadas && !yo.suspendido && !(deAutomotora && esDueno);
  const ejemplo = deAutomotora ? 'Haz una pregunta a la automotora' : 'Escribe un comentario';
  return (
    <section className="av-comentarios">
      <Txt v="h3" as="h2" w={800}>{data?.length ? `${titulo} (${data.length})` : titulo}</Txt>
      {isPending ? <Cargando filas={1} /> : isError ? <><Txt v="caption" c="error" role="alert">{error.message}</Txt><Boton tipo="borde" alto="sm" onClick={() => refetch()}>Reintentar</Boton></> : !data.length ? <Txt c="muted" as="p">{!deAutomotora ? 'Sé el primero en comentar este vehículo.' : esDueno ? 'Aún no te preguntan por este vehículo.' : 'Pregúntale a la automotora: su respuesta queda aquí.'}</Txt>
        : <ul>{data.map((c) => <Comentario key={c.id} c={c} esDueno={esDueno} onEliminar={() => setBorrar(c.id)} onReportar={() => setReportar(c.id)} />)}</ul>}
      {yo && !yo.normasAceptadas && !yo.suspendido && <Normas yo={yo} />}
      {enviar.error && <Txt v="caption" c="error" role="alert">{enviar.error.message}</Txt>}
      {puede && (
        <form className="av-escribir" onSubmit={(e) => { e.preventDefault(); if (texto.trim()) enviar.mutate(); }}>
          <textarea rows={1} maxLength={1000} aria-label={ejemplo} placeholder={ejemplo} value={texto} onChange={(e) => setTexto(e.target.value)} />
          <button type="submit" aria-label="Enviar comentario" disabled={!texto.trim() || enviar.isPending}>{enviar.isPending ? <span className="ap-giro" /> : <Ico n="send" s={18} />}</button>
        </form>
      )}
      {borrar && <Confirmar peligro icono="trash-outline" titulo="¿Eliminar este comentario?" texto="Dejará de verse en el aviso." confirmar="Eliminar" ocupado={quitar.isPending} error={quitar.error?.message} onCerrar={() => setBorrar(null)} onConfirmar={() => quitar.mutate(borrar)} />}
      {reportar && <Reportar tipo="COMUNIDAD_VENTA_COMENTARIO" id={reportar} titulo="Este comentario" onCerrar={() => setReportar(null)} />}
    </section>
  );
}
