import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Award, Check, Clapperboard, Clock, Flame, Loader2, PlusCircle, ShoppingBag, Star, X } from 'lucide-react';
import {
  avisoTienditaVistoApi, getMisComprasTienditaApi, pedirReelTienditaApi, usarCompraTienditaApi,
} from '../../services/api';
import { apiErrorMessage } from '../../services/walletStorage';
import { RepuestinAvatar } from '../assistant/AssistantBits';
import { abrirTiendita } from './Tiendita';
import { diaMes, porId } from './catalogo';
import { ELEGIR } from './usoCompra';
import ElegirUso from './ElegirUso';
import '../../styles/tienda-invitacion.css';
import './compra-lista.css';

const CLAVE = ['tiendita', 'mis-compras'];

/** Dónde se usa cada pieza y qué decirle a quien la compró. `ir` es un destino que resuelve quien muestra la tarjeta. */
const USO = {
  'perfil-home': { dice: 'Ya sales en la portada de la web', ir: 'inicio', boton: 'Verme en el inicio' },
  'perfil-directorio': { dice: 'Ya vas primero en el directorio', ir: 'directorio', boton: 'Ver el directorio' },
  'perfil-comunidad': { dice: 'Ya sales entre las publicaciones de la Comunidad, por turnos', ir: 'comunidad', boton: 'Ir a la Comunidad' },
  'perfil-personas': { dice: 'Ya sales primero en «Personas» de la Comunidad, por turnos', ir: 'comunidad', boton: 'Ir a la Comunidad' },
  'repuesto-home': { dice: 'Ya sale en «Las mejores ofertas» del inicio, por turnos', ir: 'inicio', boton: 'Ver el inicio' },
  'repuesto-top': { dice: 'Ya sale primero en el catálogo', ir: 'catalogo', boton: 'Ver el catálogo' },
  'repuesto-top-3': { dice: 'Ya salen primeros en el catálogo', ir: 'catalogo', boton: 'Ver el catálogo' },
  'taller-compra': { dice: 'Ya sales primero cuando alguien de tu zona compra un repuesto que instalas', ir: 'perfil', boton: 'Ver mi perfil' },
  'reel-home': { dice: 'Tu reel saldrá en el inicio de la web', ir: 'inicio', boton: 'Ver el inicio' },
  'informe-dealer': { dice: 'Tienes un informe por usar', ir: 'informes', boton: 'Revisar un auto' },
  informe: { dice: 'Tienes un informe por usar', ir: 'informes', boton: 'Revisar un auto' },
  'pack-informes-dealer': { dice: 'Tienes 10 informes por usar', ir: 'informes', boton: 'Revisar un auto' },
  'pack-informes': { dice: 'Tienes 3 informes por usar', ir: 'informes', boton: 'Revisar un auto' },
  productos: { dice: 'Ya tienes 500 repuestos más en tu cupo', ir: 'productos', boton: 'Subir repuestos' },
  autos: { dice: 'Ya puedes publicar 5 autos más', ir: 'autos', boton: 'Publicar un auto' },
  vehiculo: { dice: 'Ya tienes un auto más en tu Garage', ir: 'garage', boton: 'Ir a mi Garage' },
  viajes: { dice: 'Se usan en la app, después de los de tu plan, y no vencen', ir: 'garage', boton: 'Ir a mi Garage' },
  conversaciones: { dice: 'Se usan después de las de tu plan y no vencen', ir: 'garage', boton: 'Ir a mi Garage' },
  citas: { dice: 'Ya tienes 10 citas más por 30 días', ir: 'citas', boton: 'Ver mi agenda' },
};

/** Lo que aún pide algo de la persona: elegir dónde se usa o contar su reel. */
const pendiente = (c) => c.estado === 'PAGADO' && c.activa !== false && ((c.porUso && !c.usadoEn) || (c.traeReel && !c.reelPedido));

/**
 * Después de comprar en la Tiendita, Repuestín muestra en la portada del perfil qué se compró, dónde quedó y el acceso directo
 * para usarlo. Sigue a la vista mientras algo espere a la persona (elegir el repuesto, contar el reel) o no lo haya visto.
 * Una cosa a la vez en la portada: si no hay nada que mostrar, va `alternativa` (la invitación a personalizar la tienda).
 */
export default function CompraLista({ perfil, onIr, alternativa = null }) {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const vuelta = new URLSearchParams(location.search).get('tiendita');
  // Cómo volvió de Flow: la dirección se limpia enseguida, así que el aviso se guarda aquí.
  const [vino] = useState(vuelta);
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
  const rechazada = vino === 'rechazada' && !confirmando.length;

  // La URL de vuelta de Flow se limpia para que recargar no repita el aviso.
  useEffect(() => {
    if (!vuelta) return;
    const p = new URLSearchParams(location.search);
    p.delete('tiendita');
    navigate({ pathname: location.pathname, search: p.toString() ? `?${p}` : '' }, { replace: true });
  }, [vuelta]); // eslint-disable-line react-hooks/exhaustive-deps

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
    texto = 'No se cobró nada. Puedes intentarlo de nuevo en la Tiendita cuando quieras.';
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
            {visibles.map((c) => <Compra key={c.id} compra={c} perfil={perfil} onIr={onIr} />)}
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
function Compra({ compra, perfil, onIr }) {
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
          {compra.usadoEn ? `En «${compra.usadoDetalle || 'lo que elegiste'}»` : elegir ? 'Te falta un paso para que empiece' : uso ? uso.dice : compra.traeReel ? 'Lo armamos con lo que nos cuentes' : 'Activo'}
          {hasta && <span className="cl-hasta"><Clock size={11} aria-hidden="true" /> {hasta}</span>}
          {compra.traeReel && compra.reelPedido && <> · Reel: {etiquetaReel(compra.reelEstado)}</>}
        </small>
        {elegir && <Elegir key={compra.porUso} compra={compra} pide={elegir} onIr={onIr} />}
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

function Elegir({ compra, pide, onIr }) {
  const queryClient = useQueryClient();
  const [abierto, setAbierto] = useState(false);
  const [elegido, setElegido] = useState(null);
  const [guardando, setGuardando] = useState(false);
  useEffect(() => {
    if (!abierto) return undefined;
    const tecla = (e) => { if (e.key === 'Escape') setAbierto(false); };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [abierto]);
  const [error, setError] = useState('');
  const guardar = async () => {
    setGuardando(true);
    setError('');
    try {
      await usarCompraTienditaApi(compra.id, elegido.id, elegido.titulo);
      await queryClient.invalidateQueries({ queryKey: CLAVE });
    } catch (e) {
      setError(apiErrorMessage(e, 'No pudimos guardarlo. Intenta de nuevo.'));
      setGuardando(false);
    }
  };
  return (
    <span className="cl-paso">
      <button type="button" className="cl-ir" onClick={() => setAbierto(true)}>{pide.elegir} <ArrowRight size={15} aria-hidden="true" /></button>
      {abierto && createPortal(
        <div className="eu-fondo" onClick={(e) => { if (e.target === e.currentTarget) setAbierto(false); }}>
          <section className="eu-ventana" role="dialog" aria-modal="true" aria-labelledby="eu-titulo">
            <button type="button" className="eu-cerrar" onClick={() => setAbierto(false)} aria-label="Cerrar"><X size={20} /></button>
            <ElegirUso oferta={compra.oferta} tipo={compra.porUso} valores={elegido ? [elegido] : []} onElegir={([v]) => { setError(''); setElegido(v); }} idTitulo="eu-titulo"
              vacio={<>{pide.vacio} <button type="button" onClick={() => onIr(pide.ir)}>{pide.boton}</button> y vuelve: tu compra te espera.</>}>
              {error && <p className="eu-nota is-error" role="alert">{error}</p>}
              <button type="button" className="eu-seguir" onClick={guardar} disabled={!elegido || guardando}>{guardando ? 'Guardando…' : 'Usarlo aquí'}</button>
            </ElegirUso>
          </section>
        </div>,
        document.body,
      )}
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
