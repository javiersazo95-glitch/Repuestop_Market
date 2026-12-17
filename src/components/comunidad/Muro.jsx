import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Bookmark, CarFront, Heart, MessageCircle, Sparkles, Trophy } from 'lucide-react';
import { postPath } from '../../routes/paths';
import { resolveMediaUrl } from '../../services/api';
import { eliminarPublicacion, listarPublicaciones } from '../../services/comunidadApi';
import { ETIQUETA_TEMA, ETIQUETA_TIPO, haceCuanto, normalizar } from '../../utils/comunidad';
import { Cargando, ErrorVista, SinResultados, Vacio } from '../vista';
import Conversa, { Fotos } from './Conversa';
import MenuContenido from './MenuContenido';
import { Firma } from './Piezas';
import { TIPOS } from './HojaPublicar';
import { useCuentaId, useMarcar } from './usarComunidad';

/** Tipo, tema, concurso y auto de una publicación. */
export function Marcas({ publicacion: p }) {
  const Icono = TIPOS.find((t) => t.id === p.tipo)?.icono;
  return (
    <p className="co-marcas">
      <span className={`is-${p.tipo.toLowerCase()}`}>{Icono && <Icono size={15} aria-hidden="true" />} {ETIQUETA_TIPO[p.tipo]}</span>
      {p.destacada && <span className="is-destacada"><Sparkles size={15} aria-hidden="true" /> Destacada</span>}
      {p.concursoId && <span className="is-concurso"><Trophy size={15} aria-hidden="true" /> Concurso</span>}
      {p.vehiculo && <span><CarFront size={15} aria-hidden="true" /> {p.vehiculo}</span>}
      {p.tema !== 'OTRO' && <span>{ETIQUETA_TEMA[p.tema]}</span>}
    </p>
  );
}

/** Me gusta, comentarios y guardar. */
export function Reacciones({ publicacion: p, marcar, onComentar, abierta }) {
  return (
    <div className="co-reacciones">
      <button type="button" className={p.meGustaMio ? 'is-gusta' : ''} aria-pressed={p.meGustaMio} onClick={() => marcar({ id: p.id, marca: 'me-gusta', activa: !p.meGustaMio })} aria-label={`Me gusta, ${p.meGusta}`}><Heart size={20} aria-hidden="true" /> {p.meGusta > 0 ? p.meGusta : ''} <span>Me gusta</span></button>
      <button type="button" className={abierta ? 'is-abierta' : ''} aria-expanded={abierta} onClick={onComentar} aria-label={`Comentar, ${p.comentarios} comentarios`}><MessageCircle size={20} aria-hidden="true" /> {p.comentarios > 0 ? p.comentarios : ''} <span>{p.comentarios === 1 ? 'Comentario' : p.comentarios ? 'Comentarios' : 'Responder'}</span></button>
      <button type="button" className={p.guardada ? 'is-guardada' : ''} aria-pressed={p.guardada} onClick={() => marcar({ id: p.id, marca: 'guardado', activa: !p.guardada })}><Bookmark size={20} aria-hidden="true" /> <span>{p.guardada ? 'Guardada' : 'Guardar'}</span></button>
    </div>
  );
}

/** Una publicación de la lista. Al tocarla se abre ahí mismo: texto y fotos completos y sus comentarios debajo. */
export function TarjetaPublicacion({ publicacion: p, marcar, onListo }) {
  const [abierta, setAbierta] = useState(false);
  const abrir = () => setAbierta(true);
  // Con Ctrl, Cmd o el botón del medio, el título sigue abriendo su página en otra pestaña.
  const desdeTitulo = (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); setAbierta((v) => !v); };
  return (
    <article className={`co-tarjeta ${p.fotos.length ? 'con-foto' : ''} ${abierta ? 'is-abierta' : ''}`} onClick={(e) => { if (!e.target.closest('button, a, input, textarea, label, .co-conversa, [role="dialog"], [role="alertdialog"]')) abrir(); }}>
      <header><Firma autor={p.autor} detalle={haceCuanto(p.creadoEn)} /><MenuContenido tipo="COMUNIDAD_PUBLICACION" id={p.id} autor={p.autor} propio={p.propia} eliminar={() => eliminarPublicacion(p.id)} onListo={onListo} /></header>
      <div className="co-tarjeta-cuerpo">
        <div>
          <Marcas publicacion={p} />
          <h3><Link to={postPath(p.id)} aria-expanded={abierta} onClick={desdeTitulo}>{p.titulo}</Link></h3>
          <p className="co-tarjeta-texto">{p.texto}</p>
        </div>
        {!abierta && p.fotos[0] && <span className="co-tarjeta-foto"><img src={resolveMediaUrl(p.fotos[0])} alt="" loading="lazy" referrerPolicy="no-referrer" />{p.fotos.length > 1 && <b>+{p.fotos.length - 1}</b>}</span>}
      </div>
      {abierta && <Fotos fotos={p.fotos} titulo={p.titulo} />}
      <Reacciones publicacion={p} marcar={marcar} abierta={abierta} onComentar={() => setAbierta((v) => !v)} />
      {abierta && <Conversa id={p.id} enLista decir={onListo} />}
    </article>
  );
}

/**
 * Lista de publicaciones que se va cargando. `clave` distingue la lista y `filtro` es lo que se pide al servidor; `buscar` filtra
 * lo cargado (el servidor no busca por texto) y trae más páginas solo mientras no haya suficientes.
 */
export default function Muro({ clave = 'todas', filtro = {}, buscar = '', vacio, decir, onLimpiar }) {
  const cuenta = useCuentaId();
  const marcar = useMarcar(decir);
  const { data, isPending, isError, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ['comunidad', cuenta, 'publicaciones', clave, filtro],
    queryFn: ({ pageParam }) => listarPublicaciones({ ...filtro, pagina: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (ultima, todas) => (ultima.hayMas ? todas.length : undefined),
  });
  const paginas = data?.pages.length || 0;
  const vistas = new Set();
  const todas = (data?.pages || []).flatMap((p) => p.items).filter((p) => !vistas.has(p.id) && vistas.add(p.id));
  const palabras = normalizar(buscar).split(/\s+/).filter(Boolean);
  const lista = palabras.length ? todas.filter((p) => { const t = normalizar([p.titulo, p.texto, p.vehiculo, p.autor.nombre].filter(Boolean).join(' ')); return palabras.every((x) => t.includes(x)); }) : todas;

  const buscandoMas = palabras.length > 0 && lista.length < 6 && hasNextPage && paginas < 10;
  useEffect(() => { if (buscandoMas && !isFetchingNextPage) fetchNextPage(); }, [buscandoMas, isFetchingNextPage, fetchNextPage]);

  if (isPending) return <Cargando />;
  if (isError) return <ErrorVista onReintentar={refetch} />;
  if (!lista.length) return buscandoMas ? <Cargando texto="Buscando…" /> : palabras.length || onLimpiar ? <SinResultados que="publicaciones" onLimpiar={onLimpiar} /> : vacio || <Vacio titulo="Todavía no hay publicaciones" />;
  return (
    <>
      <ul className="vp-lista">{lista.map((p) => <li key={p.id}><TarjetaPublicacion publicacion={p} marcar={marcar} onListo={decir} /></li>)}</ul>
      {hasNextPage && <button type="button" className="vp-boton is-suave co-mas" disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>{isFetchingNextPage ? 'Cargando…' : 'Ver más'}</button>}
    </>
  );
}
