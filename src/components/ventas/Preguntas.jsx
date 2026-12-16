import React, { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Building2, Flag, Loader2, MessageCircleQuestion, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import ConfirmDialog from '../ConfirmDialog';
import { personPath } from '../../routes/paths';
import { comentariosDeVenta, comentarVenta, eliminarComentarioDeVenta, quitarRespuestaDeVenta, responderComentarioDeVenta } from '../../services/ventasApi';
import { haceCuanto, perfilPorDefecto } from '../../utils/comunidad';
import { Aviso, Cargando, ErrorVista } from '../vista';
import { Cara, Reportar, useNormas, useRefrescarVentas, useYo } from './comun';

/** Responder (o corregir la respuesta) de una pregunta. La respuesta queda a la vista de todos en el aviso. */
export function Responder({ pregunta: p, onListo }) {
  const refrescar = useRefrescarVentas();
  const { conNormas, hojaNormas } = useNormas();
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState('');
  const { mutate, isPending, error } = useMutation({
    mutationFn: (quitar) => (quitar === true ? quitarRespuestaDeVenta(p.id) : responderComentarioDeVenta(p.id, texto.trim())),
    onSuccess: () => { setAbierto(false); onListo?.(); return refrescar(); },
  });
  return (
    <>
      {p.respuesta && !abierto && <div className="ve-respuesta"><b><Building2 size={16} aria-hidden="true" /> Respuesta de la automotora</b><p>{p.respuesta}</p></div>}
      {p.puedeResponder && !abierto && (
        <div className="vp-ficha-acciones"><button type="button" className={`vp-boton ${p.respuesta ? 'is-suave' : ''}`} onClick={() => { setTexto(p.respuesta || ''); setAbierto(true); }}>{p.respuesta ? 'Cambiar mi respuesta' : 'Responder'}</button>{p.respuesta && <button type="button" className="vp-enlace is-peligro" disabled={isPending} onClick={() => mutate(true)}>Quitarla</button>}</div>
      )}
      {abierto && (
        <form className="ve-responder" onSubmit={(e) => { e.preventDefault(); if (texto.trim()) conNormas(() => mutate()); }}>
          <label className="vp-campo"><span className="vp-solo-lector">Tu respuesta</span><textarea rows={2} autoFocus maxLength={1000} placeholder="Tu respuesta se verá en el aviso" value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
          <div className="vp-ficha-acciones"><button type="button" className="vp-boton is-suave" onClick={() => setAbierto(false)}>Cancelar</button><button type="submit" className="vp-boton" disabled={!texto.trim() || isPending}>{isPending && <Loader2 className="spin" size={18} aria-hidden="true" />} Publicar respuesta</button></div>
        </form>
      )}
      {error && <Aviso tono="rojo">{error.message}</Aviso>}
      {hojaNormas}
    </>
  );
}

/** Lo que se pregunta y comenta en un aviso, a la vista de todos. En los de automotora, solo ella responde bajo cada pregunta. */
export default function Preguntas({ ventaId, esDueno, deAutomotora }) {
  const navigate = useNavigate();
  const [texto, setTexto] = useState('');
  const { conNormas, hojaNormas } = useNormas();
  const [borrar, setBorrar] = useState(null);
  const [reportar, setReportar] = useState(null);
  const clave = ['ventas', 'preguntas', ventaId];
  const { data, isPending, isError, refetch } = useQuery({ queryKey: clave, queryFn: () => comentariosDeVenta(ventaId) });
  const { data: yo } = useYo();
  const autor = yo && perfilPorDefecto(yo.perfiles);
  const enviar = useMutation({ mutationFn: () => comentarVenta(ventaId, autor.perfil, texto.trim()), onSuccess: () => { setTexto(''); return refetch(); } });
  const quitar = useMutation({ mutationFn: (id) => eliminarComentarioDeVenta(id), onSuccess: () => { setBorrar(null); return refetch(); } });
  const puede = autor && !yo.suspendido && !(deAutomotora && esDueno);

  return (
    <section className="vp-caja ve-preguntas">
      <h3><MessageCircleQuestion size={21} aria-hidden="true" /> Preguntas{data?.length > 0 && ` (${data.length})`}</h3>
      {hojaNormas}
      {puede && (
        <form className="ve-preguntar" onSubmit={(e) => { e.preventDefault(); if (texto.trim()) conNormas(() => enviar.mutate()); }}>
          <textarea rows={1} maxLength={1000} aria-label={esDueno ? 'Escribe un comentario' : 'Escribe tu pregunta'} placeholder={esDueno ? 'Responde o agrega algo' : '¿Qué quieres saber de este auto?'} value={texto} onChange={(e) => setTexto(e.target.value)} />
          <button type="submit" className="vp-boton" disabled={!texto.trim() || enviar.isPending}>{enviar.isPending && <Loader2 className="spin" size={18} aria-hidden="true" />} {esDueno ? 'Publicar' : 'Preguntar'}</button>
        </form>
      )}
      {enviar.error && <Aviso tono="rojo">{enviar.error.message}</Aviso>}
      {isPending ? <Cargando filas={1} /> : isError ? <ErrorVista onReintentar={refetch} /> : !data.length ? <p className="ve-nota">{esDueno ? 'Aún no te preguntan nada por este auto.' : 'Nadie ha preguntado todavía. La respuesta les sirve a todos.'}</p> : (
        <ul className="ve-preguntas-lista">
          {data.map((p) => (
            <li key={p.id}>
              <button type="button" className="ve-cara-boton" onClick={() => navigate(personPath(p.autor.usuarioId))} aria-label={`Ver el perfil de ${p.autor.nombre}`}><Cara autor={p.autor} tamano={40} /></button>
              <div>
                <header><b>{p.autor.nombre}</b><small>{haceCuanto(p.creadoEn)}</small>
                  {p.propio || esDueno ? <button type="button" className="ve-icono" onClick={() => setBorrar(p.id)} aria-label="Eliminar"><Trash2 size={17} aria-hidden="true" /></button> : <button type="button" className="ve-icono" onClick={() => setReportar(p.id)} aria-label="Reportar"><Flag size={17} aria-hidden="true" /></button>}
                </header>
                <p>{p.texto}</p>
                <Responder pregunta={p} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {borrar && <ConfirmDialog isOpen title="¿Eliminar esta pregunta?" message="Dejará de verse en el aviso." confirmLabel="Sí, eliminar" cancelLabel="Volver" isBusy={quitar.isPending} error={quitar.error?.message} onCancel={() => setBorrar(null)} onConfirm={() => quitar.mutate(borrar)} />}
      {reportar && <Reportar tipo="COMUNIDAD_VENTA_COMENTARIO" id={reportar} titulo="Esta pregunta" onCerrar={() => setReportar(null)} />}
    </section>
  );
}
