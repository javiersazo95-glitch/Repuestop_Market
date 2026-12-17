import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CalendarPlus, CarFront, ChevronLeft, ChevronRight, CornerDownRight, Info, MessageCircle, Package, PenLine, Stethoscope, Truck, Wrench } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { auctionDetailPath, productPath, tallerPath, vehicleSalePath } from '../../routes/paths';
import { resolveMediaUrl } from '../../services/api';
import { eliminarComentario, obtenerPublicacion } from '../../services/comunidadApi';
import { ETIQUETA_RESPUESTA, haceCuanto } from '../../utils/comunidad';
import { EMPTY_ASSISTANT_CONTEXT, orderPrefill, toAssistantContext } from '../../utils/partAssistant';
import { lineaDatos, precioAvisoTexto } from '../../utils/ventas';
import { Cargando, ErrorVista, FotoVista, HojaVista } from '../vista';
import MenuContenido from './MenuContenido';
import { AvisoSuspendido, useNormas } from './Normas';
import { Firma } from './Piezas';
import Responder from './Responder';
import { useCuentaId } from './usarComunidad';

const CreateAuctionModal = lazy(() => import('../CreateAuctionModal'));

const ICONO_RESPUESTA = { LO_TENGO: Package, LO_PUEDO_TRAER: Truck, DIAGNOSTICO: Stethoscope, RECOMENDACION: Wrench };

// En la lista se parte con estas; el resto se abre con «Ver más comentarios».
const PRIMEROS = 3;

/** Las fotos de una publicación; al tocar una se ve en grande. */
export function Fotos({ fotos, titulo }) {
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

/** La publicación con sus comentarios, como la entrega el servidor. */
export function usePublicacion(id) {
  const cuenta = useCuentaId();
  return useQuery({ queryKey: ['comunidad', cuenta, 'publicacion', id], queryFn: () => obtenerPublicacion(id), enabled: id > 0, retry: false });
}

/**
 * Los comentarios de una publicación y el cuadro para responder. `enLista`: abiertos bajo la tarjeta, con los primeros a la
 * vista y el cuadro al final; si no, van completos en la página de la publicación. `campoRef` es el cuadro de texto.
 */
export default function Conversa({ id, enLista = false, decir, campoRef }) {
  const cuenta = useCuentaId();
  const { user, role } = useAuth();
  const cliente = useQueryClient();
  const { yo, exigir, hojaNormas } = useNormas();
  const [respondeA, setRespondeA] = useState(null);
  const [todos, setTodos] = useState(!enLista);
  const propio = useRef(null);
  const campo = campoRef || propio;
  const { data, isPending, isError, error, refetch } = usePublicacion(id);
  const puedeEscribir = Boolean(data && yo && !yo.suspendido && yo.normasAceptadas);
  // Al abrir desde la lista se puede escribir de inmediato; en el celular no, porque el teclado taparía los comentarios.
  useEffect(() => { if (enLista && puedeEscribir && window.matchMedia('(pointer: fine)').matches) campo.current?.focus({ preventScroll: true }); }, [enLista, puedeEscribir, campo]);

  if (isPending) return <Cargando filas={1} texto="Cargando los comentarios…" />;
  if (isError) return <ErrorVista titulo="No pudimos cargar los comentarios" onReintentar={refetch}>{error.message}</ErrorVista>;

  const { comentarios } = data;
  const recargar = () => ['publicacion', 'publicaciones', 'temas', 'sin-responder'].forEach((que) => cliente.invalidateQueries({ queryKey: ['comunidad', cuenta, que, ...(que === 'publicacion' ? [id] : [])] }));
  const ids = new Set(comentarios.map((c) => c.id));
  const raices = comentarios.filter((c) => !c.respondeAId || !ids.has(c.respondeAId));
  const visibles = todos ? raices : raices.slice(0, PRIMEROS);
  const enviado = (nuevo) => {
    setRespondeA(null);
    setTodos(true);
    recargar();
    decir('Comentario publicado');
    setTimeout(() => document.getElementById(`comentario-${nuevo?.id}`)?.scrollIntoView({ block: enLista ? 'nearest' : 'center', behavior: 'smooth' }), 600);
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
        {respondeA?.id === c.id && <Responder yo={yo} publicacionId={id} respondeA={c} onCancelar={() => setRespondeA(null)} onEnviado={enviado} />}
      </li>
    );
  };

  const lista = raices.length > 0
    ? <ul className="co-comentarios">{visibles.map((c) => pintar(c))}</ul>
    : <p className="co-nadie"><MessageCircle size={20} aria-hidden="true" /> Aún nadie responde. Lo que sepas puede servir.</p>;
  const cuadro = yo && !yo.suspendido && (yo.normasAceptadas
    ? <Responder yo={yo} publicacionId={id} sellerId={user?.sellerId} onEnviado={enviado} campoRef={campo} />
    : <button type="button" className="co-invita-campo" onClick={() => exigir(() => setTimeout(() => campo.current?.focus(), 60))}><PenLine size={18} aria-hidden="true" /> Escribe tu comentario</button>);

  return (
    <section className={`co-conversa ${enLista ? 'en-lista' : ''}`} aria-label="Comentarios">
      {!enLista && <h2>{comentarios.length ? `${comentarios.length} ${comentarios.length === 1 ? 'comentario' : 'comentarios'}` : 'Sé la primera persona en responder'}</h2>}
      <AvisoSuspendido yo={yo} />
      {enLista ? <>{lista}{raices.length > visibles.length && <button type="button" className="vp-enlace" onClick={() => setTodos(true)}>Ver más comentarios ({raices.length - visibles.length})</button>}{cuadro}</> : <>{cuadro}{lista}</>}
      {hojaNormas}
    </section>
  );
}
