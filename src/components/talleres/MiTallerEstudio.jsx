import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarClock, CreditCard, ExternalLink, Eye, Loader2, Lock, Save, Undo2, Users, X, Zap } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { PRINCIPAL_AGENDA_ID } from '../../data/agendaConfig';
import { toWorkshopHoursPayload } from '../../data/workshopHours';
import { useTopesTaller } from '../../hooks/useTopesTaller';
import { useParametro } from '../../remoteConfig/hooks';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { tallerPath } from '../../routes/paths';
import { getAgendaConfigs } from '../../services/agendaConfigsStorage';
import { getAutomotiveServiceAccreditationApi, updateAutomotiveServiceHoursApi } from '../../services/api';
import { fetchMiTaller, updateMiTallerPerfil } from '../../services/talleresStorage';
import {
  destacarServiciosTallerApi, getDiagnosticStatus, getTallerInfo, getTallerPersonalizacion, saveTallerInfo, saveTallerPersonalizacion,
} from '../../services/workshopApi';
import {
  avanceTaller, cambiosDe, consejoTaller, errorDeSeccion, estadoSecciones, GRUPOS, guardadosDe, primeraPorCompletar, SECCIONES, seccionDelCampo, seccionDelError,
  solo24Horas, textosSecciones,
} from '../../utils/estudioTaller';
import { desplazamiento } from '../../utils/estudioTienda';
import { campoDelError } from '../../utils/limitePlan';
import ConfirmDialog from '../ConfirmDialog';
import MiTiendaCompartir from '../MiTiendaCompartir';
import { EditorCompras, EditorCuenta, FichaAcreditacion } from '../taller-estudio/EditoresCuenta';
import { EditorContacto, EditorDireccion, EditorHorario, EditorIdentidad } from '../taller-estudio/EditoresDatos';
import { DesdePlan, EditorAviso, EditorDistingue, EditorFotos, EditorPortada, EditorSobre } from '../taller-estudio/EditoresPerfil';
import TallerVistaPrevia from '../taller-estudio/TallerVistaPrevia';
import EstudioRepuestin from '../tienda-estudio/EstudioRepuestin';
import EstudioSecciones from '../tienda-estudio/EstudioSecciones';
import ProfileWorkshopServicesPanel from '../workshop/ProfileWorkshopServicesPanel';
import './ads-wall.css';
import '../../styles/tienda-personalizada.css';
import '../../styles/assistant.css';
import '../../styles/assistant-visibility.css';
import '../../styles/tienda-estudio.css';
import '../../styles/tienda-datos.css';
import '../../styles/taller-estudio.css';

const DURA_FIESTA = 6000;
// Si el tope del plan no llega, se asume el de un taller sin plan.
const FOTOS_SIN_PLAN = 6;
// Lo escrito sin guardar sobrevive a pasearse por otras secciones del perfil. Va con su cuenta: otra sesión parte limpia.
const enEspera = { cuenta: null, borrador: {} };
const conPrefijo = (digitos) => (digitos ? `56${digitos}` : '');

const seccionDe = (id) => SECCIONES.find((s) => s.id === id);

/**
 * «Mi taller: datos y diseño»: todo lo del taller en un solo lugar, primero lo que ven sus clientes y al final lo de su
 * cuenta y sus compras. Repuestín dice qué conviene hacer, los mosaicos abren una sección a la vez y la vista previa
 * muestra el perfil con lo que se está editando. Lo escrito se guarda junto con «Guardar cambios»; las imágenes y los
 * servicios, al momento. `?seccion=` abre una sección y `?nuevo=1`, un servicio nuevo.
 */
export default function MiTallerEstudio({ onIr, onCambiarLogo }) {
  const { user, updateProfile } = useAuth();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const conPlan = useParametro('taller.plan.activo', false);
  const { permitido } = usePermisosCuenta();
  const { topes } = useTopesTaller();
  const maximoFotos = topes?.fotos ?? FOTOS_SIN_PLAN;
  const raizRef = useRef(null);
  const panelRef = useRef(null);
  const pedidaRef = useRef(false);
  const [datos, setDatos] = useState(null);
  // El taller ya sale en el buscador; `null` mientras no se sabe.
  const [activo, setActivo] = useState(null);
  const cuenta = String(user?.userId ?? user?.id ?? '');
  const [borrador, setBorrador] = useState(() => (enEspera.cuenta === cuenta ? enEspera.borrador : {}));
  useEffect(() => { Object.assign(enEspera, { cuenta, borrador }); }, [cuenta, borrador]);
  const [seccion, setSeccion] = useState('identidad');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  // Lo que el servidor pidió corregir en un campo: { campo, texto }.
  const [malo, setMalo] = useState(null);
  const [fiesta, setFiesta] = useState(null);
  const [descartando, setDescartando] = useState(false);
  const [viendoHoja, setViendoHoja] = useState(false);
  // Al descartar o guardar, los editores vuelven a partir de lo guardado.
  const [vuelta, setVuelta] = useState(0);

  const cargar = useCallback(async () => {
    const [expediente, taller, info, vitrina, agendas] = await Promise.all([
      getAutomotiveServiceAccreditationApi(), fetchMiTaller(), getTallerInfo(), getTallerPersonalizacion(), getAgendaConfigs(),
    ]);
    const nuevos = { expediente, taller, info: info.info, opciones: info, vitrina, agenda: agendas.find(({ id }) => id === PRINCIPAL_AGENDA_ID) || null };
    setDatos(nuevos);
    return nuevos;
  }, []);

  // Un enlace abre su sección, también con la vista ya abierta. Se consume una sola vez.
  const pedida = params.get('seccion');
  const servicioNuevo = params.get('nuevo') === '1';
  useEffect(() => {
    if (!pedida && !servicioNuevo) return;
    const id = servicioNuevo ? 'servicios' : pedida === 'agenda' ? 'horario' : pedida;
    if (seccionDe(id)) { pedidaRef.current = true; setSeccion(id); }
    if (pedida) setParams((antes) => { const sin = new URLSearchParams(antes); sin.delete('seccion'); return sin; }, { replace: true });
  }, [pedida, servicioNuevo, setParams]);

  // Sin una sección pedida, parte por lo primero que falta.
  const alCargar = useRef(null);
  alCargar.current = (nuevos) => {
    if (pedidaRef.current) return;
    setSeccion(primeraPorCompletar(estadoSecciones({ ...nuevos, valores: guardadosDe(user, nuevos), maximoFotos })));
  };
  const iniciar = useCallback(() => {
    setError('');
    cargar().then((nuevos) => alCargar.current(nuevos)).catch((err) => setError(err?.message || 'No pudimos cargar tu taller.'));
    getDiagnosticStatus().then((estado) => setActivo(Boolean(estado?.activo))).catch(() => undefined);
  }, [cargar]);
  useEffect(() => { iniciar(); }, [iniciar]);

  // El logo se cambia en la ventana de la foto de perfil: al volver con otro, se trae el del taller.
  const logoVisto = useRef(user?.userProfileUrl);
  useEffect(() => {
    if (logoVisto.current === user?.userProfileUrl) return;
    logoVisto.current = user?.userProfileUrl;
    cargar().catch(() => undefined);
  }, [user?.userProfileUrl, cargar]);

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

  // Llegó por un enlace a una sección: se baja hasta ella cuando ya está en pantalla.
  const listo = Boolean(datos);
  useEffect(() => {
    if (listo && pedidaRef.current) panelRef.current?.scrollIntoView({ block: 'nearest' });
  }, [listo]);

  const guardados = datos ? guardadosDe(user, datos) : {};
  // Lo que quedó escrito con un plan que lo traía no se guarda con uno que ya no; vaciarlo o apagarlo, sí.
  const escrito = { ...borrador };
  if (escrito.whatsapp && !permitido('contacto.whatsapp')) delete escrito.whatsapp;
  if (escrito.reservas && !permitido('citas.max_mes')) delete escrito.reservas;
  const cambios = datos ? cambiosDe(escrito, guardados) : {};
  const porGuardar = SECCIONES.filter(({ campos = [] }) => campos.some((campo) => campo in cambios)).map(({ id }) => id);
  const pendientes = porGuardar.length;

  // Cerrar la pestaña con algo a medias pregunta antes.
  const aMedias = pendientes > 0;
  useEffect(() => {
    if (!aMedias) return undefined;
    const avisar = (evento) => evento.preventDefault();
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [aMedias]);

  if (!datos) {
    return (
      <div className="te-estudio">
        {error ? <div className="te-bloqueo" role="alert"><p>{error}</p><button type="button" className="pt-boton" onClick={iniciar}>Reintentar</button></div>
          : <p className="te-cargando"><Loader2 size={20} className="spin" /> Preparando tu taller…</p>}
      </div>
    );
  }

  const { taller, vitrina, expediente, opciones } = datos;
  const valores = { ...guardados, ...escrito };
  const situacion = { valores, taller, vitrina, maximoFotos };
  const estados = estadoSecciones(situacion);
  const textos = textosSecciones({ ...situacion, conWhatsapp: permitido('contacto.whatsapp') });
  const actual = seccionDe(seccion);
  const { Icono } = actual;
  const bloqueada = estados[seccion] === 'bloqueada';
  const publicado = taller.services.length > 0;
  const enlace = tallerPath({ id: taller.id, name: taller.name });

  const refrescarPublica = () => queryClient.invalidateQueries({ queryKey: ['taller'] });
  const celebrar = (texto) => {
    setError('');
    setFiesta({ n: Date.now(), texto });
    raizRef.current?.scrollIntoView({ behavior: desplazamiento(), block: 'start' });
  };
  const onCampos = (campos) => { setBorrador((antes) => ({ ...antes, ...campos })); setError(''); setMalo(null); };
  const onTaller = (nuevo, mensaje) => {
    setDatos((antes) => ({ ...antes, taller: nuevo }));
    refrescarPublica();
    if (mensaje) celebrar(mensaje);
  };

  const abrir = (id) => {
    setSeccion(id);
    setViendoHoja(false);
    // Desde Repuestín o la vista previa, la sección puede haber quedado fuera de la pantalla.
    requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: desplazamiento(), block: 'nearest' }));
  };
  // En el celular los mosaicos ocupan la pantalla: al tocar uno se baja hasta su formulario.
  const tocar = (id) => (window.matchMedia('(max-width: 767px)').matches ? abrir(id) : setSeccion(id));

  /** Lo que se guarda y en qué orden: las citas en línea necesitan el horario antes. */
  const partes = [
    [['responsable', 'telefono', 'facturaRut', 'facturaRazonSocial', 'facturaGiro'], async (c) => {
      const resultado = await updateProfile({
        ...('responsable' in c && { userName: c.responsable.trim() }),
        // Desde la cuenta, el servidor lleva el mismo teléfono al perfil del taller.
        ...('telefono' in c && { phone: `+${conPrefijo(c.telefono)}` }),
        ...('facturaRut' in c && { facturaRut: c.facturaRut }),
        ...('facturaRazonSocial' in c && { facturaRazonSocial: c.facturaRazonSocial.trim() }),
        ...('facturaGiro' in c && { facturaGiro: c.facturaGiro.trim() }),
      });
      if (!resultado.success) throw new Error(resultado.error);
    }],
    [['horario'], (c) => updateAutomotiveServiceHoursApi(toWorkshopHoursPayload(c.horario))],
    [['whatsapp', 'domicilio', 'reservas'], (c) => updateMiTallerPerfil({
      ...('whatsapp' in c && { whatsapp: conPrefijo(c.whatsapp) }),
      ...('domicilio' in c && { homeService: c.domicilio }),
      ...('reservas' in c && { hasOnlineBooking: c.reservas && !solo24Horas(valores) }),
    })],
    [['descripcion', 'anios', 'garantia', 'equipamiento'], () => saveTallerInfo({
      descripcion: valores.descripcion.trim(), aniosExperiencia: Number(valores.anios), garantia: valores.garantia, equipamiento: valores.equipamiento,
    })],
    [['atributos', 'aviso'], (c) => saveTallerPersonalizacion(c)],
  ];

  const guardar = async () => {
    const porCorregir = porGuardar.find((id) => errorDeSeccion(id, valores, cambios));
    if (porCorregir) {
      abrir(seccionDelError(porCorregir, valores));
      setError(errorDeSeccion(porCorregir, valores, cambios));
      return;
    }
    setOcupado(true);
    setError('');
    setMalo(null);
    const hechos = [];
    let fallo = null;
    for (const [campos, accion] of partes) {
      const suyos = Object.fromEntries(Object.entries(cambios).filter(([campo]) => campos.includes(campo)));
      if (!Object.keys(suyos).length) continue;
      try {
        await accion(suyos);
        hechos.push(...campos);
      } catch (err) {
        fallo = err;
        break;
      }
    }
    // Se espera lo guardado antes de soltarlo del borrador, para que no parpadee el dato anterior. Lo que falló queda escrito.
    if (hechos.length) {
      await cargar().catch(() => undefined);
      setBorrador((antes) => Object.fromEntries(Object.entries(antes).filter(([campo]) => !hechos.includes(campo))));
      refrescarPublica();
    }
    const suSeccion = fallo && seccionDelCampo(campoDelError(fallo));
    if (suSeccion) {
      abrir(suSeccion);
      setMalo({ campo: campoDelError(fallo), texto: fallo.message });
    } else if (fallo) setError(fallo.message || 'No pudimos guardar los cambios.');
    else {
      setVuelta((n) => n + 1);
      celebrar(publicado ? '¡Guardado! Ya se ve en tu perfil.' : '¡Guardado! Se verá en tu perfil cuando lo publiques.');
    }
    setOcupado(false);
  };

  const errorDe = (campo) => (malo?.campo === campo ? malo.texto : '');

  const atenderConsejo = ({ ir }) => {
    if (ir === 'guardar') { guardar(); return; }
    if (ir === 'plan') { onIr('diagnostico'); return; }
    abrir(ir);
    if (ir === 'identidad') onCambiarLogo();
    if (ir === 'servicios') setParams({ nuevo: '1' }, { replace: true });
  };

  const destacados = (vitrina.destacados || []).map(String);
  const onVitrina = (respuesta) => { setDatos((antes) => ({ ...antes, vitrina: respuesta })); refrescarPublica(); };
  const destacar = async (id) => {
    const ids = destacados.includes(id) ? destacados.filter((x) => x !== id) : [...destacados, id];
    onVitrina(await destacarServiciosTallerApi(ids.map(Number)));
    // El perfil trae los destacados primero.
    cargar().catch(() => undefined);
  };

  const sugerido = consejoTaller({ estados, valores, activo, conPlan, pendientes, conWhatsapp: permitido('contacto.whatsapp'), conCitas: permitido('citas.max_mes') });
  // Ya está en la sección que propone: el botón queda solo si además hace algo.
  const consejo = sugerido.ir === seccion && !['servicios', 'identidad'].includes(seccion) ? { texto: sugerido.texto } : sugerido;
  const vistaPrevia = (
    <TallerVistaPrevia taller={taller} vitrina={vitrina} valores={valores} activo={activo} conPlan={conPlan} maximoFotos={maximoFotos} abierta={seccion} onAbrir={abrir} />
  );
  const verPerfil = publicado && <Link to={enlace}>Ver mi perfil <ExternalLink size={14} aria-hidden="true" /></Link>;

  return (
    <div className="te-estudio td tt" ref={raizRef}>
      <EstudioRepuestin avance={avanceTaller(estados)} consejo={consejo} fiesta={fiesta} ocupado={ocupado} onAccion={atenderConsejo}
        medida="Taller listo" textos={['de tu taller listo', '¡Taller listo!']} />
      <div className="td-grupos">
        {GRUPOS.map(({ id: grupo, titulo, detalle }) => (
          <section key={grupo}>
            <h3>{titulo} <small>{detalle}</small></h3>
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
            {actual.alMomento && <span className="te-al-momento"><Zap size={13} aria-hidden="true" /> Se publica al momento</span>}
          </header>

          <div key={`contenido-${seccion}-${vuelta}`} className="te-contenido">
            {bloqueada && <div className="te-bloqueo"><Lock size={26} aria-hidden="true" /><DesdePlan clave={seccion === 'fotos' ? 'fotos.max' : 'pagina.color_aviso'} /></div>}

            {seccion === 'identidad' && <EditorIdentidad taller={taller} onCambiarLogo={onCambiarLogo} />}
            {seccion === 'direccion' && <EditorDireccion taller={taller} valores={valores} onCampos={onCampos} />}
            {seccion === 'contacto' && <EditorContacto valores={valores} activo={activo} conPlan={conPlan} onCampos={onCampos} />}
            {seccion === 'horario' && <EditorHorario valores={valores} onCampos={onCampos} error={errorDe('servicios24Horas')} />}

            {seccion === 'servicios' && (
              <ProfileWorkshopServicesPanel destacados={destacados} maximoDestacados={vitrina.maximoDestacados} onDestacar={destacar}
                onCambio={() => { cargar().catch(() => undefined); refrescarPublica(); }} />
            )}
            {seccion === 'portada' && <EditorPortada taller={taller} onTaller={onTaller} />}
            {seccion === 'fotos' && !bloqueada && <EditorFotos taller={taller} maximo={maximoFotos} onTaller={onTaller} />}
            {seccion === 'sobre' && <EditorSobre valores={valores} garantias={opciones.opcionesGarantia} onCampos={onCampos} error={errorDe('descripcion')} />}
            {seccion === 'distingue' && <EditorDistingue valores={valores} vitrina={vitrina} equipos={opciones.opcionesEquipamiento} onCampos={onCampos} error={errorDe('equipamiento')} />}
            {seccion === 'aviso' && !bloqueada && <EditorAviso valores={valores} vitrina={vitrina} onCampos={onCampos} onVitrina={onVitrina} />}
            {seccion === 'compartir' && <MiTiendaCompartir taller={taller} />}

            {seccion === 'acreditacion' && <FichaAcreditacion expediente={expediente} captador={user?.captadorPublicidad} />}
            {seccion === 'cuenta' && <EditorCuenta user={user} valores={valores} onCampos={onCampos} />}
            {seccion === 'compras' && <EditorCompras user={user} valores={valores} onCampos={onCampos} />}
          </div>
        </section>

        <aside className="te-lado" aria-label="Vista previa de tu perfil">
          <header><span><i aria-hidden="true" /> Así te ven tus clientes</span>{verPerfil}</header>
          {vistaPrevia}
          <small>{publicado ? 'Versión reducida. Toca una parte para editarla.' : 'Agrega un servicio para publicar tu perfil.'}</small>
        </aside>
      </div>

      <nav className="td-otras" aria-label="Está en otra vista">
        <strong>¿Buscas otra cosa?</strong>
        <button type="button" onClick={() => onIr('citas_taller')}><CalendarClock size={16} aria-hidden="true" /> Citas del taller</button>
        <button type="button" onClick={() => onIr('clientes_taller')}><Users size={16} aria-hidden="true" /> Mis clientes</button>
        <button type="button" onClick={() => onIr('diagnostico')}><CreditCard size={16} aria-hidden="true" /> Mi plan</button>
      </nav>

      <div className={`te-barra ${pendientes > 0 || error ? 'is-visible' : ''}`}>
        {error ? <p className="pt-mensaje error" role="alert">{error}</p>
          : pendientes > 0 && <p><b key={pendientes}>{pendientes}</b> <span>{pendientes === 1 ? 'cambio' : 'cambios'} <em>sin guardar</em></span></p>}
        <button type="button" className="pt-boton te-ver" onClick={() => setViendoHoja(true)}><Eye size={18} aria-hidden="true" /> <b>Ver<span> cómo queda</span></b></button>
        {pendientes > 0 && (
          <>
            <button type="button" className="pt-boton te-descartar" onClick={() => setDescartando(true)} disabled={ocupado} aria-label="Descartar los cambios"><Undo2 size={17} aria-hidden="true" /> <span>Descartar</span></button>
            <button type="button" className="pt-boton principal te-publicar" onClick={guardar} disabled={ocupado}>
              {ocupado ? <Loader2 size={18} className="spin" /> : <Save size={18} aria-hidden="true" />} {ocupado ? 'Guardando…' : <>Guardar <span>cambios</span></>}
            </button>
          </>
        )}
      </div>

      {viendoHoja && createPortal(
        <div className="pt-fondo" onClick={() => setViendoHoja(false)}>
          <div className="te-hoja" role="dialog" aria-modal="true" aria-label="Vista previa de tu perfil" onClick={(e) => e.stopPropagation()}>
            <header>
              <strong>Así te ven tus clientes</strong>
              {verPerfil}
              <button type="button" className="pt-cerrar" autoFocus onClick={() => setViendoHoja(false)} aria-label="Cerrar"><X size={20} /></button>
            </header>
            {vistaPrevia}
          </div>
        </div>,
        document.body,
      )}

      <ConfirmDialog isOpen={descartando} title="¿Descartar los cambios?" message="Tu taller queda como estaba y se pierde lo que editaste."
        confirmLabel="Sí, descartar" cancelLabel="Seguir editando"
        onConfirm={() => { setBorrador({}); setVuelta((n) => n + 1); setError(''); setMalo(null); setDescartando(false); }} onCancel={() => setDescartando(false)} />
    </div>
  );
}
