import React, { lazy, Suspense, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, CalendarPlus, CarFront, ChevronLeft, ChevronRight, CornerDownRight, Info, MessageCircle, Package, PenLine, Stethoscope, Truck, Wrench } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { auctionDetailPath, contestPath, productPath, ROUTES, tallerPath, vehicleSalePath } from '../../routes/paths';
import { resolveMediaUrl } from '../../services/api';
import { eliminarComentario, eliminarPublicacion, obtenerPublicacion } from '../../services/comunidadApi';
import { ETIQUETA_RESPUESTA, haceCuanto } from '../../utils/comunidad';
import { EMPTY_ASSISTANT_CONTEXT, orderPrefill, toAssistantContext } from '../../utils/partAssistant';
import { lineaDatos, precioAvisoTexto } from '../../utils/ventas';
import { Cargando, ErrorVista, FotoVista, HojaVista, Vacio } from '../vista';
import MenuContenido from './MenuContenido';
import { Marcas, Reacciones } from './Muro';
import { AvisoSuspendido, useNormas } from './Normas';
import { Firma, useDecir } from './Piezas';
import Responder from './Responder';
import { useCuentaId, useMarcar } from './usarComunidad';

const CreateAuctionModal = lazy(() => import('../CreateAuctionModal'));

const ICONO_RESPUESTA = { LO_TENGO: Package, LO_PUEDO_TRAER: Truck, DIAGNOSTICO: Stethoscope, RECOMENDACION: Wrench };

function Fotos({ fotos, titulo }) {
  const [ver, setVer] = useState(null);
  if (!fotos.length) return null;
  const mover = (paso) => setVer((n) => (n + paso + fotos.length) % fotos.length);
  return (
    <>
      <div className={`co-fotos son-${Math.min(4, fotos.length)}`}>{fotos.map((f, i) => <button key={f} type="button" onClick={() => setVer(i)} aria-label={`Ver la foto ${i + 1} en grande`}><img src={resolveMediaUrl(f)} alt="" loading="lazy" referrerPolicy="no-referrer" /></button>)}</div>
      {ver != null && (
        <HojaVista ancha className="co-visor" titulo={`Foto ${ver + 1} de ${fotos.length}`} onCerrar={() => setVer(null)} pie={fotos.length > 1 && <><button type="button" className="vp-boton is-suave" onClick={() => mover(-1)}><ChevronLeft size={18} aria-hidden="true" /> Anterior</button><button type="button" className="vp-boton is-suave" onClick={() => mover(1)}>Siguiente <ChevronRight size={18} aria-hidden="true" /></button></>}>
          <img src={resolveMediaUrl(fotos[ver])} alt={`${titulo}, foto ${ver + 1}`} referrerPolicy="no-referrer" />
        </HojaVista>
      )}
    </>
  );
}

/** Lo que trae una respuesta además del texto: el repuesto, el plazo, el aviso del taller o el auto que se ofrece. */
function Ofrecido({ comentario: c, rol }) {
  const navegar = useNavigate();
  const [encargar, setEncargar] = useState(false);
  const esNegocio = rol === 'SELLER';
  if (c.tipo === 'LO_TENGO' && c.producto) {
    return (
      <Link className="co-ofrecido" to={productPath({ id: c.producto.id, nombre: c.producto.nombre })}>
        <span><FotoVista src={resolveMediaUrl(c.producto.imagenUrl)} /></span>
        <span><b>{c.producto.nombre}</b><small>{c.producto.disponible ? 'Disponible en su tienda' : 'Ya no está disponible'}</small></span>
        <em>Ver precio <ArrowRight size={16} aria-hidden="true" /></em>
      </Link>
    );
  }
  if (c.tipo === 'LO_PUEDO_TRAER') {
    return (
      <div className="co-ofrecido">
        <span><Truck size={24} aria-hidden="true" /></span>
        <span><b>{c.repuesto}</b><small>Llega en {c.plazoDias} {c.plazoDias === 1 ? 'día' : 'días'}</small></span>
        {!c.propio && !esNegocio && <button type="button" className="vp-boton is-suave" onClick={() => setEncargar(true)}>Pedir cotización</button>}
        {!c.propio && !esNegocio && <small>Tu pedido lo ven todas las tiendas, también esta.</small>}
        {encargar && (
          <Suspense fallback={null}>
            <CreateAuctionModal isOpen prefill={orderPrefill(toAssistantContext({ ...EMPTY_ASSISTANT_CONTEXT, repuesto: c.repuesto }), null)} onClose={() => setEncargar(false)} onSuccess={(creado) => { setEncargar(false); if (creado?.id) navegar(auctionDetailPath(creado.id)); }} />
          </Suspense>
        )}
      </div>
    );
  }
  if (c.tipo === 'DIAGNOSTICO' || c.tipo === 'RECOMENDACION') {
    return (
      <div className="co-orienta">
        <p><Info size={17} aria-hidden="true" /> Es una orientación: no reemplaza la revisión de tu auto.</p>
        {!c.propio && !esNegocio && c.autor.tallerId && <Link className="vp-boton is-suave" to={tallerPath({ id: c.autor.tallerId, name: c.autor.nombre })}><CalendarPlus size={18} aria-hidden="true" /> Agendar con este taller</Link>}
      </div>
    );
  }
  if (c.vehiculoEnVenta) {
    const v = c.vehiculoEnVenta;
    return (
      <Link className="co-ofrecido" to={vehicleSalePath(v.id)}>
        <span><FotoVista src={resolveMediaUrl(v.imagenUrl)} icono={CarFront} /></span>
        <span><b>{v.titulo}</b><small>{lineaDatos({ anio: v.anio, km: v.km, combustible: null })}</small><strong>{precioAvisoTexto(v.precio)}</strong></span>
        <em>Ver auto <ArrowRight size={16} aria-hidden="true" /></em>
      </Link>
    );
  }
  return null;
}

export default function Publicacion({ id }) {
  const numero = Number(id);
  const cuenta = useCuentaId();
  const { user, role } = useAuth();
  const navegar = useNavigate();
  const cliente = useQueryClient();
  const { decir, nodo } = useDecir();
  const marcar = useMarcar(decir);
  const { yo, exigir, hojaNormas } = useNormas();
  const [respondeA, setRespondeA] = useState(null);
  const campo = useRef(null);
  const clave = ['comunidad', cuenta, 'publicacion', numero];
  const { data, isPending, isError, error, refetch } = useQuery({ queryKey: clave, queryFn: () => obtenerPublicacion(numero), enabled: numero > 0, retry: false });

  const volver = <Link className="vp-enlace co-volver" to={ROUTES.community}><ArrowLeft size={18} aria-hidden="true" /> Volver a la Comunidad</Link>;
  if (!(numero > 0)) return <div className="vp">{volver}<Vacio titulo="No encontramos esta publicación" /></div>;
  if (isPending) return <div className="vp">{volver}<Cargando filas={2} /></div>;
  if (isError) return <div className="vp">{volver}<ErrorVista titulo="No pudimos abrir esta publicación" onReintentar={refetch}>{error.message}</ErrorVista></div>;

  const { publicacion: p, comentarios } = data;
  const recargar = () => { cliente.invalidateQueries({ queryKey: clave }); cliente.invalidateQueries({ queryKey: ['comunidad', cuenta, 'publicaciones'] }); cliente.invalidateQueries({ queryKey: ['comunidad', cuenta, 'temas'] }); cliente.invalidateQueries({ queryKey: ['comunidad', cuenta, 'sin-responder'] }); };
  const alListoPublicacion = () => navegar(ROUTES.community, { replace: true });
  const ids = new Set(comentarios.map((c) => c.id));
  const raices = comentarios.filter((c) => !c.respondeAId || !ids.has(c.respondeAId));
  const enviado = (nuevo) => {
    setRespondeA(null);
    recargar();
    decir('Comentario publicado');
    setTimeout(() => document.getElementById(`comentario-${nuevo?.id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 600);
  };

  const pintar = (c, hijo) => {
    const Icono = ICONO_RESPUESTA[c.tipo];
    const respuestas = hijo ? [] : comentarios.filter((x) => x.respondeAId === c.id);
    return (
      <li key={c.id} id={`comentario-${c.id}`} className={`co-comentario is-${c.tipo.toLowerCase()}`}>
        <header><Firma autor={c.autor} detalle={haceCuanto(c.creadoEn)} tamano={hijo ? 36 : 44} /><MenuContenido tipo="COMUNIDAD_COMENTARIO" id={c.id} autor={c.autor} propio={c.propio} eliminar={() => eliminarComentario(c.id)} onListo={(t) => { recargar(); decir(t); }} /></header>
        {Icono && <p className="co-sello"><Icono size={17} aria-hidden="true" /> {ETIQUETA_RESPUESTA[c.tipo]}</p>}
        <p className="co-comentario-texto">{c.texto}</p>
        <Ofrecido comentario={c} rol={role} />
        {!hijo && yo && !yo.suspendido && respondeA?.id !== c.id && <button type="button" className="vp-enlace" onClick={() => exigir(() => setRespondeA(c))}><CornerDownRight size={17} aria-hidden="true" /> Responder</button>}
        {respuestas.length > 0 && <ul>{respuestas.map((r) => pintar(r, true))}</ul>}
        {respondeA?.id === c.id && <Responder yo={yo} publicacionId={p.id} respondeA={c} onCancelar={() => setRespondeA(null)} onEnviado={enviado} />}
      </li>
    );
  };

  return (
    <div className="vp co-detalle">
      {volver}
      <article className="co-hoja">
        <header><Firma autor={p.autor} detalle={haceCuanto(p.creadoEn)} tamano={52} /><MenuContenido tipo="COMUNIDAD_PUBLICACION" id={p.id} autor={p.autor} propio={p.propia} eliminar={() => eliminarPublicacion(p.id)} onListo={(t, que) => { if (que) alListoPublicacion(); }} /></header>
        <Marcas publicacion={p} />
        <h1>{p.titulo}</h1>
        <p className="co-hoja-texto">{p.texto}</p>
        <Fotos fotos={p.fotos} titulo={p.titulo} />
        {p.concursoId && <Link className="vp-enlace" to={contestPath(p.concursoId)}>Participa en un concurso. Ver cuál <ArrowRight size={16} aria-hidden="true" /></Link>}
        <Reacciones publicacion={p} marcar={marcar} onComentar={() => (campo.current ? campo.current.focus() : exigir(() => undefined))} />
      </article>

      <section className="co-conversa" aria-label="Comentarios">
        <h2>{comentarios.length ? `${comentarios.length} ${comentarios.length === 1 ? 'comentario' : 'comentarios'}` : 'Sé la primera persona en responder'}</h2>
        <AvisoSuspendido yo={yo} />
        {yo && !yo.suspendido && (yo.normasAceptadas
          ? <Responder yo={yo} publicacionId={p.id} sellerId={user?.sellerId} onEnviado={enviado} campoRef={campo} />
          : <button type="button" className="co-invita-campo" onClick={() => exigir(() => setTimeout(() => campo.current?.focus(), 60))}><PenLine size={18} aria-hidden="true" /> Escribe tu comentario</button>)}
        {comentarios.length > 0
          ? <ul className="co-comentarios">{raices.map((c) => pintar(c))}</ul>
          : <p className="co-nadie"><MessageCircle size={20} aria-hidden="true" /> Aún nadie responde. Lo que sepas puede servir.</p>}
      </section>
      {hojaNormas}
      {nodo}
    </div>
  );
}
