import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ClipboardList, CreditCard, Loader2, Lock, MessageCircle, PackageCheck, PackageSearch, Pencil, Plus, Tag, XCircle } from 'lucide-react';
import { getAuctionDetail, getMyAuctionRequests, getPendingQuestionCounts } from '../services/auctionApi';
import { timeSince } from '../services/faultApi';
import { resolveMediaUrl } from '../services/api';
import { auctionCheckoutPath, auctionDetailPath, profileOrderPath, profilePurchasePath } from '../routes/paths';
import { useAuth } from '../context/AuthContext';
import { useTrackingSeen } from '../hooks/useTrackingSeen';
import { consejoEncargos, plural } from '../utils/consejosPerfil';
import { cuantoQueda, dinero, etapaEncargo } from '../utils/encargos';
import { paymentDeadlineInfo } from '../utils/paymentDeadline';
import { needNews } from '../utils/trackingNews';
import { MAX_SEARCH_LENGTH } from '../utils/inputLimits';
import usePagedList from '../hooks/usePagedList';
import AuctionOffersModal from './AuctionOffersModal';
import { FotoRepuesto } from './CatalogCard';
import CreateAuctionModal from './CreateAuctionModal';
import ListPager from './ListPager';
import PreguntasEncargo from './encargos/PreguntasEncargo';
import { Aviso, BarraBuscar, Cargando, Contadores, ErrorVista, Estado, Etapas, Ficha, SinResultados, usePerfil, Vacio, VistaPerfil } from './vista';
import '../styles/vista-repuestos.css';

const PASOS = ['Lo pediste', 'Llegan ofertas', 'Eliges', 'Pagas'];

const pasa = {
  todos: () => true,
  abiertos: ({ etapa }) => etapa.abierto,
  ofertas: ({ encargo }) => encargo.totalCotizaciones > 0,
  porPagar: ({ etapa }) => etapa.clave === 'porPagar',
  comprados: ({ etapa }) => etapa.clave === 'comprado',
  cerrados: ({ etapa }) => etapa.clave === 'cerrado',
};

function FichaEncargo({ encargo, etapa, ahora, novedad, onOfertas, onPreguntas, onEditado }) {
  const navigate = useNavigate();
  const perfil = usePerfil();
  const [editando, setEditando] = useState(null);
  const [abriendo, setAbriendo] = useState(false);
  const [aviso, setAviso] = useState('');
  const sePuedeEditar = encargo.editable !== false;
  const ofertas = encargo.totalCotizaciones || 0;
  const preguntas = encargo.preguntasPendientes;
  const repuestos = encargo.totalItems || 1;
  const porPagar = Math.max(0, etapa.aceptadas - etapa.pagadas);
  const plazo = porPagar > 0 ? paymentDeadlineInfo(encargo.pagoPendienteVenceEn, ahora) : null;
  const detalle = auctionDetailPath(encargo.id);

  const editar = async () => {
    if (!sePuedeEditar) { setAviso((v) => (v ? '' : encargo.motivoNoEditable || 'Este encargo ya no se puede editar.')); return; }
    setAbriendo(true);
    setAviso('');
    try {
      setEditando(await getAuctionDetail(encargo.id));
    } catch (err) {
      setAviso(err?.message || 'No pudimos abrir tu encargo para editarlo.');
    } finally {
      setAbriendo(false);
    }
  };

  const principal = etapa.clave === 'porPagar' ? <button type="button" className="vp-boton" onClick={onOfertas}><CreditCard size={17} aria-hidden="true" /> Ver ofertas y pagar</button>
    : etapa.clave === 'comprado' && encargo.pedidoId ? <Link className="vp-boton" to={perfil === 'seller' ? profilePurchasePath(encargo.pedidoId) : profileOrderPath(encargo.pedidoId)}><PackageCheck size={17} aria-hidden="true" /> Ver pedido</Link>
      : preguntas > 0 && etapa.abierto ? <button type="button" className="vp-boton" onClick={onPreguntas}><MessageCircle size={17} aria-hidden="true" /> Responder {plural(preguntas, 'pregunta', 'preguntas')}</button>
        : ofertas > 0 ? <button type="button" className="vp-boton" onClick={onOfertas}><Tag size={17} aria-hidden="true" /> {etapa.abierto ? `Comparar ${plural(ofertas, 'oferta', 'ofertas')}` : `Ver ${plural(ofertas, 'oferta', 'ofertas')}`}</button> : null;
  // Lo que no quedó como botón principal sigue a mano.
  const faltaOfertas = ofertas > 0 && !(etapa.clave === 'porPagar') && ((etapa.clave === 'comprado' && encargo.pedidoId) || (preguntas > 0 && etapa.abierto));

  return (
    <>
      <Ficha
        foto={encargo.fotoPrincipalUrl ? <FotoRepuesto src={resolveMediaUrl(encargo.fotoPrincipalUrl)} icono={PackageSearch} /> : undefined}
        icono={PackageSearch}
        tono={etapa.clave === 'porPagar' ? 'ambar' : undefined}
        arriba={[encargo.categoria, timeSince(encargo.createdAt)].filter(Boolean).join(' · ')}
        titulo={encargo.repuestoSolicitado}
        datos={[
          [[encargo.marca, encargo.modelo, encargo.anio].filter(Boolean).join(' '), encargo.motor && `motor ${encargo.motor}`].filter(Boolean).join(' · '),
          [plural(repuestos, 'repuesto', 'repuestos'), plural(encargo.cantidad || 1, 'unidad', 'unidades'), [encargo.comuna, encargo.region].filter(Boolean).join(', ')].filter(Boolean).join(' · '),
          encargo.descripcion,
        ]}
        estado={<Estado tono={etapa.tono}>{etapa.texto}</Estado>}
        precio={encargo.presupuestoMaximo ? `Hasta ${dinero(encargo.presupuestoMaximo)}` : undefined}
        precioNota={etapa.abierto ? `Quedan ${cuantoQueda(etapa.queda)}` : undefined}
        onAbrir={() => navigate(detalle)}
        acciones={(
          <>
            {principal}
            <Link className={principal ? 'vp-enlace' : 'vp-boton is-suave'} to={detalle} aria-label={`Ver el detalle de ${encargo.repuestoSolicitado}`}>Ver detalle <ArrowRight size={16} aria-hidden="true" /></Link>
            {faltaOfertas && <button type="button" className="vp-enlace" onClick={onOfertas}>Ver {plural(ofertas, 'oferta', 'ofertas')}</button>}
            {!(preguntas > 0 && etapa.abierto && etapa.clave !== 'porPagar') && <button type="button" className="vp-enlace" onClick={onPreguntas}><MessageCircle size={16} aria-hidden="true" /> Preguntas{preguntas > 0 && ` (${preguntas})`}</button>}
            <button type="button" className={`vp-enlace ${sePuedeEditar ? '' : 'vr-cerrado'}`} onClick={editar} disabled={abriendo} aria-expanded={sePuedeEditar ? undefined : Boolean(aviso)}>
              {abriendo ? <Loader2 size={16} className="spin-icon" /> : sePuedeEditar ? <Pencil size={16} aria-hidden="true" /> : <Lock size={16} aria-hidden="true" />} Editar
            </button>
          </>
        )}
      >
        {etapa.clave !== 'cerrado' && <Etapas chica pasos={PASOS} actual={etapa.clave === 'porPagar' || etapa.clave === 'comprado' ? 3 : ofertas ? 2 : 1} listo={etapa.clave === 'comprado'} tono={etapa.clave === 'comprado' ? 'verde' : etapa.tono} />}
        {porPagar > 0 && <Aviso tono="ambar" icono={CreditCard} titulo={`Aceptaste ${plural(porPagar, 'oferta', 'ofertas')} y falta pagar`}>{plazo?.text}</Aviso>}
        {novedad.hasNews && <p className="vr-novedad" role="status"><i aria-hidden="true" /> {novedad.summary}</p>}
        {aviso && <Aviso tono="gris" icono={Lock}>{aviso}</Aviso>}
      </Ficha>
      {editando && <CreateAuctionModal isOpen enPerfil auction={editando} onClose={() => setEditando(null)} onSuccess={() => { setEditando(null); onEditado(); }} />}
    </>
  );
}

/**
 * «Encargar repuesto» del comprador y del taller: sus encargos, en qué va cada uno y las ofertas que recibió. `embebida`: dentro de
 * otra vista que ya tiene título y a Repuestín (Encargos del Garage); ahí `onNuevo` lleva al formulario.
 */
export default function ProfileMyAuctions({ embebida = false, onNuevo }) {
  const navigate = useNavigate();
  const perfil = usePerfil();
  const { user } = useAuth();
  const { seen, markSeen } = useTrackingSeen(user?.userId ?? user?.id);
  const [encargos, setEncargos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [filtro, setFiltro] = useState('todos');
  const [texto, setTexto] = useState('');
  const [ahora, setAhora] = useState(() => Date.now());
  const [creando, setCreando] = useState(false);
  const [ofertasDe, setOfertasDe] = useState(null);
  const [preguntasDe, setPreguntasDe] = useState(null);

  const cargar = useCallback(async () => {
    try {
      const [datos, pendientes] = await Promise.all([getMyAuctionRequests(), getPendingQuestionCounts().catch(() => ({}))]);
      const lista = Array.isArray(datos) ? datos : datos?.content || [];
      setEncargos(lista.map((e) => ({ ...e, preguntasPendientes: Number(pendientes?.[e.id] || 0) })));
      setError('');
    } catch (err) {
      setError(err?.message || 'No pudimos cargar tus encargos.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => {
    const reloj = setInterval(() => { if (document.hidden) return; setAhora(Date.now()); cargar(); }, 60 * 1000);
    return () => clearInterval(reloj);
  }, [cargar]);

  const filas = useMemo(() => encargos.map((encargo) => ({ encargo, etapa: etapaEncargo(encargo, ahora) })), [encargos, ahora]);
  const cuantos = (id) => filas.filter(pasa[id]).length;
  const visibles = useMemo(() => {
    const busca = texto.trim().toLowerCase();
    return filas.filter((fila) => pasa[filtro](fila) && (!busca
      || `${fila.encargo.repuestoSolicitado} ${fila.encargo.marca || ''} ${fila.encargo.modelo || ''} ${fila.encargo.categoria || ''} ${fila.encargo.comuna || ''}`.toLowerCase().includes(busca)));
  }, [filas, filtro, texto]);
  const { pageItems, pagerProps } = usePagedList(visibles, `${texto}|${filtro}`);

  const abrirOfertas = (encargo) => {
    markSeen(`need:${encargo.id}`, needNews(encargo, undefined).signature);
    setOfertasDe(encargo);
  };
  const consejo = useMemo(() => {
    if (cargando || error || embebida) return null;
    const { accion, encargo: id, ...resto } = consejoEncargos(encargos);
    const elegido = encargos.find((e) => e.id === id);
    return { ...resto, alTocar: accion === 'nuevo' ? () => setCreando(true) : () => (resto.boton === 'Responder' ? setPreguntasDe(elegido) : abrirOfertas(elegido)) };
  }, [encargos, cargando, error]); // eslint-disable-line react-hooks/exhaustive-deps

  const nuevo = <button type="button" className="vp-boton" onClick={onNuevo || (() => setCreando(true))}><Plus size={18} aria-hidden="true" /> Encargar repuesto</button>;

  const contenido = (
    <>
      {cargando ? <Cargando texto="Cargando tus encargos" />
        : error && !encargos.length ? <ErrorVista onReintentar={cargar}>{error}</ErrorVista>
          : !encargos.length ? <Vacio icono={PackageSearch} titulo="Aún no encargas repuestos" accion={nuevo}>Cuéntanos qué buscas y aquí verás las ofertas y preguntas de las tiendas.</Vacio>
            : (
              <>
                <Contadores
                  etiqueta="Filtrar mis encargos"
                  activo={filtro}
                  onElegir={setFiltro}
                  items={[
                    { id: 'todos', valor: filas.length, texto: 'Todos', icono: ClipboardList },
                    { id: 'abiertos', valor: cuantos('abiertos'), texto: 'Recibiendo ofertas', icono: PackageSearch },
                    { id: 'ofertas', valor: cuantos('ofertas'), texto: 'Con ofertas', icono: Tag, tono: 'morado' },
                    { id: 'porPagar', valor: cuantos('porPagar'), texto: 'Por pagar', icono: CreditCard, tono: 'ambar' },
                    { id: 'comprados', valor: cuantos('comprados'), texto: 'Comprados', icono: PackageCheck, tono: 'verde' },
                    { id: 'cerrados', valor: cuantos('cerrados'), texto: 'Cerrados', icono: XCircle, tono: 'gris' },
                  ]}
                />
                <BarraBuscar valor={texto} onCambio={(v) => setTexto(v.slice(0, MAX_SEARCH_LENGTH))} placeholder="Busca por repuesto, auto o comuna" />
                {!visibles.length ? <SinResultados que="encargos" onLimpiar={() => { setFiltro('todos'); setTexto(''); }} /> : (
                  <div className="vp-lista">
                    {pageItems.map(({ encargo, etapa }) => (
                      <FichaEncargo
                        key={encargo.id}
                        encargo={encargo}
                        etapa={etapa}
                        ahora={ahora}
                        novedad={needNews(encargo, seen[`need:${encargo.id}`])}
                        onOfertas={() => abrirOfertas(encargo)}
                        onPreguntas={() => setPreguntasDe(encargo)}
                        onEditado={cargar}
                      />
                    ))}
                  </div>
                )}
                <ListPager pagerProps={pagerProps} itemLabel="encargos" />
              </>
            )}

      {preguntasDe && <PreguntasEncargo encargo={preguntasDe} puedeResponder={etapaEncargo(preguntasDe, ahora).abierto} onCerrar={() => { setPreguntasDe(null); cargar(); }} />}
      {ofertasDe && (
        <AuctionOffersModal
          isOpen
          auctionId={ofertasDe.id}
          onClose={() => setOfertasDe(null)}
          onChanged={cargar}
          onOpenPurchase={() => navigate(auctionCheckoutPath(ofertasDe.id))}
          onViewOrder={ofertasDe.pedidoId ? () => navigate(perfil === 'seller' ? profilePurchasePath(ofertasDe.pedidoId) : profileOrderPath(ofertasDe.pedidoId)) : undefined}
        />
      )}
      <CreateAuctionModal
        isOpen={creando}
        enPerfil
        onClose={() => setCreando(false)}
        onSuccess={(creado) => { setCreando(false); if (creado?.id) navigate(auctionDetailPath(creado.id)); else cargar(); }}
      />
    </>
  );
  if (embebida) return <div className="vr vg-embebida">{contenido}</div>;
  return <VistaPerfil className="vr" vista="subastas" icono={PackageSearch} consejo={consejo} accion={encargos.length > 0 ? nuevo : null}>{contenido}</VistaPerfil>;
}
