import React, { lazy, Suspense, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { auctionDetailPath, personPath, productPath, tallerPath, vehicleSalePath } from '../../../routes/paths';
import { resolveMediaUrl } from '../../../services/api';
import { eliminarComentario } from '../../../services/comunidadApi';
import { ETIQUETA_RESPUESTA, haceCuanto } from '../../../utils/comunidad';
import { EMPTY_ASSISTANT_CONTEXT, orderPrefill, toAssistantContext } from '../../../utils/partAssistant';
import { lineaDatos, precioTexto } from '../../../utils/ventas';
import { usePublicacion } from '../../comunidad/Conversa';
import { useMiComunidad, useRecargarPublicacion } from '../../comunidad/usarComunidad';
import { Boton, Cargando, Fallo, Ico, Txt } from '../ui';
import Escribir from './Escribir';
import Normas, { Suspendido } from './Normas';
import { Cabecera, Cara, MenuDe } from './piezas';

const CreateAuctionModal = lazy(() => import('../../CreateAuctionModal'));
const ICONO = { LO_TENGO: 'checkmark-circle', LO_PUEDO_TRAER: 'time', DIAGNOSTICO: 'pulse', RECOMENDACION: 'thumbs-up' };
// Bajo la tarjeta se parte con estos; el resto se abre con «Ver más comentarios».
const PRIMEROS = 3;

/** Lo que una tienda o un taller ofrece dentro de un comentario, con el botón para actuar. */
function Destacada({ comentario: c, esTienda }) {
  const ir = useNavigate();
  const [encargar, setEncargar] = useState(false);
  if (!ICONO[c.tipo]) return null;
  const deTienda = c.tipo === 'LO_TENGO' || c.tipo === 'LO_PUEDO_TRAER';
  const producto = c.tipo === 'LO_TENGO' && c.producto;
  const fila = producto && (
    <>
      {producto.imagenUrl ? <img src={resolveMediaUrl(producto.imagenUrl)} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <i><Ico n="cube-outline" s={18} c="var(--p)" /></i>}
      <span><Txt v="caption" w={700} l={2}>{producto.nombre}</Txt><Txt v="label" c={producto.disponible ? 'primary' : 'muted'}>{producto.disponible ? 'Ver repuesto' : 'Ya no está disponible'}</Txt></span>
      {producto.disponible && <Ico n="chevron-forward" s={16} c="var(--p)" />}
    </>
  );
  return (
    <div className={`ac-destacada ${deTienda ? 'es-tienda' : ''}`}>
      <Txt v="label" w={800} as="strong"><Ico n={ICONO[c.tipo]} s={15} /> {ETIQUETA_RESPUESTA[c.tipo]}</Txt>
      {producto && (producto.disponible ? <Link to={productPath({ id: producto.id, nombre: producto.nombre })} className="ac-producto">{fila}</Link> : <div className="ac-producto">{fila}</div>)}
      {c.tipo === 'LO_PUEDO_TRAER' && (
        <>
          <Txt v="caption">{c.repuesto} · en {c.plazoDias} {c.plazoDias === 1 ? 'día' : 'días'}</Txt>
          {!esTienda && !c.propio && <><Boton alto="sm" onClick={() => setEncargar(true)}>Pedir cotización</Boton><Txt v="label" c="muted">Abre Encargar: tu pedido lo ven todas las tiendas, también esta.</Txt></>}
        </>
      )}
      {!deTienda && (
        <>
          <Txt v="label" c="muted">Orientativo: no reemplaza la revisión de tu vehículo.</Txt>
          {c.autor.tallerId && !c.propio && !esTienda && <Boton alto="sm" to={tallerPath({ id: c.autor.tallerId, name: c.autor.nombre })}>Agendar con este taller</Boton>}
        </>
      )}
      {encargar && (
        <Suspense fallback={null}>
          <CreateAuctionModal isOpen prefill={orderPrefill(toAssistantContext({ ...EMPTY_ASSISTANT_CONTEXT, repuesto: c.repuesto }), null)} onClose={() => setEncargar(false)} onSuccess={(creado) => { setEncargar(false); if (creado?.id) ir(auctionDetailPath(creado.id)); }} />
        </Suspense>
      )}
    </div>
  );
}

/** El auto en venta que alguien ofrece en su comentario. */
function AutoOfrecido({ vehiculo: v }) {
  return (
    <Link to={vehicleSalePath(v.id)} className="ac-ofrecido" aria-label={`Vehículo en venta: ${v.titulo}, ${precioTexto(v.precio)}`}>
      {v.imagenUrl ? <img src={resolveMediaUrl(v.imagenUrl)} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <i><Ico n="car-sport" s={24} /></i>}
      <span><Txt v="label" c="primary">En venta</Txt><Txt w={800} l={1}>{v.titulo}</Txt><Txt v="caption" c="muted" l={1}>{lineaDatos({ anio: v.anio, km: v.km, combustible: null })}</Txt><Txt w={800} c="primary">{precioTexto(v.precio)}</Txt></span>
      <Ico n="chevron-forward" s={18} c="var(--p)" />
    </Link>
  );
}

/**
 * Los comentarios de una publicación y el cuadro para escribir. `enLista`: abiertos bajo la tarjeta, con los primeros a la vista; si no, van
 * completos en la página de la publicación, con el cuadro pegado abajo.
 */
export default function Conversa({ id, enLista, decir }) {
  const { user, role } = useAuth();
  const { data: yo } = useMiComunidad();
  const recargar = useRecargarPublicacion(id);
  const { data, isPending, isError, error, refetch } = usePublicacion(id);
  const [respondeA, setRespondeA] = useState(null);
  const [todos, setTodos] = useState(!enLista);
  const campo = useRef(null);

  if (isPending) return <div className="ac-conversa"><Cargando filas={enLista ? 1 : 2} alto={84} /></div>;
  if (isError) return <div className="ac-conversa"><Fallo titulo="No pudimos cargar los comentarios" onReintentar={refetch}>{error.message}</Fallo></div>;

  const { comentarios } = data;
  // Los comentarios con sus respuestas debajo; una respuesta cuyo comentario ya no se ve queda suelta.
  const ids = new Set(comentarios.map((c) => c.id));
  const raices = comentarios.filter((c) => !c.respondeAId || !ids.has(c.respondeAId));
  const visibles = todos ? raices : raices.slice(0, PRIMEROS);
  const puede = Boolean(yo?.normasAceptadas && !yo.suspendido);
  const responder = (c) => { setRespondeA(c); campo.current?.focus(); };
  const enviado = (nuevo) => {
    setRespondeA(null);
    setTodos(true);
    recargar();
    decir('Comentario publicado');
    setTimeout(() => document.getElementById(`comentario-${nuevo?.id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 600);
  };
  const fila = (c, respuesta) => (
    <li key={c.id} id={`comentario-${c.id}`} className={`ac-comentario ${respuesta ? 'es-respuesta' : ''}`}>
      <Link to={personPath(c.autor.usuarioId)} aria-label={`Ver perfil de ${c.autor.nombre}`}><Cara autor={c.autor} s={respuesta ? 28 : 34} /></Link>
      <div>
        <Cabecera chica autor={c.autor} hace={haceCuanto(c.creadoEn)}><MenuDe tipo="COMUNIDAD_COMENTARIO" id={c.id} autor={c.autor} propio={c.propio} eliminar={() => eliminarComentario(c.id)} onListo={(t) => { recargar(); decir(t); }} /></Cabecera>
        <Txt v="caption" as="p">{c.texto}</Txt>
        <Destacada comentario={c} esTienda={role === 'SELLER'} />
        {c.vehiculoEnVenta && <AutoOfrecido vehiculo={c.vehiculoEnVenta} />}
        {puede && <button type="button" className="ap-enlace" aria-label={`Responder a ${c.autor.nombre}`} onClick={() => responder(c)}>Responder</button>}
      </div>
    </li>
  );

  return (
    <section className={`ac-conversa ${enLista ? 'en-lista' : ''}`} aria-label="Comentarios">
      <Txt v={enLista ? 'label' : 'h3'} as="h3" c={enLista ? 'muted' : undefined}>{comentarios.length ? `Comentarios (${comentarios.length})` : 'Sin comentarios todavía'}</Txt>
      {raices.length > 0 && <ul>{visibles.flatMap((c) => [fila(c), ...comentarios.filter((x) => x.respondeAId === c.id).map((r) => fila(r, true))])}</ul>}
      {raices.length > visibles.length && <button type="button" className="ap-enlace" onClick={() => setTodos(true)}>Ver más comentarios ({raices.length - visibles.length})</button>}
      <Suspendido yo={yo} />
      {yo && !yo.normasAceptadas && !yo.suspendido && <Normas yo={yo} />}
      {puede && <Escribir yo={yo} publicacionId={id} sellerId={user?.sellerId} respondeA={respondeA} onDejar={() => setRespondeA(null)} onEnviado={enviado} campoRef={campo} />}
    </section>
  );
}
