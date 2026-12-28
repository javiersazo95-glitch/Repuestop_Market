import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ROUTES } from '../../../routes/paths';
import { ETIQUETA_TEMA, ETIQUETA_TIPO } from '../../../utils/comunidad';
import { useDecir } from '../../comunidad/Piezas';
import { NegocioPromocionado, usePromocionados } from '../../comunidad/Promocionados';
import { FilaAccesos, Ico, PantallaApp, Portada as Imagen, Txt } from '../ui';
import BannerConcurso from './BannerConcurso';
import Muro from './Muro';
import Publicar from './Publicar';
import '../../../styles/movil-comunidad.css';

const ORDENES = [['recientes', 'Recientes'], ['comentadas', 'Comentados'], ['destacadas', 'Destacados']];
const aPublicar = (foto) => `${ROUTES.community}?publicar=1${foto ? `&foto=${foto}` : ''}`;

function Guardados() {
  const { decir, nodo } = useDecir();
  return (
    <PantallaApp titulo="Mis guardados" volver={ROUTES.community} className="ac">
      <Muro clave="guardadas" filtro={{ guardadas: true }} vacio="Todavía no has guardado publicaciones" decir={decir} />
      {nodo}
    </PantallaApp>
  );
}

/** Portada, accesos, caja para publicar, filtros y publicaciones. El orden, el tipo y el tema van en la dirección. */
function Feed({ params, setParams }) {
  const { decir, nodo } = useDecir();
  const promocionados = usePromocionados('PUBLICACIONES').map((n) => <NegocioPromocionado key={n.autor.usuarioId} negocio={n} />);
  const pedido = params.get('orden');
  const [orden, setOrden] = useState(() => (ORDENES.some(([id]) => id === pedido) ? pedido : 'recientes'));
  const tipo = ETIQUETA_TIPO[params.get('tipo')] ? params.get('tipo') : null;
  const tema = ETIQUETA_TEMA[params.get('tema')] ? params.get('tema') : null;
  const filtrado = tipo ? ETIQUETA_TIPO[tipo] : tema ? ETIQUETA_TEMA[tema] : null;
  const mostrar = (cual, sinFiltro) => {
    setOrden(cual);
    setParams({ ...(cual === 'recientes' ? {} : { orden: cual }), ...(!sinFiltro && tipo ? { tipo } : {}), ...(!sinFiltro && tema ? { tema } : {}) }, { replace: true, preventScrollReset: true });
  };
  return (
    <PantallaApp marca titulo="Comunidad" className="ac ac-feed" accion={{ icono: 'add', texto: 'Publicar', to: aPublicar() }}>
      <Imagen imagen="/comunidad/portada-feed.webp" proporcion={1290 / 600} alt="Comunidad RepuesTop. Un espacio para amantes de los autos como tú: consejos, concursos, compra y venta, experiencias y proyectos." />
      <FilaAccesos etiqueta="Secciones de la Comunidad" items={[
        ['mis_preguntas', 'Discusiones', { alTocar: () => mostrar('recientes', true) }], ['premios', 'Concursos', { to: ROUTES.contests }],
        ['vehiculos_venta', 'Venta de Vehículos', { to: ROUTES.vehicles }], ['busqueda', 'Búsqueda', { to: ROUTES.people }],
      ].map(([icono, texto, a]) => ({ icono, texto, ...a }))} />
      <div className="ac-caja">
        <i><Ico n="car-sport" s={23} /></i>
        <div>
          <Link to={aPublicar()}><Txt v="caption" c="muted" l={1}>Comparte tu experiencia, duda o consejo...</Txt></Link>
          <Link to={aPublicar('galeria')} aria-label="Publicar con una foto de la galería"><Ico n="image-outline" s={25} /></Link>
          <Link to={aPublicar('camara')} aria-label="Publicar con una foto de la cámara"><Ico n="camera-outline" s={25} /></Link>
        </div>
      </div>
      <div className="ac-orden" role="tablist" aria-label="Orden de las publicaciones">{ORDENES.map(([id, texto]) => <button key={id} type="button" role="tab" aria-selected={orden === id} onClick={() => mostrar(id)}>{texto}</button>)}</div>
      <div className="ac-bajo">
        {filtrado && <button type="button" className="ac-filtro" aria-label={`Quitar filtro ${filtrado}`} onClick={() => mostrar(orden, true)}>{filtrado}<Ico n="close" s={14} /></button>}
        <Link to={`${ROUTES.community}?ver=guardados`} className="ap-enlace"><Ico n="bookmark-outline" s={16} /> Mis guardados</Link>
      </div>
      <BannerConcurso />
      <Muro key={orden} clave={orden} intercalar={promocionados} filtro={{ orden, ...(tipo ? { tipo } : {}), ...(tema ? { tema } : {}) }} vacio={orden === 'destacadas' ? 'Todavía no hay publicaciones destacadas' : 'Todavía no hay publicaciones. ¡Escribe la primera!'} decir={decir} />
      {nodo}
    </PantallaApp>
  );
}

/** La Comunidad en el celular (`FeedComunidad`). `?ver=guardados` y `?publicar=1` (con `&concurso=` al participar) son pantallas propias: el botón de volver las cierra. */
export default function Portada() {
  const [params, setParams] = useSearchParams();
  if (params.get('publicar')) return <Publicar concursoId={Number(params.get('concurso')) || null} foto={params.get('foto')} tipo={ETIQUETA_TIPO[params.get('tipo')] && params.get('tipo')} />;
  if (params.get('ver') === 'guardados') return <Guardados />;
  return <Feed params={params} setParams={setParams} />;
}
