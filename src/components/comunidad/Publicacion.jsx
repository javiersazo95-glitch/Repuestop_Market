import React, { useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { contestPath, ROUTES } from '../../routes/paths';
import { eliminarPublicacion } from '../../services/comunidadApi';
import { haceCuanto } from '../../utils/comunidad';
import { Cargando, ErrorVista, Vacio } from '../vista';
import Conversa, { Fotos, usePublicacion } from './Conversa';
import MenuContenido from './MenuContenido';
import { Marcas, Reacciones } from './Muro';
import { Firma, useDecir } from './Piezas';
import { useMarcar } from './usarComunidad';

/** La página propia de una publicación: a ella llegan los avisos y los enlaces. En la lista, los comentarios se abren ahí mismo. */
export default function Publicacion({ id }) {
  const numero = Number(id);
  const navegar = useNavigate();
  const { decir, nodo } = useDecir();
  const marcar = useMarcar(decir);
  const campo = useRef(null);
  const { data, isPending, isError, error, refetch } = usePublicacion(numero);

  const volver = <Link className="vp-enlace co-volver" to={ROUTES.community}><ArrowLeft size={18} aria-hidden="true" /> Volver a la Comunidad</Link>;
  if (!(numero > 0)) return <div className="vp">{volver}<Vacio titulo="No encontramos esta publicación" /></div>;
  if (isPending) return <div className="vp">{volver}<Cargando filas={2} /></div>;
  if (isError) return <div className="vp">{volver}<ErrorVista titulo="No pudimos abrir esta publicación" onReintentar={refetch}>{error.message}</ErrorVista></div>;

  const { publicacion: p } = data;
  return (
    <div className="vp co-detalle">
      {volver}
      <article className="co-hoja">
        <header><Firma autor={p.autor} detalle={haceCuanto(p.creadoEn)} tamano={52} /><MenuContenido tipo="COMUNIDAD_PUBLICACION" id={p.id} autor={p.autor} propio={p.propia} eliminar={() => eliminarPublicacion(p.id)} onListo={(t, que) => { if (que) navegar(ROUTES.community, { replace: true }); }} /></header>
        <Marcas publicacion={p} />
        <h1>{p.titulo}</h1>
        <p className="co-hoja-texto">{p.texto}</p>
        <Fotos fotos={p.fotos} titulo={p.titulo} />
        {p.concursoId && <Link className="vp-enlace" to={contestPath(p.concursoId)}>Participa en un concurso. Ver cuál <ArrowRight size={16} aria-hidden="true" /></Link>}
        <Reacciones publicacion={p} marcar={marcar} onComentar={() => (campo.current || document.querySelector('.co-invita-campo'))?.focus()} />
      </article>
      <Conversa id={p.id} decir={decir} campoRef={campo} />
      {nodo}
    </div>
  );
}
