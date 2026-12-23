import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Award, Check, Clapperboard, Clock, Flame, Loader2, PlusCircle, ShoppingBag, Star, X } from 'lucide-react';
import {
  avisoTienditaVistoApi, getMisComprasTienditaApi, getStoreProductsApi, pedirReelTienditaApi, usarCompraTienditaApi,
} from '../../services/api';
import { getMyAuctionRequests } from '../../services/auctionApi';
import { getMyFaults } from '../../services/faultApi';
import { apiErrorMessage } from '../../services/walletStorage';
import { RepuestinAvatar } from '../assistant/AssistantBits';
import { abrirTiendita } from './Tiendita';
import { diaMes, porId } from './catalogo';
import '../../styles/tienda-invitacion.css';
import './compra-lista.css';

const CLAVE = ['tiendita', 'mis-compras'];

/** Dónde se usa cada pieza y qué decirle a quien la compró. `ir` es un destino que resuelve quien muestra la tarjeta. */
const USO = {
  'perfil-home': { dice: 'Ya sales en la portada del inicio', ir: 'inicio', boton: 'Verme en el inicio' },
  'perfil-directorio': { dice: 'Ya vas primero en el directorio', ir: 'directorio', boton: 'Ver el directorio' },
  'perfil-comunidad': { dice: 'Registrado: te destacamos en los bordes de la Comunidad', ir: 'comunidad', boton: 'Ir a la Comunidad' },
  'perfil-personas': { dice: 'Registrado: te sugerimos en «Personas» de la Comunidad', ir: 'comunidad', boton: 'Ir a la Comunidad' },
  'taller-compra': { dice: 'Ya sales primero cuando alguien de tu zona compra un repuesto que instalas', ir: 'perfil', boton: 'Ver mi perfil' },
  'reel-home': { dice: 'Tu reel saldrá en la franja de videos del inicio', ir: 'inicio', boton: 'Ver el inicio' },
  'informe-dealer': { dice: 'Tienes un informe por usar', ir: 'informes', boton: 'Revisar un auto' },
  informe: { dice: 'Tienes un informe por usar', ir: 'informes', boton: 'Revisar un auto' },
  'pack-informes': { dice: 'Tienes 3 informes por usar', ir: 'informes', boton: 'Revisar un auto' },
  productos: { dice: 'Ya tienes 500 repuestos más en tu cupo', ir: 'productos', boton: 'Subir repuestos' },
  autos: { dice: 'Ya puedes publicar 5 autos más', ir: 'autos', boton: 'Publicar un auto' },
  vehiculo: { dice: 'Ya tienes un auto más en tu Garage', ir: 'garage', boton: 'Ir a mi Garage' },
  viajes: { dice: 'Se usan en la app, después de los de tu plan, y no vencen', ir: 'garage', boton: 'Ir a mi Garage' },
  conversaciones: { dice: 'Se usan después de las de tu plan y no vencen', ir: 'garage', boton: 'Ir a mi Garage' },
  citas: { dice: 'Quedó registrado: 10 citas más este mes', ir: 'citas', boton: 'Ver mi agenda' },
};
const ELEGIR = {
  REPUESTO: { pide: 'Elige el repuesto que quieres destacar', vacio: 'Aún no tienes repuestos publicados.', ir: 'productos', boton: 'Subir un repuesto' },
  ENCARGO: { pide: 'Elige el encargo que quieres destacar', vacio: 'Aún no tienes encargos abiertos.', ir: 'subastas', boton: 'Crear un encargo' },
  FALLA: { pide: 'Elige la falla que quieres destacar', vacio: 'Aún no tienes fallas publicadas.', ir: 'mis_fallas', boton: 'Publicar una falla' },
};

/** Lo que aún pide algo de la persona: elegir dónde se usa o contar su reel. */
const pendiente = (c) => c.estado === 'PAGADO' && c.activa !== false && ((c.porUso && !c.usadoEn) || (c.traeReel && !c.reelPedido));

/**
 * Después de comprar en la Tiendita, Repuestín muestra en la portada del perfil qué se compró, dónde quedó y el acceso directo
 * para usarlo. Sigue a la vista mientras algo espere a la persona (elegir el repuesto, contar el reel) o no lo haya visto.
 * Una cosa a la vez en la portada: si no hay nada que mostrar, va `alternativa` (la invitación a personalizar la tienda).
 */
export default function CompraLista({ perfil, sellerId, onIr, alternativa = null }) {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const vuelta = new URLSearchParams(location.search).get('tiendita');
  const [cerrada, setCerrada] = useState(false);
  const { data } = useQuery({
    queryKey: CLAVE,
    queryFn: ({ signal }) => getMisComprasTienditaApi({ signal }),
    retry: false,
    staleTime: 20 * 1000,
    // Mientras Flow confirma, se vuelve a mirar seguido: la tarjeta pasa sola de «confirmando» a «lista».
    refetchInterval: (q) => ((Array.isArray(q.state.data) ? q.state.data : []).some((c) => c.estado === 'PENDIENTE') ? 4000 : false),
  });
  const compras = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const pagadas = compras.filter((c) => c.estado === 'PAGADO');
  const confirmando = compras.filter((c) => c.estado === 'PENDIENTE');
  const nuevas = pagadas.filter((c) => !c.avisoVisto);
  const porHacer = pagadas.filter(pendiente);
  const rechazada = vuelta === 'rechazada' && !confirmando.length;

  // La URL de vuelta de Flow se limpia para que recargar no repita el aviso.
  useEffect(() => {
    if (!vuelta) return;
    const p = new URLSearchParams(location.search);
    p.delete('tiendita');
    navigate({ pathname: location.pathname, search: p.toString() ? `?${p}` : '' }, { replace: true });
  }, [vuelta]); // eslint-disable-line react-hooks/exhaustive-deps
  const [vino] = useState(vuelta);

  const visibles = nuevas.length ? nuevas.concat(porHacer.filter((c) => !nuevas.includes(c))) : porHacer;
  if (cerrada) return alternativa;
  if (!rechazada && !confirmando.length && !visibles.length && vino !== 'pendiente') return alternativa;

  const listo = async () => {
    setCerrada(true);
    if (nuevas.length) {
      await avisoTienditaVistoApi().catch(() => {});
      queryClient.invalidateQueries({ queryKey: CLAVE });
    }
  };

  let titulo;
  let texto;
  if (rechazada) {
    titulo = 'El pago no se completó';
    texto = 'No se cobró nada. Tu bolsa te espera en la Tiendita cuando quieras intentarlo de nuevo.';
  } else if (confirmando.length && !visibles.length) {
    titulo = 'Estamos confirmando tu pago';
    texto = 'Flow nos avisa en unos segundos. Apenas llegue, te muestro aquí lo que compraste y cómo usarlo.';
  } else if (nuevas.length) {
    titulo = '¡Listo! Tu compra ya está activa';
    texto = porHacer.length
      ? 'Esto es lo que compraste y dónde quedó. Te falta un paso en lo marcado: hazlo aquí mismo.'
      : 'Esto es lo que compraste y dónde quedó. Tócalo para ir directo a usarlo.';
  } else {
    titulo = porHacer.length === 1 ? 'Te queda un paso para usar tu compra' : `Te quedan ${porHacer.length} pasos para usar tus compras`;
    texto = 'Lo pagaste en la Tiendita y está esperándote. Hazlo aquí mismo, toma un minuto.';
  }

  return (
    <section className={`cl ${rechazada ? 'is-rechazada' : ''}`} aria-label="Repuestín te muestra lo que compraste en la Tiendita">
      <span className="cl-cara" aria-hidden="true"><RepuestinAvatar size={92} /></span>
      <div className="cl-cuerpo">
        <div className="cl-texto">
          <strong>{titulo}</strong>
          <p>{texto}</p>
        </div>
        {rechazada ? (
          <div className="cl-acciones">
            <button type="button" className="cl-ir" onClick={() => { setCerrada(true); abrirTiendita(); }}><ShoppingBag size={16} aria-hidden="true" /> Volver a la Tiendita</button>
          </div>
        ) : (
          <ul className="cl-lista">
            {confirmando.map((c) => (
              <li key={c.id} className="is-confirmando"><Loader2 className="cl-gira" size={18} aria-hidden="true" /><span><b>{c.titulo}</b><small>Confirmando el pago…</small></span></li>
            ))}
            {visibles.map((c) => <Compra key={c.id} compra={c} perfil={perfil} sellerId={sellerId} onIr={onIr} />)}
          </ul>
        )}
      </div>
      <div className="cl-cierre">
        {!rechazada && visibles.length > 0 && <button type="button" className="cl-visto" onClick={listo}><Check size={16} aria-hidden="true" /> Ya lo vi</button>}
        <button type="button" className="cl-cerrar" onClick={() => setCerrada(true)} aria-label="Cerrar por ahora" title="Cerrar por ahora"><X size={18} /></button>
      </div>
    </section>
  );
}

/** Una compra: qué es, hasta cuándo, y el acceso directo (o el paso que falta, aquí mismo). */
function Compra({ compra, perfil, sellerId, onIr }) {
  const oferta = porId(compra.oferta);
  const tono = oferta?.tono || '#0F4EC2';
  const hasta = compra.vigenteHasta ? `hasta el ${diaMes(compra.vigenteHasta)}` : '';
  // Un pack: lo primero que trae con efecto visible.
  const pieza = (compra.piezas || []).find((p) => USO[p]) || compra.oferta;
  const uso = USO[pieza];
  const elegir = compra.porUso && !compra.usadoEn ? ELEGIR[compra.porUso] : null;
  const reel = compra.traeReel && !compra.reelPedido;

  return (
    <li style={{ '--tono': tono }} className={pendiente(compra) ? 'is-pide' : ''}>
      <i aria-hidden="true">{React.createElement(ICONO[oferta?.categoria] || ShoppingBag, { size: 18 })}</i>
      <span>
        <b>{compra.titulo}</b>
        <small>
          {compra.usadoEn ? `En «${compra.usadoDetalle || 'lo que elegiste'}»` : uso ? uso.dice : compra.traeReel ? 'Lo armamos con lo que nos cuentes' : 'Activo'}
          {hasta && <span className="cl-hasta"><Clock size={11} aria-hidden="true" /> {hasta}</span>}
          {compra.traeReel && compra.reelPedido && <> · Reel: {etiquetaReel(compra.reelEstado)}</>}
        </small>
        {elegir && <Elegir key={compra.porUso} compra={compra} pide={elegir} sellerId={sellerId} onIr={onIr} />}
        {reel && <PedirReel compra={compra} perfil={perfil} />}
      </span>
      {!elegir && !reel && (uso || compra.usadoEn) && (
        <button type="button" className="cl-ir" onClick={() => onIr(uso ? uso.ir : ELEGIR[compra.porUso]?.ir)}>
          {uso ? uso.boton : 'Ver dónde quedó'} <ArrowRight size={15} aria-hidden="true" />
        </button>
      )}
    </li>
  );
}

const ICONO = { perfil: Award, repuesto: Star, reels: Clapperboard, prioridad: Flame, extras: PlusCircle, resumen: ShoppingBag };
const etiquetaReel = (estado) => ({ NUEVA: 'recibido por el equipo', EN_PRODUCCION: 'en producción', POR_APROBAR: 'listo, te lo mostramos para aprobarlo', PUBLICADA: 'publicado', CANCELADA: 'cancelado' }[estado] || 'recibido por el equipo');

/** Las opciones de lo que se puede destacar: sus repuestos, sus encargos o sus fallas. */
async function opciones(porUso, sellerId) {
  if (porUso === 'REPUESTO') {
    if (!sellerId) return [];
    const pagina = await getStoreProductsApi(sellerId, { size: 60 });
    return (pagina?.content || pagina || []).map((p) => ({ id: p.id, nombre: p.nombre || p.name || `Repuesto ${p.id}` }));
  }
  if (porUso === 'ENCARGO') {
    const datos = await getMyAuctionRequests();
    const lista = Array.isArray(datos) ? datos : datos?.content || [];
    return lista.filter((e) => !['CERRADA', 'CANCELADA', 'EXPIRADA'].includes(e.estado))
      .map((e) => ({ id: e.id, nombre: [e.repuestoSolicitado, [e.marca, e.modelo, e.anio].filter(Boolean).join(' ')].filter(Boolean).join(' · ') }));
  }
  const fallas = await getMyFaults();
  return (Array.isArray(fallas) ? fallas : []).filter((f) => !['CERRADA', 'RESUELTA'].includes(f.estado))
    .map((f) => ({ id: f.id, nombre: f.titulo || `Falla ${f.id}` }));
}

function Elegir({ compra, pide, sellerId, onIr }) {
  const queryClient = useQueryClient();
  const { data: lista, isLoading } = useQuery({
    queryKey: ['tiendita', 'opciones', compra.porUso, sellerId],
    queryFn: () => opciones(compra.porUso, sellerId),
    staleTime: 60 * 1000,
  });
  const [elegido, setElegido] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  if (isLoading) return <p className="cl-paso"><Loader2 className="cl-gira" size={14} aria-hidden="true" /> Buscando tus opciones…</p>;
  if (!lista?.length) {
    return (
      <p className="cl-paso">{pide.vacio} <button type="button" className="cl-enlace" onClick={() => onIr(pide.ir)}>{pide.boton}</button> y vuelve aquí: tu compra te espera.</p>
    );
  }
  const guardar = async () => {
    const opcion = lista.find((o) => String(o.id) === elegido);
    if (!opcion) return;
    setGuardando(true);
    setError('');
    try {
      await usarCompraTienditaApi(compra.id, opcion.id, opcion.nombre);
      await queryClient.invalidateQueries({ queryKey: CLAVE });
    } catch (e) {
      setError(apiErrorMessage(e, 'No pudimos guardarlo. Intenta de nuevo.'));
      setGuardando(false);
    }
  };
  return (
    <span className="cl-paso cl-elegir">
      <label>
        <em>{pide.pide}</em>
        <select value={elegido} onChange={(e) => setElegido(e.target.value)}>
          <option value="">Elige…</option>
          {lista.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
        </select>
      </label>
      <button type="button" className="cl-ir" onClick={guardar} disabled={!elegido || guardando}>{guardando ? 'Guardando…' : 'Usarlo aquí'}</button>
      {error && <small className="cl-error" role="alert">{error}</small>}
    </span>
  );
}

function PedirReel({ compra, perfil }) {
  const queryClient = useQueryClient();
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const ejemplo = {
    seller: 'Ej.: mostrar nuestra bodega y los repuestos Bosch que más vendemos, con el logo al final.',
    workshop: 'Ej.: un recorrido por el taller, el escáner y el equipo trabajando en una mantención.',
    dealer: 'Ej.: los 3 autos destacados del mes, con precio y el patio de la automotora.',
    buyer: 'Ej.: mi auto, por qué lo vendo y sus mejores detalles.',
  }[perfil] || 'Cuéntanos qué quieres mostrar.';

  if (!abierto) {
    return (
      <span className="cl-paso"><Clapperboard size={14} aria-hidden="true" /> Cuéntanos qué quieres en tu reel y el equipo se pone a trabajar.
        <button type="button" className="cl-enlace" onClick={() => setAbierto(true)}>Contarlo ahora</button>
      </span>
    );
  }
  const enviar = async () => {
    setGuardando(true);
    setError('');
    try {
      await pedirReelTienditaApi(compra.id, texto.trim());
      await queryClient.invalidateQueries({ queryKey: CLAVE });
    } catch (e) {
      setError(apiErrorMessage(e, 'No pudimos enviarlo. Intenta de nuevo.'));
      setGuardando(false);
    }
  };
  return (
    <span className="cl-paso cl-reel">
      <textarea value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={1000} rows={3} placeholder={ejemplo} aria-label="Lo que quieres en tu reel" />
      <button type="button" className="cl-ir" onClick={enviar} disabled={texto.trim().length < 10 || guardando}>{guardando ? 'Enviando…' : 'Enviar al equipo'}</button>
      {error && <small className="cl-error" role="alert">{error}</small>}
    </span>
  );
}
