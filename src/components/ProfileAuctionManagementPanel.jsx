import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Bookmark, CheckCircle2, ClipboardList, Clock, Eye, Loader2, MessageCircle, PackageCheck, PackageSearch, Pencil, Send, Trophy, Users, Wallet, XCircle } from 'lucide-react';
import { getAuctionComments, getAuctionDetail, getMyAuctionOffers, getMyAuctionQuestions, getSavedAuctions, postAuctionComment, setAuctionSaved } from '../services/auctionApi';
import { resolveMediaUrl } from '../services/api';
import { auctionDetailPath, profileOrderPath, profilePath } from '../routes/paths';
import { useAuth } from '../context/AuthContext';
import { useTrackingSeen } from '../hooks/useTrackingSeen';
import usePagedList from '../hooks/usePagedList';
import { availabilityLabel } from '../utils/availability';
import { consejoOfertas, plural } from '../utils/consejosPerfil';
import { cuantoQueda, decirEncargo, dinero, OFERTA_EN_CURSO } from '../utils/encargos';
import { MAX_SEARCH_LENGTH } from '../utils/inputLimits';
import { offerEvents, offerNews } from '../utils/trackingNews';
import AuctionAvatar from './AuctionAvatar';
import AuctionQuoteModal from './AuctionQuoteModal';
import { FotoRepuesto } from './CatalogCard';
import LineasOferta from './encargos/LineasOferta';
import ListPager from './ListPager';
import { commentStoreId } from './StoreProfileLink';
import { Aviso, BarraBuscar, Cargando, Contadores, ErrorVista, Estado, Etapas, Ficha, HojaVista, SinResultados, Vacio, VistaPerfil } from './vista';
import '../styles/vista-repuestos.css';

const ESTADOS = {
  ENVIADA: ['Enviada', 'azul', Send],
  REVISADA: ['El cliente la vio', 'azul', Eye],
  PARCIALMENTE_SUPERADA: ['En parte la ganó otra', 'ambar', AlertCircle],
  ADJUDICADA_A_OTRA: ['Eligieron otra', 'rojo', XCircle],
  RECHAZADA: ['La rechazaron', 'rojo', XCircle],
  ACEPTADA: ['La aceptaron', 'verde', Trophy],
  PAGO_PENDIENTE: ['Esperando el pago', 'ambar', Clock],
  PAGADA: ['Pagada', 'verde', Wallet],
  EXPIRADA: ['El encargo cerró', 'gris', Clock],
  CANCELADA: ['Encargo cancelado', 'gris', XCircle],
};
const LINEAS = { PENDIENTE: 'Compitiendo', GANADA: 'La ganaste', ACEPTADA: 'La aceptaron', PAGADA: 'Pagada', ADJUDICADA_A_OTRA: 'La ganó otra tienda' };
const LUGAR = { MAS_BAJA: 'Tu precio es el más bajo', MEDIA: 'Tu precio está en el medio', MAS_ALTA: 'Tu precio es el más alto', UNICA: 'Eres la única oferta' };
const GANADAS = ['ACEPTADA', 'PAGO_PENDIENTE'];

const pasa = {
  todas: () => true,
  enCurso: (oferta) => OFERTA_EN_CURSO.includes(oferta.estado),
  ganadas: (oferta) => GANADAS.includes(oferta.estado),
  pagadas: (oferta) => oferta.estado === 'PAGADA',
  perdidas: (oferta) => !OFERTA_EN_CURSO.includes(oferta.estado) && !GANADAS.includes(oferta.estado) && oferta.estado !== 'PAGADA',
};

const fecha = (iso) => (iso ? new Date(iso).toLocaleString('es-CL', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
const autoDe = (encargo) => [encargo.marca, encargo.modelo, encargo.anio].filter(Boolean).join(' ');
const sigueAbierto = (necesidad) => necesidad.estado === 'ACTIVA' && necesidad.segundosRestantes > 0;
const pasaElTope = ({ necesidad, oferta }) => necesidad.presupuestoMaximo != null && oferta.totalVigente != null && Number(oferta.totalVigente) > Number(necesidad.presupuestoMaximo);
const competencia = (oferta) => (oferta.ofertasCompetidoras > 0
  ? `Compites con ${plural(oferta.ofertasCompetidoras, 'oferta', 'ofertas')}${oferta.posicionPrecio ? ` · ${LUGAR[oferta.posicionPrecio] || ''}` : ''}`
  : 'Por ahora nadie más ha ofertado');

/** Preguntas del encargo, que ven todos: la tienda lee lo que se habló y puede escribir. */
function PreguntasPublicas({ encargoId, abierto }) {
  const [comentarios, setComentarios] = useState(null);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let vivo = true;
    getAuctionComments(encargoId)
      .then((datos) => { if (vivo) setComentarios(Array.isArray(datos) ? datos : []); })
      .catch((err) => { if (vivo) { setComentarios([]); setError(err?.message || 'No pudimos cargar las preguntas.'); } });
    return () => { vivo = false; };
  }, [encargoId]);

  const publicar = async (event) => {
    event.preventDefault();
    const valor = texto.trim();
    if (!valor) return;
    setEnviando(true);
    setError('');
    try {
      const creado = await postAuctionComment(encargoId, valor);
      setComentarios((v) => [...(v || []), creado]);
      setTexto('');
    } catch (err) {
      setError(err?.message || 'No pudimos publicar tu mensaje.');
    } finally {
      setEnviando(false);
    }
  };

  const raices = (comentarios || []).filter((c) => c.respondeAId == null || !comentarios.some((otro) => otro.id === c.respondeAId));
  return (
    <section className="vr-charla">
      <h3 className="vp-subtitulo">Preguntas del encargo</h3>
      <p className="vr-nota">Las ven todos los que abren este encargo.</p>
      {!comentarios ? <Cargando texto="Cargando preguntas" filas={1} /> : !raices.length ? <p className="vr-nota">Aún no hay preguntas.</p> : (
        <ul>
          {raices.map((c) => (
            <li key={c.id}>
              <AuctionAvatar className="vr-cara" src={c.autorFotoUrl} name={c.autor || ''} isStore={c.autorEsTienda} storeId={commentStoreId(c, [])} />
              <div>
                <p><strong>{c.autorEsComprador ? 'El cliente' : c.autor || 'Tienda'}</strong> <small>{fecha(c.createdAt)}</small></p>
                <p>{c.texto}</p>
                {comentarios.filter((r) => r.respondeAId === c.id).map((r) => <div key={r.id} className="vr-mensaje"><strong>Respuesta del cliente</strong> <small>{fecha(r.createdAt)}</small><p>{r.texto}</p></div>)}
              </div>
            </li>
          ))}
        </ul>
      )}
      {error && <Aviso tono="rojo" icono={AlertCircle}>{error}</Aviso>}
      {abierto && (
        <form className="vr-escribir" onSubmit={publicar}>
          <label className="vp-campo"><span>Pregunta o responde</span><input type="text" value={texto} onChange={(event) => setTexto(event.target.value)} maxLength={1000} placeholder="Por ejemplo: ¿es con aire acondicionado?" /></label>
          <button type="submit" className="vp-boton" disabled={enviando || !texto.trim()}>{enviando ? <Loader2 size={17} className="spin-icon" /> : <Send size={17} aria-hidden="true" />} Publicar</button>
        </form>
      )}
    </section>
  );
}

function DetalleOferta({ item, abriendo, error, onEditar, onCerrar }) {
  const { necesidad, oferta } = item;
  const [texto, tono, Icono] = ESTADOS[oferta.estado] || [oferta.estado, 'azul', Send];
  const abierto = sigueAbierto(necesidad);
  const faltan = oferta.itemsFaltantes || [];
  const decidida = !OFERTA_EN_CURSO.includes(oferta.estado);
  const ultima = offerEvents(oferta).at(-1);
  const tope = necesidad.presupuestoMaximo;
  const filas = [
    ['Precio', tope != null ? `Hasta ${dinero(tope)}` : 'Sin tope', dinero(oferta.totalVigente), pasaElTope(item)],
    ['Repuestos', plural(necesidad.itemsTotal, 'repuesto', 'repuestos'), faltan.length ? `Te faltan ${faltan.length}` : 'Los tienes todos', faltan.length > 0],
    ['Plazo', necesidad.tiempoMaximoEnvio || 'A convenir', oferta.tiempoEntrega || '—'],
    ['Entrega', necesidad.tipoEnvio || 'Cualquiera', oferta.tipoEntrega || '—'],
  ];
  const otros = [
    ['¿Lo tienes?', availabilityLabel(oferta.disponibilidadDias)], ['Garantía', oferta.garantia], ['Tu oferta vale por', oferta.vigencia],
    ['Cliente', [necesidad.comprador, necesidad.ubicacion].filter(Boolean).join(' · ')], abierto && ['Cierra en', cuantoQueda(necesidad.segundosRestantes * 1000)],
  ].filter((fila) => fila && fila[1]);

  return (
    <HojaVista
      ancha
      titulo={necesidad.titulo}
      bajada={[necesidad.vehiculo, `encargo N.º ${necesidad.id}`, `oferta N.º ${oferta.id}`].filter(Boolean).join(' · ')}
      icono={<span className="vr-hoja-icono"><Send size={22} aria-hidden="true" /></span>}
      onCerrar={onCerrar}
      pie={(
        <>
          <Link className="vp-boton is-suave" to={auctionDetailPath(necesidad.id)}>Ver encargo <ArrowRight size={17} aria-hidden="true" /></Link>
          {oferta.editable && <button type="button" className={`vp-boton ${oferta.pedidoId ? 'is-suave' : ''}`} onClick={onEditar} disabled={abriendo}>{abriendo ? <Loader2 size={17} className="spin-icon" /> : <Pencil size={17} aria-hidden="true" />} {['ENVIADA', 'REVISADA'].includes(oferta.estado) ? 'Editar oferta' : 'Enviar nueva oferta'}</button>}
          {oferta.pedidoId && <Link className="vp-boton" to={profileOrderPath(oferta.pedidoId)}><PackageCheck size={17} aria-hidden="true" /> Ver pedido</Link>}
        </>
      )}
    >
      <div className="vr-estados"><Estado tono={tono} icono={Icono}>{texto}</Estado></div>
      <Etapas
        pasos={['La enviaste', 'El cliente la vio', 'El cliente elige', 'Te pagan']}
        actual={oferta.estado === 'PAGADA' || GANADAS.includes(oferta.estado) ? 3 : decidida || oferta.vistaEn ? 2 : 1}
        listo={oferta.estado === 'PAGADA'}
        tono={tono}
      />
      <Aviso tono={decidida ? tono : 'azul'} icono={Icono} titulo={ultima?.title || 'El cliente aún no la abre'}>
        {[decirEncargo(oferta.detalleEstado)?.replace(/\.$/, ''), `Enviada: ${fecha(oferta.enviadaEn)}`, oferta.vistaEn && `Vista: ${fecha(oferta.vistaEn)}`, oferta.aceptadaEn && `Aceptada: ${fecha(oferta.aceptadaEn)}`].filter(Boolean).join(' · ')}
      </Aviso>
      {error && <Aviso tono="rojo" icono={AlertCircle}>{error}</Aviso>}

      <table className="vr-compara">
        <thead><tr><td /><th scope="col">Lo que pide</th><th scope="col">Lo que ofreces</th></tr></thead>
        <tbody>{filas.map(([nombre, pide, ofrece, mal]) => <tr key={nombre}><th scope="row">{nombre}</th><td>{pide}</td><td className={mal ? 'is-mal' : ''}>{ofrece}</td></tr>)}</tbody>
      </table>
      {pasaElTope(item) && <Aviso tono="ambar" icono={AlertCircle}>Tu oferta cuesta más de lo que el cliente quiere pagar.</Aviso>}
      {faltan.length > 0 && <Aviso tono="ambar" icono={AlertCircle}>No incluye: {faltan.join(', ')}.</Aviso>}
      <p className="vr-nota"><Users size={16} aria-hidden="true" /> {competencia(oferta)}</p>
      <LineasOferta lineas={oferta.lineas} nota={(linea) => LINEAS[linea.estado] || linea.estado} caida={(linea) => linea.estado === 'ADJUDICADA_A_OTRA'} />
      <dl className="vp-datos">{otros.map(([nombre, valor]) => <div key={nombre}><dt>{nombre}</dt><dd>{valor}</dd></div>)}</dl>
      {oferta.notas && <div className="vr-mensaje"><strong>Tu mensaje</strong><p>{oferta.notas}</p></div>}
      <PreguntasPublicas encargoId={necesidad.id} abierto={abierto} />
    </HojaVista>
  );
}

/**
 * «Mis ofertas a encargos» de la tienda: qué pasó con cada oferta, los encargos que guardó y lo que preguntó. Con `embedded` va sin
 * la cabecera de la cuenta, en la pestaña privada de la página pública de encargos.
 */
export default function ProfileAuctionManagementPanel({ embedded = false }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { seen, markSeen } = useTrackingSeen(user?.userId ?? user?.id);
  const [datos, setDatos] = useState(null);
  const [guardados, setGuardados] = useState([]);
  const [preguntas, setPreguntas] = useState([]);
  const [error, setError] = useState('');
  const [filtro, setFiltro] = useState('todas');
  const [texto, setTexto] = useState('');
  const [abiertaId, setAbiertaId] = useState(null);
  const [editando, setEditando] = useState(null);
  const [ocupado, setOcupado] = useState(null);

  const cargar = useCallback(async () => {
    setError('');
    try {
      const [ofertas, guardadas, hechas] = await Promise.all([getMyAuctionOffers(), getSavedAuctions().catch(() => []), getMyAuctionQuestions().catch(() => [])]);
      setDatos(ofertas || {});
      setGuardados(Array.isArray(guardadas) ? guardadas : []);
      setPreguntas(Array.isArray(hechas) ? hechas : []);
    } catch (err) {
      setError(err?.message || 'No pudimos cargar tus ofertas.');
    }
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const ofertas = useMemo(() => datos?.ofertas || [], [datos]);
  const conOferta = useMemo(() => new Set(ofertas.map((item) => item.necesidad.id)), [ofertas]);
  const cuantas = (id) => ofertas.filter((item) => pasa[id](item.oferta)).length;
  const lista = useMemo(() => {
    const busca = texto.trim().toLowerCase();
    const calza = (...partes) => !busca || partes.join(' ').toLowerCase().includes(busca);
    if (filtro === 'guardados') return guardados.filter((e) => calza(e.repuestoSolicitado, e.marca, e.modelo, e.id));
    if (filtro === 'preguntas') return preguntas.filter((p) => calza(p.necesidadTitulo, p.texto, p.necesidadId));
    return ofertas.filter((item) => pasa[filtro](item.oferta) && calza(item.necesidad.titulo, item.necesidad.vehiculo, item.necesidad.comprador, item.necesidad.id));
  }, [ofertas, guardados, preguntas, filtro, texto]);
  const { pageItems, pagerProps } = usePagedList(lista, `${filtro}|${texto}`);
  const abierta = ofertas.find((item) => item.oferta.id === abiertaId);

  const abrir = ({ oferta }) => {
    setError('');
    setAbiertaId(oferta.id);
    markSeen(`offer:${oferta.id}`, offerNews(oferta).signature);
  };

  const quitarGuardado = async (id) => {
    setOcupado(id);
    try {
      await setAuctionSaved(id, false);
      setGuardados((v) => v.filter((encargo) => encargo.id !== id));
    } catch (err) {
      setError(err?.message || 'No pudimos quitar el encargo de tus guardados.');
    } finally {
      setOcupado(null);
    }
  };

  const editar = async (id) => {
    setOcupado(id);
    setError('');
    try {
      setEditando(await getAuctionDetail(id));
      setAbiertaId(null);
    } catch (err) {
      setError(err?.message || 'No pudimos abrir la oferta para editarla.');
    } finally {
      setOcupado(null);
    }
  };

  const verEncargos = () => navigate(profilePath('buscan'));
  const irAEncargos = embedded ? null : <button type="button" className="vp-boton" onClick={verEncargos}><PackageSearch size={17} aria-hidden="true" /> Ver encargos</button>;

  const contenido = !datos ? (error ? <ErrorVista onReintentar={cargar}>{error}</ErrorVista> : <Cargando texto="Cargando tus ofertas" />)
    : !ofertas.length && !guardados.length && !preguntas.length ? <Vacio icono={Send} titulo="Aún no mandas ofertas" accion={irAEncargos}>Mira lo que buscan las personas y mándales tu precio.</Vacio>
      : (
        <>
          <Contadores
            etiqueta="Filtrar mis ofertas"
            activo={filtro}
            onElegir={setFiltro}
            items={[
              { id: 'todas', valor: ofertas.length, texto: 'Todas', icono: ClipboardList },
              { id: 'enCurso', valor: cuantas('enCurso'), texto: 'Esperando respuesta', icono: Send },
              { id: 'ganadas', valor: cuantas('ganadas'), texto: 'Por pagar', icono: Trophy, tono: 'ambar' },
              { id: 'pagadas', valor: cuantas('pagadas'), texto: 'Pagadas', icono: CheckCircle2, tono: 'verde' },
              { id: 'perdidas', valor: cuantas('perdidas'), texto: 'No ganadas', icono: XCircle, tono: 'gris' },
              { id: 'guardados', valor: guardados.length, texto: 'Guardados', icono: Bookmark, tono: 'morado' },
              { id: 'preguntas', valor: preguntas.length, texto: 'Mis preguntas', icono: MessageCircle },
            ]}
          />
          <BarraBuscar valor={texto} onCambio={(v) => setTexto(v.slice(0, MAX_SEARCH_LENGTH))} placeholder="Busca por repuesto, auto o número" />
          {error && !abierta && <Aviso tono="rojo" icono={AlertCircle}>{error}</Aviso>}
          {!lista.length ? (
            texto.trim() ? <SinResultados que={filtro === 'guardados' ? 'encargos' : filtro === 'preguntas' ? 'preguntas' : 'ofertas'} onLimpiar={() => { setTexto(''); setFiltro('todas'); }} />
              : filtro === 'guardados' ? <Vacio icono={Bookmark} titulo="No tienes encargos guardados">Abre un encargo y toca «Guardar» para tenerlo aquí.</Vacio>
                : filtro === 'preguntas' ? <Vacio icono={MessageCircle} titulo="Aún no haces preguntas">Si te falta un dato para ofertar, pregúntalo dentro del encargo.</Vacio>
                  : <Vacio icono={Send} titulo="No hay ofertas aquí" accion={irAEncargos}>Elige otro grupo o manda una oferta nueva.</Vacio>
          ) : (
            <div className="vp-lista">
              {pageItems.map((fila) => {
                if (filtro === 'guardados') {
                  const queda = new Date(fila.fechaLimite).getTime() - Date.now();
                  const abierto = fila.estado === 'ACTIVA' && queda > 0;
                  return (
                    <Ficha
                      key={`g${fila.id}`}
                      foto={fila.fotoPrincipalUrl ? <FotoRepuesto src={resolveMediaUrl(fila.fotoPrincipalUrl)} icono={PackageSearch} /> : undefined}
                      icono={Bookmark}
                      arriba={fila.categoria}
                      titulo={fila.repuestoSolicitado}
                      datos={[autoDe(fila), [fila.comuna, fila.region].filter(Boolean).join(', '), plural(fila.totalCotizaciones || 0, 'oferta recibida', 'ofertas recibidas')]}
                      estado={<>{conOferta.has(fila.id) && <Estado tono="verde" icono={Send}>Ya ofertaste</Estado>}<Estado tono={abierto ? 'azul' : 'gris'} icono={abierto ? Clock : undefined}>{abierto ? `Quedan ${cuantoQueda(queda)}` : 'Cerrado'}</Estado></>}
                      onAbrir={() => navigate(auctionDetailPath(fila.id))}
                      acciones={<><Link className="vp-boton" to={auctionDetailPath(fila.id)}>Ver encargo <ArrowRight size={17} aria-hidden="true" /></Link><button type="button" className="vp-enlace" onClick={() => quitarGuardado(fila.id)} disabled={ocupado === fila.id}><Bookmark size={16} aria-hidden="true" /> Quitar de guardados</button></>}
                    />
                  );
                }
                if (filtro === 'preguntas') {
                  const respuestas = fila.respuestas || [];
                  return (
                    <Ficha
                      key={`p${fila.id}`}
                      icono={MessageCircle}
                      arriba={fecha(fila.createdAt)}
                      titulo={fila.necesidadTitulo}
                      datos={[<>Preguntaste: «{fila.texto}»</>]}
                      estado={<Estado tono={respuestas.length ? 'verde' : 'ambar'}>{respuestas.length ? 'Te respondieron' : 'Sin respuesta'}</Estado>}
                      acciones={<Link className="vp-boton is-suave" to={auctionDetailPath(fila.necesidadId)}>Ver encargo <ArrowRight size={17} aria-hidden="true" /></Link>}
                    >
                      {respuestas.map((r) => <div key={r.id} className="vr-mensaje"><strong>Respuesta del cliente</strong> <small>{fecha(r.createdAt)}</small><p>{r.texto}</p></div>)}
                    </Ficha>
                  );
                }
                const { necesidad, oferta } = fila;
                const [nombre, tono, Icono] = ESTADOS[oferta.estado] || [oferta.estado, 'azul', Send];
                const novedad = offerNews(oferta, seen[`offer:${oferta.id}`]);
                const faltan = oferta.itemsFaltantes?.length || 0;
                return (
                  <Ficha
                    key={oferta.id}
                    icono={PackageSearch}
                    arriba={`Encargo N.º ${necesidad.id} · ${fecha(oferta.actualizadaEn || oferta.enviadaEn)}`}
                    titulo={necesidad.titulo}
                    datos={[
                      [necesidad.vehiculo, plural(necesidad.itemsTotal, 'repuesto', 'repuestos'), necesidad.comprador].filter(Boolean).join(' · '),
                      OFERTA_EN_CURSO.includes(oferta.estado) && [competencia(oferta), sigueAbierto(necesidad) && `cierra en ${cuantoQueda(necesidad.segundosRestantes * 1000)}`].filter(Boolean).join(' · '),
                    ]}
                    estado={<Estado tono={tono} icono={Icono}>{nombre}</Estado>}
                    precio={dinero(oferta.totalVigente)}
                    precioNota="Tu oferta"
                    onAbrir={() => abrir(fila)}
                    acciones={(
                      <>
                        {oferta.pedidoId && <Link className="vp-boton" to={profileOrderPath(oferta.pedidoId)}><PackageCheck size={17} aria-hidden="true" /> Ver pedido</Link>}
                        <button type="button" className={oferta.pedidoId ? 'vp-enlace' : 'vp-boton is-suave'} onClick={() => abrir(fila)} aria-haspopup="dialog">Ver detalle</button>
                        {oferta.editable && <button type="button" className="vp-enlace" onClick={() => editar(necesidad.id)} disabled={ocupado === necesidad.id}><Pencil size={16} aria-hidden="true" /> {['ENVIADA', 'REVISADA'].includes(oferta.estado) ? 'Editar oferta' : 'Enviar nueva oferta'}</button>}
                        <Link className="vp-enlace" to={auctionDetailPath(necesidad.id)}>Ver encargo <ArrowRight size={16} aria-hidden="true" /></Link>
                      </>
                    )}
                  >
                    {(pasaElTope(fila) || faltan > 0) && (
                      <div className="vr-estados">
                        {pasaElTope(fila) && <Estado tono="ambar" icono={AlertCircle}>Quiere pagar hasta {dinero(necesidad.presupuestoMaximo)}</Estado>}
                        {faltan > 0 && <Estado tono="ambar" icono={AlertCircle}>Te {faltan === 1 ? 'falta 1 repuesto' : `faltan ${faltan} repuestos`}</Estado>}
                      </div>
                    )}
                    {novedad.hasNews && <p className="vr-novedad" role="status"><i aria-hidden="true" /> {novedad.summary}</p>}
                  </Ficha>
                );
              })}
            </div>
          )}
          <ListPager pagerProps={pagerProps} itemLabel={filtro === 'guardados' ? 'encargos' : filtro === 'preguntas' ? 'preguntas' : 'ofertas'} />
        </>
      );

  const ventanas = (
    <>
      {abierta && <DetalleOferta item={abierta} abriendo={ocupado === abierta.necesidad.id} error={error} onEditar={() => editar(abierta.necesidad.id)} onCerrar={() => { setError(''); setAbiertaId(null); }} />}
      {editando && <AuctionQuoteModal isOpen onClose={() => setEditando(null)} auction={editando} myQuote={editando.miCotizacion} sellerId={user?.sellerId || user?.proveedorId} onSuccess={cargar} />}
    </>
  );

  if (embedded) return <div className="vp vr">{contenido}{ventanas}</div>;

  const resumen = datos && consejoOfertas({ ganadas: cuantas('ganadas'), enCurso: cuantas('enCurso'), total: ofertas.length });
  return (
    <VistaPerfil className="vr" vista="gestion_subastas" icono={Send} consejo={resumen && { ...resumen, alTocar: resumen.filtro ? () => setFiltro(resumen.filtro) : verEncargos }} accion={ofertas.length ? <button type="button" className="vp-boton is-suave" onClick={verEncargos}><PackageSearch size={17} aria-hidden="true" /> Ver encargos</button> : null}>
      {contenido}
      {ventanas}
    </VistaPerfil>
  );
}
