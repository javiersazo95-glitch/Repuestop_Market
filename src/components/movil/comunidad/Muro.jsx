import React, { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { personPath, postPath } from '../../../routes/paths';
import { resolveMediaUrl } from '../../../services/api';
import { eliminarPublicacion } from '../../../services/comunidadApi';
import { ETIQUETA_TIPO, haceCuanto } from '../../../utils/comunidad';
import { trasPublicacion } from '../../comunidad/Promocionados';
import { useMarcar, usePublicaciones } from '../../comunidad/usarComunidad';
import { Boton, Cargando, Fallo, Ico, Txt, Vacio } from '../ui';
import Conversa from './Conversa';
import { Cabecera, Cara, MenuDe } from './piezas';

const ICONO_TIPO = { CONSULTA: 'help-circle-outline', CONSEJO: 'bulb-outline', EXPERIENCIA: 'people-outline' };

function Accion({ icono, activa, children, ...resto }) {
  return <button type="button" className={activa ? 'es-activa' : ''} {...resto}><Ico n={icono} s={20} /> {children}</button>;
}

/**
 * Una publicación como en la app. En la lista, los comentarios se abren debajo, ahí mismo; `completa` (en su página) muestra todo el texto y
 * todas las fotos. `onListo(texto, que)`: se eliminó o se bloqueó a quien la escribió.
 */
export function Tarjeta({ publicacion: p, completa, marcar, decir, onListo = decir }) {
  const [abierta, setAbierta] = useState(false);
  const textos = <><Txt v="strong" as={completa ? 'h2' : 'h3'} w={800} l={completa ? undefined : 2}>{p.titulo}</Txt><Txt as="p" c="muted" l={completa ? undefined : 2}>{p.texto}</Txt></>;
  return (
    <article className={`ac-publicacion ${completa ? 'es-completa' : ''}`}>
      <Link to={personPath(p.autor.usuarioId)} aria-label={`Ver perfil de ${p.autor.nombre}`}><Cara autor={p.autor} /></Link>
      <div>
        <Cabecera autor={p.autor} hace={haceCuanto(p.creadoEn)}><MenuDe tipo="COMUNIDAD_PUBLICACION" id={p.id} autor={p.autor} propio={p.propia} eliminar={() => eliminarPublicacion(p.id)} onListo={onListo} /></Cabecera>
        <p className="ac-marcas">
          <span className={`es-${p.tipo.toLowerCase()}`}><Ico n={ICONO_TIPO[p.tipo] || ICONO_TIPO.CONSULTA} s={15} />{ETIQUETA_TIPO[p.tipo]}</span>
          {p.concursoId && <span><Ico n="trophy-outline" s={15} />Concurso</span>}
          {p.vehiculo && <span><Ico n="car-sport-outline" s={15} /><b>{p.vehiculo}</b></span>}
        </p>
        {completa ? <div>{textos}</div> : <Link to={postPath(p.id)} className="ac-contenido"><span>{textos}</span>{p.fotos[0] && <img src={resolveMediaUrl(p.fotos[0])} alt="" loading="lazy" referrerPolicy="no-referrer" />}</Link>}
        {completa && p.fotos.map((f, i) => <img key={f} className="ac-foto" src={resolveMediaUrl(f)} alt={`Foto ${i + 1}`} loading="lazy" referrerPolicy="no-referrer" />)}
        <footer className="ac-pie">
          <Accion icono={p.meGustaMio ? 'thumbs-up' : 'thumbs-up-outline'} activa={p.meGustaMio} aria-pressed={p.meGustaMio} aria-label={`Me gusta, ${p.meGusta}`} onClick={() => marcar({ id: p.id, marca: 'me-gusta', activa: !p.meGustaMio })}>{p.meGusta}</Accion>
          {completa
            ? <span><Ico n="chatbubble-outline" s={20} /> {p.comentarios}<span className="sr-only"> comentarios</span></span>
            : <Accion icono="chatbubble-outline" activa={abierta} aria-expanded={abierta} aria-label={`Comentarios, ${p.comentarios}`} onClick={() => setAbierta((v) => !v)}>{p.comentarios}</Accion>}
          <Accion icono={p.guardada ? 'bookmark' : 'bookmark-outline'} activa={p.guardada} aria-pressed={p.guardada} onClick={() => marcar({ id: p.id, marca: 'guardado', activa: !p.guardada })}>{p.guardada ? 'Guardado' : 'Guardar'}</Accion>
        </footer>
      </div>
      {abierta && <Conversa id={p.id} enLista decir={decir} />}
    </article>
  );
}

/** Publicaciones de a 20. `vacio`: qué decir si no hay ninguna (un texto, o el dibujo entero). `intercalar`: los negocios que pagan por salir entre ellas. */
export default function Muro({ clave, filtro, vacio, decir, intercalar = [] }) {
  const marcar = useMarcar(decir);
  const { lista, isPending, isError, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = usePublicaciones({ clave, filtro });
  if (isPending) return <Cargando filas={3} alto={150} />;
  if (isError) return <Fallo titulo="No pudimos cargar las publicaciones" onReintentar={refetch} />;
  if (!lista.length) return typeof vacio === 'string' ? <Vacio icono="chatbubbles-outline" titulo={vacio} /> : vacio;
  return (
    <>
      <ul className="ap-lista">{lista.map((p, i) => {
        const negocio = trasPublicacion(intercalar, i, lista.length);
        return <Fragment key={p.id}><li><Tarjeta publicacion={p} marcar={marcar} decir={decir} /></li>{negocio && <li>{negocio}</li>}</Fragment>;
      })}</ul>
      {hasNextPage && <Boton tipo="plano" alto="sm" cargando={isFetchingNextPage} onClick={() => fetchNextPage()}>Cargar más</Boton>}
    </>
  );
}
