import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CreditCard, ExternalLink, Eye, FolderOpen, ImageUp, LayoutTemplate, Loader2, Lock, Save, Truck, Undo2, X, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import {
  getDestacadosTiendaApi, getPersonalizacionTiendaApi, guardarPersonalizacionTiendaApi, resolveMediaUrl, subirPortadaTiendaApi, updateStoreDataApi,
} from '../services/api';
import { qk } from '../services/queryKeys';
import { usePermisosTienda } from '../hooks/usePermisosTienda';
import { yaSeAvisoDelPlan } from '../utils/limitePlan';
import { useDetallesDestacados } from '../hooks/useDetallesDestacados';
import { datosDeTienda, errorDeSeccion } from '../utils/datosTienda';
import {
  avanceTienda, BORRADOR_VACIO, borradorDe, camposCambiados, consejoRepuestin, desplazamiento, estadoSecciones, FALTANTES, GRUPOS, recordarSeccion,
  SECCIONES, textosSecciones,
} from '../utils/estudioTienda';
import ConfirmDialog from './ConfirmDialog';
import MiTiendaBanner from './MiTiendaBanner';
import MiTiendaCompartir from './MiTiendaCompartir';
import MiTiendaDestacados from './MiTiendaDestacados';
import MiTiendaFotos from './MiTiendaFotos';
import MiTiendaPromociones from './MiTiendaPromociones';
import MiTiendaSobre from './MiTiendaSobre';
import FueraDelPlan from './planes/FueraDelPlan';
import OfertaPermiso from './planes/OfertaPermiso';
import QuitarGuardado from './planes/QuitarGuardado';
import EditorDireccion from './tienda-datos/EditorDireccion';
import EditorHorario from './tienda-datos/EditorHorario';
import { EditorIdentidad, EditorRepresentante } from './tienda-datos/EditorIdentidad';
import EstudioConfianza from './tienda-estudio/EstudioConfianza';
import EstudioRepuestin from './tienda-estudio/EstudioRepuestin';
import EstudioSecciones from './tienda-estudio/EstudioSecciones';
import EstudioVistaPrevia from './tienda-estudio/EstudioVistaPrevia';
import { storePath } from '../routes/paths';
import '../styles/tienda-personalizada.css';
import '../styles/assistant.css';
import '../styles/assistant-visibility.css';
import '../styles/tienda-estudio.css';
import '../styles/tienda-datos.css';

const MAX_AVISO = 160;
const AVISOS = ['Este viernes atendemos hasta las 14:00', 'Llegaron repuestos nuevos: revisa el catálogo', 'Cerrado por vacaciones del 1 al 15 de febrero'];
const DURA_FIESTA = 6000;

/** Lo que se configura en otra parte, para no buscarlo aquí. */
const EN_OTRA_VISTA = [
  { id: 'tienda_envios', texto: 'Envíos', Icono: Truck },
  { id: 'tienda_bancarios', texto: 'Cuenta bancaria', Icono: CreditCard },
  { id: 'tienda_documentos', texto: 'Documentos', Icono: FolderOpen },
];

const seccionDe = (id) => SECCIONES.find((s) => s.id === id);

/**
 * «Mi tienda: datos y diseño»: todo lo de la tienda en un solo lugar. Repuestín dice qué conviene hacer, los mosaicos
 * abren una sección a la vez y la vista previa muestra el perfil con lo que se está editando. Lo escrito se guarda junto
 * con «Guardar cambios»; las promociones e imágenes, al momento.
 */
export default function MiTiendaPersonalizar({ sellerId, user, tienda, logo, portadaPerfil, seccionInicial, disponibles, onIr, onCambiarLogo, onCambiarPlantilla, onPortadaSubida }) {
  const { updateProfile } = useAuth();
  const { permitido, conCandado } = usePermisosTienda();
  const perfil = conCandado('perfil.editar', onCambiarLogo);
  const queryClient = useQueryClient();
  const archivoRef = useRef(null);
  const raizRef = useRef(null);
  const panelRef = useRef(null);
  const [datos, setDatos] = useState(null);
  const [borrador, setBorrador] = useState(BORRADOR_VACIO);
  // Nombre, dirección y representante: se guardan en la cuenta, aparte de lo demás.
  const [borradorDatos, setBorradorDatos] = useState({});
  const [seccion, setSeccion] = useState(seccionInicial || 'identidad');
  const [panelPromos, setPanelPromos] = useState(null);
  const [borradorPromocion, setBorradorPromocion] = useState(null);
  const [pedido, setPedido] = useState(null);
  const [ocupado, setOcupado] = useState('');
  const [error, setError] = useState('');
  const [fiesta, setFiesta] = useState(null);
  const [descartando, setDescartando] = useState(false);
  const [viendoHoja, setViendoHoja] = useState(false);
  // Al descartar, los editores vuelven a partir de lo guardado.
  const [vuelta, setVuelta] = useState(0);
  const guardados = datosDeTienda(user, tienda);
  const valores = { ...guardados, ...borradorDatos, horario: borrador.horario };
  const { detalles, recordar } = useDetallesDestacados(sellerId, borrador.destacados, panelPromos);

  // Llegó directo a una sección (guía de inicio o invitación): desde ahí se sigue la próxima vez.
  useEffect(() => { if (sellerId && seccionInicial) recordarSeccion(sellerId, seccionInicial); }, [sellerId, seccionInicial]);

  // Sin una sección pedida, parte por lo primero que falta.
  const alCargar = useRef(null);
  alCargar.current = (respuesta) => {
    const inicial = borradorDe(respuesta);
    setDatos(respuesta);
    setBorrador(inicial);
    if (seccionInicial) return;
    const estados = estadoSecciones({ datos: respuesta, borrador: inicial, promociones: [], logo, tienda: guardados, permitido });
    setSeccion(Object.keys(FALTANTES).find((id) => id !== 'promociones' && estados[id] === 'falta') || 'identidad');
  };
  useEffect(() => {
    if (!sellerId) return;
    getPersonalizacionTiendaApi(sellerId).then((respuesta) => alCargar.current(respuesta)).catch((err) => setError(err?.message || 'No pudimos cargar tu tienda.'));
  }, [sellerId]);

  // Una plantilla se elige fuera de este editor: se trae solo la portada, sin pisar lo escrito.
  const portadaVista = useRef(portadaPerfil);
  useEffect(() => {
    if (!sellerId || portadaVista.current === portadaPerfil) return;
    portadaVista.current = portadaPerfil;
    getPersonalizacionTiendaApi(sellerId).then((respuesta) => {
      setDatos(respuesta);
      queryClient.invalidateQueries({ queryKey: ['stores'] });
    }).catch(() => undefined);
  }, [sellerId, portadaPerfil, queryClient]);

  useEffect(() => {
    if (!fiesta) return undefined;
    const espera = setTimeout(() => setFiesta(null), DURA_FIESTA);
    return () => clearTimeout(espera);
  }, [fiesta]);

  useEffect(() => {
    if (!viendoHoja) return undefined;
    const alPresionar = (evento) => { if (evento.key === 'Escape') setViendoHoja(false); };
    document.addEventListener('keydown', alPresionar);
    return () => document.removeEventListener('keydown', alPresionar);
  }, [viendoHoja]);

  const cambiados = useMemo(() => (datos ? camposCambiados(borrador, datos) : {}), [borrador, datos]);
  const cambio = ({ campos = [] }) => campos.some((campo) => campo in cambiados || (campo in borradorDatos && borradorDatos[campo] !== guardados[campo]));
  const porGuardar = SECCIONES.filter(cambio).map(({ id }) => id);
  const pendientes = porGuardar.length;

  // Cerrar la pestaña con algo a medias pregunta antes.
  const aMedias = pendientes > 0 || Boolean(borradorPromocion);
  useEffect(() => {
    if (!aMedias) return undefined;
    const avisar = (evento) => evento.preventDefault();
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [aMedias]);

  const celebrar = useCallback((texto) => {
    setError('');
    setFiesta({ n: Date.now(), texto });
    raizRef.current?.scrollIntoView({ behavior: desplazamiento(), block: 'start' });
  }, []);

  const refrescarPublica = () => {
    getDestacadosTiendaApi(sellerId, { fresco: true }).catch(() => undefined);
    queryClient.invalidateQueries({ queryKey: ['tienda-destacados'] });
    queryClient.invalidateQueries({ queryKey: ['tienda-sobre'] });
    queryClient.invalidateQueries({ queryKey: ['stores'] });
  };

  const onCampo = (campo, valor) => { setBorrador((actual) => ({ ...actual, [campo]: valor })); setError(''); };
  const onDatos = (campos) => { setBorradorDatos((actual) => ({ ...actual, ...campos })); setError(''); };

  /** Guarda lo de la cuenta. Cada parte se suelta al quedar guardada: si la otra falla, no se repite. */
  const guardarDatos = async () => {
    const cambia = (id) => porGuardar.includes(id);
    const soltar = async (campos) => {
      // Se espera lo guardado antes de soltar el borrador, para que no parpadee el dato anterior.
      await queryClient.invalidateQueries({ queryKey: qk.sellerStore(sellerId) });
      setBorradorDatos((actual) => Object.fromEntries(Object.entries(actual).filter(([campo]) => !campos.includes(campo))));
    };
    if (cambia('identidad')) {
      await updateStoreDataApi(sellerId, { storeName: valores.nombre.trim() });
      await soltar(['nombre']);
    }
    if (!cambia('direccion') && !cambia('representante')) return;
    const resultado = await updateProfile({
      ...(cambia('direccion') && { address: valores.calle.trim(), region: valores.region, city: valores.comuna, ...(valores.comunaId && { comunaId: Number(valores.comunaId) }) }),
      ...(cambia('representante') && { userName: valores.representante.trim(), phone: valores.telefono.trim() }),
    });
    if (!resultado.success) throw new Error(resultado.error);
    await soltar(['calle', 'comuna', 'region', 'comunaId', 'representante', 'telefono']);
  };

  const guardar = async () => {
    const porCorregir = porGuardar.find((id) => errorDeSeccion(id, valores));
    if (porCorregir) {
      abrir(porCorregir);
      setError(errorDeSeccion(porCorregir, valores));
      return;
    }
    setOcupado('guardar');
    setError('');
    try {
      await guardarDatos();
      if (Object.keys(cambiados).length) {
        const respuesta = await guardarPersonalizacionTiendaApi(sellerId, cambiados);
        setDatos(respuesta);
        setBorrador(borradorDe(respuesta));
        if ('horario' in cambiados) queryClient.invalidateQueries({ queryKey: qk.sellerStore(sellerId) });
      }
      refrescarPublica();
      celebrar('¡Guardado! Puede tardar unos minutos en verse en tu tienda.');
    } catch (err) {
      setError(yaSeAvisoDelPlan(err) ? '' : err?.message || 'No pudimos guardar los cambios.');
    }
    setOcupado('');
  };

  const subir = async (evento) => {
    const archivo = evento.target.files?.[0];
    evento.target.value = '';
    if (!archivo) return;
    setOcupado('portada');
    setError('');
    try {
      const respuesta = await subirPortadaTiendaApi(sellerId, archivo);
      // Solo la portada: lo que se este escribiendo no se pisa.
      setDatos(respuesta);
      refrescarPublica();
      celebrar('¡Qué buena portada! Puede tardar unos minutos en verse en tu tienda.');
      // El encabezado del perfil usa la portada guardada en la sesion.
      await onPortadaSubida?.(respuesta.portadaUrl)?.catch(() => undefined);
    } catch (err) {
      setError(yaSeAvisoDelPlan(err) ? '' : err?.message || 'No pudimos subir la imagen.');
    }
    setOcupado('');
  };

  const elegir = (id) => {
    setSeccion(id);
    recordarSeccion(sellerId, id);
  };

  const abrir = (id) => {
    elegir(id);
    setViendoHoja(false);
    // Desde Repuestín o la vista previa, la sección puede haber quedado fuera de la pantalla.
    requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: desplazamiento(), block: 'nearest' }));
  };

  // En el celular los mosaicos ocupan la pantalla: al tocar uno se baja hasta su formulario.
  const tocar = (id) => (window.matchMedia('(max-width: 767px)').matches ? abrir(id) : elegir(id));

  const atenderConsejo = ({ ir, plantilla, promocion }) => {
    if (ir === 'guardar') { guardar(); return; }
    if (ir === 'promociones' && !borradorPromocion) setPedido({ n: Date.now(), plantilla, promocion });
    abrir(ir);
    // Con el nombre puesto, solo falta el logo: se abre su ventana.
    if (ir === 'identidad' && valores.nombre.trim()) perfil.onClick();
  };

  if (!datos) {
    return (
      <div className="te-estudio">
        {error ? <p className="pt-mensaje error" role="alert">{error}</p> : <p className="te-cargando"><Loader2 size={20} className="spin" /> Preparando tu tienda…</p>}
      </div>
    );
  }

  const promociones = panelPromos?.promociones || [];
  const plantillas = panelPromos?.plantillas || [];
  const situacion = { datos, borrador, promociones, logo, tienda: valores, permitido };
  const estados = estadoSecciones(situacion);
  const textos = textosSecciones(situacion);
  const sugerido = panelPromos
    ? consejoRepuestin({ estados, promociones, plantillas, borradorPromocion, armando: Boolean(borradorPromocion) && seccion === 'promociones', pendientes })
    : { texto: '¡Hola! Vamos a dejar tu tienda como nueva.' };
  // Ya está en la sección que propone: el botón queda solo si además hace algo.
  const consejo = sugerido.ir === seccion && !['promociones', 'identidad'].includes(seccion) ? { texto: sugerido.texto } : sugerido;
  const actual = seccionDe(seccion);
  const { Icono } = actual;
  const bloqueada = estados[seccion] === 'bloqueada';
  // La que cierra el permiso muestra qué hace y desde qué plan se tiene.
  const cerrada = actual.permiso && !permitido(actual.permiso) ? actual.permiso : null;
  const enlaceTienda = storePath({ id: sellerId, nombre: guardados.nombre });
  const otras = EN_OTRA_VISTA.filter(({ id }) => disponibles.has(id));

  /** Los destacados que su plan de hoy no trae no se muestran ni se cambian, pero se quitan uno por uno. */
  const quitarDestacado = async ({ id }) => {
    const respuesta = await guardarPersonalizacionTiendaApi(sellerId, { destacados: datos.destacados.filter((otro) => otro !== id) });
    setDatos(respuesta);
    setBorrador((actual) => ({ ...actual, destacados: respuesta.destacados || [] }));
    refrescarPublica();
  };
  const destacadosGuardados = seccion === 'destacados' && bloqueada && (
    <QuitarGuardado titulo="Tus destacados" onQuitar={quitarDestacado}
      guardados={(datos.destacados || []).map((id) => ({ id, nombre: detalles[id]?.titulo || `Repuesto ${id}` }))} />
  );

  const vistaPrevia = (
    <EstudioVistaPrevia tienda={valores} logo={logo} datos={datos} borrador={borrador} detalles={detalles} promociones={promociones}
      plantillas={plantillas} borradorPromocion={borradorPromocion} abierta={seccion} onAbrir={abrir} />
  );

  return (
    <div className="te-estudio td" ref={raizRef}>
      <EstudioRepuestin avance={avanceTienda(estados)} consejo={consejo} fiesta={fiesta} ocupado={Boolean(ocupado)} onAccion={atenderConsejo} />
      <div className="td-grupos">
        {GRUPOS.map(({ id: grupo, titulo }) => (
          <section key={grupo}>
            <h3>{titulo}</h3>
            <EstudioSecciones secciones={SECCIONES.filter((s) => s.grupo === grupo)} abierta={seccion} etiqueta={titulo} onAbrir={tocar}
              estados={{ ...estados, ...Object.fromEntries(porGuardar.map((id) => [id, 'pendiente'])) }}
              textos={{ ...textos, ...Object.fromEntries(porGuardar.map((id) => [id, 'Sin guardar'])) }} />
          </section>
        ))}
      </div>

      <div className="te-cuerpo">
        <section className="te-panel" ref={panelRef} style={{ '--tono': actual.tono }} aria-labelledby="te-titulo">
          <header key={`titulo-${seccion}`}>
            <i><Icono size={24} aria-hidden="true" /></i>
            <div>
              <h3 id="te-titulo">{actual.titulo}</h3>
              <p>{actual.detalle}</p>
            </div>
            {actual.alMomento && !bloqueada && <span className="te-al-momento"><Zap size={13} aria-hidden="true" /> Se publica al momento</span>}
          </header>

          {/* Sigue montada en las demás secciones: así no se pierde la promoción a medias. */}
          <div hidden={seccion !== 'promociones'}>
            {seccion === 'promociones' && cerrada && <OfertaPermiso clave={cerrada} />}
            <MiTiendaPromociones sellerId={sellerId} pedido={pedido} onPanel={setPanelPromos} onBorrador={setBorradorPromocion} onPublicada={celebrar} />
            {datos.bannerPermitido && !cerrada && !borradorPromocion && (
              <div className="te-grupo">
                <MiTiendaBanner sellerId={sellerId} url={datos.bannerUrl} hasta={datos.bannerHasta} titulo="Tu propio banner de ofertas"
                  onCambio={(respuesta) => { setDatos(respuesta); refrescarPublica(); }} />
              </div>
            )}
          </div>

          {seccion !== 'promociones' && (
            <div key={`contenido-${seccion}-${vuelta}`} className="te-contenido">
              {cerrada ? <OfertaPermiso clave={cerrada}>{destacadosGuardados}</OfertaPermiso> : bloqueada && <div className="te-bloqueo"><Lock size={26} aria-hidden="true" /><FueraDelPlan /></div>}
              {!cerrada && destacadosGuardados}

              {seccion === 'identidad' && <EditorIdentidad valores={valores} logo={logo} onDatos={onDatos} onCambiarLogo={onCambiarLogo} cerrado={perfil.candado ? perfil.onClick : undefined} />}
              {seccion === 'direccion' && <EditorDireccion valores={valores} onCampos={onDatos} />}
              {seccion === 'horario' && <EditorHorario horario={borrador.horario} onHorario={(valor) => onCampo('horario', valor)} />}
              {seccion === 'representante' && <EditorRepresentante valores={valores} onDatos={onDatos} />}

              {seccion === 'destacados' && !bloqueada && (
                <MiTiendaDestacados sellerId={sellerId} elegidos={borrador.destacados} maximo={datos.maximoDestacados}
                  detalles={detalles} recordar={recordar} onChange={(valor) => onCampo('destacados', valor)} />
              )}

              {seccion === 'portada' && !bloqueada && (
                <>
                  <div className="te-portada">
                    {datos.portadaUrl ? <img src={resolveMediaUrl(datos.portadaUrl)} alt="Portada actual de tu tienda" /> : <p>Aún no tienes portada</p>}
                  </div>
                  <input ref={archivoRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={subir} />
                  <div className="te-tarjetones">
                    <button type="button" onClick={() => archivoRef.current?.click()} disabled={Boolean(ocupado)}>
                      <i>{ocupado === 'portada' ? <Loader2 size={22} className="spin" /> : <ImageUp size={22} aria-hidden="true" />}</i>
                      <strong>Subir mi portada</strong><small>JPG, PNG o WEBP, hasta 5 MB</small>
                    </button>
                    {onCambiarPlantilla && (
                      <button type="button" onClick={onCambiarPlantilla}>
                        <i><LayoutTemplate size={22} aria-hidden="true" /></i><strong>Elegir una plantilla</strong><small>Portadas listas de RepuesTop</small>
                      </button>
                    )}
                  </div>
                  <p className="te-nota">Sin teléfonos, correos ni direcciones web en la imagen. RepuesTop revisa las portadas y puede retirarlas.</p>
                </>
              )}

              {seccion === 'aviso' && !bloqueada && (
                <>
                  <div className={`te-cinta ${borrador.aviso.trim() ? '' : 'is-vacia'}`} aria-hidden="true">
                    <p><span>{borrador.aviso.trim() || 'Tu aviso pasará por aquí'}</span><span>{borrador.aviso.trim() || 'Tu aviso pasará por aquí'}</span></p>
                  </div>
                  <label className="pt-campo">
                    Escribe tu aviso
                    <textarea rows={3} maxLength={MAX_AVISO} value={borrador.aviso} onChange={(e) => onCampo('aviso', e.target.value)} placeholder={AVISOS[0]} />
                    <span className="pt-contador">{borrador.aviso.length}/{MAX_AVISO}</span>
                  </label>
                  <div className="te-chips" role="group" aria-label="Avisos de ejemplo">
                    <span>O parte de un ejemplo</span>
                    {AVISOS.map((texto) => <button key={texto} type="button" className="te-chip" onClick={() => onCampo('aviso', texto)}>{texto}</button>)}
                  </div>
                </>
              )}

              {seccion === 'historia' && !bloqueada && <MiTiendaSobre descripcion={borrador.descripcion} anioInicio={borrador.anioInicio} onCampo={onCampo} />}
              {seccion === 'confianza' && !bloqueada && <EstudioConfianza datos={datos} borrador={borrador} onCampo={onCampo} />}
              {seccion === 'fotos' && !bloqueada && (
                // Solo las fotos: lo que se este escribiendo no se pisa.
                <MiTiendaFotos sellerId={sellerId} fotos={datos.fotos} maximo={datos.maximoFotos}
                  onFotos={(respuesta) => { setDatos(respuesta); refrescarPublica(); }} />
              )}
              {seccion === 'compartir' && <MiTiendaCompartir sellerId={sellerId} storeName={guardados.nombre} logo={logo} portada={resolveMediaUrl(datos.portadaUrl)} />}
            </div>
          )}
        </section>

        <aside className="te-lado" aria-label="Vista previa de tu tienda">
          <header><span><i aria-hidden="true" /> Así se ve tu tienda</span><Link to={enlaceTienda}>Ver mi tienda <ExternalLink size={14} aria-hidden="true" /></Link></header>
          {vistaPrevia}
          <small>Versión reducida. Toca una parte para editarla.</small>
        </aside>
      </div>

      {otras.length > 0 && (
        <nav className="td-otras" aria-label="Se configura en otra vista">
          <strong>¿Buscas otra cosa?</strong>
          {otras.map(({ id, texto, Icono: Otro }) => <button key={id} type="button" onClick={() => onIr(id)}><Otro size={16} aria-hidden="true" /> {texto}</button>)}
        </nav>
      )}

      <div className={`te-barra ${pendientes > 0 || error ? 'is-visible' : ''}`}>
        {error ? <p className="pt-mensaje error" role="alert">{error}</p>
          : pendientes > 0 && <p><b key={pendientes}>{pendientes}</b> <span>{pendientes === 1 ? 'cambio' : 'cambios'} <em>sin guardar</em></span></p>}
        <button type="button" className="pt-boton te-ver" onClick={() => setViendoHoja(true)}><Eye size={18} aria-hidden="true" /> <b>Ver<span> cómo queda</span></b></button>
        {pendientes > 0 && (
          <>
            <button type="button" className="pt-boton te-descartar" onClick={() => setDescartando(true)} disabled={Boolean(ocupado)} aria-label="Descartar los cambios"><Undo2 size={17} aria-hidden="true" /> <span>Descartar</span></button>
            <button type="button" className="pt-boton principal te-publicar" onClick={guardar} disabled={Boolean(ocupado)}>
              {ocupado === 'guardar' ? <Loader2 size={18} className="spin" /> : <Save size={18} aria-hidden="true" />} {ocupado === 'guardar' ? 'Guardando…' : <>Guardar <span>cambios</span></>}
            </button>
          </>
        )}
      </div>

      {viendoHoja && createPortal(
        <div className="pt-fondo" onClick={() => setViendoHoja(false)}>
          <div className="te-hoja" role="dialog" aria-modal="true" aria-label="Vista previa de tu tienda" onClick={(e) => e.stopPropagation()}>
            <header>
              <strong>Así se ve tu tienda</strong>
              <Link to={enlaceTienda}>Ver mi tienda <ExternalLink size={14} aria-hidden="true" /></Link>
              <button type="button" className="pt-cerrar" autoFocus onClick={() => setViendoHoja(false)} aria-label="Cerrar"><X size={20} /></button>
            </header>
            {vistaPrevia}
          </div>
        </div>,
        document.body,
      )}

      <ConfirmDialog isOpen={descartando} title="¿Descartar los cambios?" message="Tu tienda queda como estaba y se pierde lo que editaste."
        confirmLabel="Sí, descartar" cancelLabel="Seguir editando"
        onConfirm={() => { setBorrador(borradorDe(datos)); setBorradorDatos({}); setVuelta((n) => n + 1); setError(''); setDescartando(false); }} onCancel={() => setDescartando(false)} />
    </div>
  );
}
