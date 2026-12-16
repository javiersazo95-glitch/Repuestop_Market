import React, { useEffect, useRef, useState } from 'react';
import { BadgeCheck, CalendarClock, Camera, CreditCard, Loader2, Lock, PenLine, Plus, ShieldCheck, Store, UserRound, Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { createDefaultAgendaConfig, PRINCIPAL_AGENDA_ID } from '../../data/agendaConfig';
import { hoursFromRecord, needsRegularHours, toWorkshopHoursPayload } from '../../data/workshopHours';
import { useEstudio } from '../../hooks/useEstudio';
import { useTopesTaller } from '../../hooks/useTopesTaller';
import { helpContactPath, profilePath, tallerPath } from '../../routes/paths';
import { getAgendaConfigs } from '../../services/agendaConfigsStorage';
import {
  getAutomotiveServiceAccreditationApi, toMediaPath, updateAutomotiveServiceHoursApi, updateAutomotiveServiceLogoApi,
} from '../../services/api';
import { fetchMiTaller, selectTallerCoverTemplate, uploadTallerPhotos } from '../../services/talleresStorage';
import {
  destacarServiciosTallerApi, getTallerInfo, getTallerPersonalizacion, quitarBannerTallerApi, saveTallerInfo, saveTallerPersonalizacion, subirBannerTallerApi,
} from '../../services/workshopApi';
import {
  avanceTaller, borradorTaller, cambiaInfo, cambiosTaller, consejoTaller, errorTaller, estadoTaller, GRUPOS_TALLER, loQueFaltaTaller, MAX_DESCRIPCION,
  MAX_EQUIPAMIENTO, SECCIONES_TALLER, textosTaller,
} from '../../utils/estudioTaller';
import { formatCLP } from '../../utils/partAssistant';
import MiTiendaBanner from '../MiTiendaBanner';
import MiTiendaCompartir from '../MiTiendaCompartir';
import EstudioMarco from '../estudio/EstudioMarco';
import EditorFotosTaller from '../taller-estudio/EditorFotosTaller';
import EditorPortadaTaller from '../taller-estudio/EditorPortadaTaller';
import VistaTaller from '../taller-estudio/VistaTaller';
import { Opciones } from '../tienda-estudio/EstudioConfianza';
import EstudioRepuestin from '../tienda-estudio/EstudioRepuestin';
import WorkshopHoursSection from './WorkshopHoursSection';
// Trae los estilos del editor de horario.
import './ads-wall.css';

// Si el tope del plan no llega, se asume el de un taller sin plan.
const FOTOS_SIN_PLAN = 6;
const TEXTOS_AVANCE = ['de tu taller listo', '¡Taller listo!'];
const AVISOS = ['Este sábado atendemos hasta las 14:00', 'Esta semana, revisión de frenos sin costo', 'Cerrado por vacaciones del 1 al 15 de febrero'];
/** Comienzos de frase para no partir de una hoja en blanco: el taller los completa. */
const COMIENZOS = ['Somos especialistas en ', 'Atendemos las marcas ', 'Lo que nos distingue es ', 'Antes de cada trabajo '];

/** Sin horario registrado se parte de uno de estos y se ajusta. `endDay`: 4 = viernes, 5 = sábado. */
const HORARIOS = [{ titulo: 'Lunes a viernes', endDay: 4 }, { titulo: 'Lunes a sábado', endDay: 5 }];

const enOpciones = (lista) => lista.map((texto) => ({ valor: texto, etiqueta: texto }));

/** Todo lo que se edita del taller, o `sinAcreditar` mientras RepuesTop no lo apruebe. */
async function cargarTaller() {
  const expediente = await getAutomotiveServiceAccreditationApi();
  if (String(expediente?.estado || '').toUpperCase() !== 'APROBADO') return { sinAcreditar: true };
  const [datos, taller, info, agendas] = await Promise.all([
    getTallerPersonalizacion(), fetchMiTaller(), getTallerInfo(), getAgendaConfigs().catch(() => []),
  ]);
  const horario = hoursFromRecord(expediente, agendas.find(({ id }) => id === PRINCIPAL_AGENDA_ID) || null);
  return {
    datos,
    taller,
    opciones: { garantia: info?.opcionesGarantia || [], equipamiento: info?.opcionesEquipamiento || [] },
    inicial: borradorTaller({ datos, info: info?.info, horario }),
  };
}

/**
 * «Personalizar mi taller», con el mismo diseño que «Mi tienda: datos y diseño»: todo lo que el cliente ve del taller en un
 * solo lugar. Lo escrito se guarda junto con «Guardar cambios»; el logo, la portada, las fotos y el banner, al momento.
 * Los servicios con precio y las citas siguen en sus propias vistas.
 */
export default function MiTallerPersonalizar({ disponibles, onIr }) {
  const queryClient = useQueryClient();
  const logoRef = useRef(null);
  const textoRef = useRef(null);
  const { topes } = useTopesTaller();
  const [cargado, setCargado] = useState(null);
  const [borrador, setBorrador] = useState(null);
  const [guardado, setGuardado] = useState(null);
  const [ocupado, setOcupado] = useState('');
  const [error, setError] = useState('');
  const [vuelta, setVuelta] = useState(0);
  const estudio = useEstudio('identidad');
  const { seccion, setSeccion, abrir, celebrar } = estudio;

  useEffect(() => {
    let vigente = true;
    cargarTaller().then(({ inicial, ...resto }) => {
      if (!vigente) return;
      if (inicial) {
        setBorrador(inicial);
        setGuardado(inicial);
        // Parte por lo primero que falta.
        setSeccion(loQueFaltaTaller(estadoTaller({ ...resto, borrador: inicial, maxFotos: FOTOS_SIN_PLAN })) || 'identidad');
      }
      setCargado(resto);
    }).catch((err) => { if (vigente) setError(err?.message || 'No pudimos cargar tu taller.'); });
    return () => { vigente = false; };
  }, [setSeccion]);

  if (!cargado) {
    return (
      <div className="te-estudio">
        {error ? <p className="pt-mensaje error" role="alert">{error}</p> : <p className="te-cargando"><Loader2 size={20} className="spin" /> Preparando tu taller…</p>}
      </div>
    );
  }
  if (cargado.sinAcreditar) {
    return (
      <div className="te-estudio td ec">
        <EstudioRepuestin avance={0} medida="Taller listo" textos={TEXTOS_AVANCE} onAccion={() => onIr('mi_taller')}
          consejo={{ texto: 'Primero acreditemos tu taller. Cuando RepuesTop lo apruebe, lo dejamos como nuevo aquí.', boton: 'Ver mi acreditación' }} />
      </div>
    );
  }

  const { datos, taller, opciones } = cargado;
  const maxFotos = topes?.fotos ?? FOTOS_SIN_PLAN;
  const cambiados = cambiosTaller(borrador, guardado);
  const porGuardar = SECCIONES_TALLER.filter(({ campos }) => campos.some((campo) => cambiados.includes(campo))).map(({ id }) => id);
  const onCampo = (campo, valor) => { setBorrador((actual) => ({ ...actual, [campo]: valor })); setError(''); };

  const ponerDatos = (nuevos) => setCargado((actual) => ({ ...actual, datos: nuevos }));
  const refrescarPublico = () => queryClient.invalidateQueries({ queryKey: ['taller'] });
  const publicado = (nuevo) => {
    setCargado((actual) => ({ ...actual, taller: nuevo }));
    refrescarPublico();
  };

  const guardar = async () => {
    const porCorregir = errorTaller(borrador, cambiados);
    if (porCorregir) {
      abrir(porCorregir.seccion);
      setError(porCorregir.texto);
      return;
    }
    const cambia = (...campos) => campos.some((campo) => cambiados.includes(campo));
    // Cada parte se suelta al quedar guardada: si otra falla, no se repite.
    const soltar = (...campos) => setGuardado((actual) => ({ ...actual, ...Object.fromEntries(campos.map((campo) => [campo, borrador[campo]])) }));
    setOcupado('guardar');
    setError('');
    try {
      if (cambiaInfo(cambiados)) {
        await saveTallerInfo({
          descripcion: borrador.descripcion.trim(), aniosExperiencia: parseInt(borrador.anios, 10), garantia: borrador.garantia, equipamiento: borrador.equipamiento,
        });
        soltar('descripcion', 'anios', 'garantia', 'equipamiento');
      }
      if (cambia('aviso', 'atributos')) {
        ponerDatos(await saveTallerPersonalizacion({ aviso: borrador.aviso.trim(), atributos: borrador.atributos }));
        soltar('aviso', 'atributos');
      }
      if (cambia('destacados')) {
        ponerDatos(await destacarServiciosTallerApi(borrador.destacados.map(Number)));
        soltar('destacados');
      }
      if (cambia('horario')) {
        await updateAutomotiveServiceHoursApi(toWorkshopHoursPayload(borrador.horario));
        soltar('horario');
      }
      refrescarPublico();
      celebrar('¡Guardado! Ya se ve en tu perfil.');
    } catch (err) {
      setError(err?.message || 'No pudimos guardar los cambios.');
    }
    setOcupado('');
  };

  /** Lo que se publica al instante: logo y portada. */
  const publicar = async (que, accion, mensaje) => {
    setOcupado(que);
    setError('');
    try {
      publicado(await accion());
      celebrar(mensaje);
    } catch (err) {
      setError(err?.message || 'No pudimos guardar la imagen.');
    }
    setOcupado('');
  };

  const subirLogo = (evento) => {
    const archivo = evento.target.files?.[0];
    evento.target.value = '';
    if (!archivo) return;
    publicar('logo', async () => {
      const [url] = await uploadTallerPhotos([archivo]);
      await updateAutomotiveServiceLogoApi(toMediaPath(url));
      return fetchMiTaller();
    }, '¡Qué buen logo! Con él te reconocen al tiro.');
  };

  const empezar = (frase) => {
    const texto = borrador.descripcion;
    const separador = !texto || /\s$/.test(texto) ? '' : /[.!?]$/.test(texto) ? ' ' : '. ';
    onCampo('descripcion', (texto + separador + frase).slice(0, MAX_DESCRIPCION));
    textoRef.current?.focus();
  };

  const estados = estadoTaller({ datos, taller, borrador, maxFotos });
  const bloqueada = estados[seccion] === 'bloqueada';
  const verPlan = disponibles.has('diagnostico');
  const otras = [
    disponibles.has('mi_taller') && { texto: 'Citas en línea y WhatsApp', Icono: CalendarClock, onClick: () => onIr('mi_taller') },
    verPlan && { texto: 'Mi plan', Icono: CreditCard, onClick: () => onIr('diagnostico') },
    disponibles.has('datos') && { texto: 'Mis datos y perfil', Icono: UserRound, onClick: () => onIr('datos') },
  ].filter(Boolean);
  const aviso = borrador.aviso.trim() || 'Tu aviso pasará por aquí';

  return (
    <EstudioMarco estudio={estudio} grupos={GRUPOS_TALLER} secciones={SECCIONES_TALLER} estados={estados} textos={textosTaller({ datos, taller, borrador, estados })}
      porGuardar={porGuardar} avance={avanceTaller(estados)} medida="Taller listo" textosAvance={TEXTOS_AVANCE}
      consejo={consejoTaller({ estados, pendientes: porGuardar.length })} ocupado={Boolean(ocupado)} guardando={ocupado === 'guardar'} error={error} vuelta={vuelta} otras={otras}
      vista={{
        titulo: 'Así se ve tu taller',
        // Sin un servicio publicado, su página todavía no existe para los clientes.
        enlace: taller.services.length > 0 ? { to: tallerPath({ id: taller.id, name: taller.name }), texto: 'Ver mi taller' } : null,
        contenido: <VistaTaller taller={taller} datos={datos} borrador={borrador} abierta={seccion} onAbrir={abrir} />,
      }}
      onGuardar={guardar} descarte="Tu taller queda como estaba y se pierde lo que editaste."
      onDescartar={() => { setBorrador(guardado); setVuelta((n) => n + 1); setError(''); }}>

      {bloqueada && (
        <div className="te-bloqueo">
          <Lock size={26} aria-hidden="true" />
          <p>Disponible {seccion === 'promocion' ? 'en el plan Avanzado' : 'desde el plan Medio'}. {verPlan && <Link to={profilePath('diagnostico')}>Cambiar de plan</Link>}</p>
        </div>
      )}

      {seccion === 'identidad' && (
        <>
          <div className="td-identidad-editor">
            <button type="button" className="td-cambiar-logo" onClick={() => logoRef.current?.click()} disabled={Boolean(ocupado)}>
              <span className="td-logo">
                {taller.logo ? <img src={taller.logo} alt="Logo actual de tu taller" /> : <Store size={34} aria-hidden="true" />}
                <i>{ocupado === 'logo' ? <Loader2 size={20} className="spin" /> : <Camera size={20} aria-hidden="true" />}</i>
              </span>
              {taller.logo ? 'Cambiar logo' : 'Subir logo'}
            </button>
            <input ref={logoRef} type="file" accept="image/*" hidden onChange={subirLogo} />
            <div className="pt-campo">
              Nombre del taller
              <p className="td-fijo"><Lock size={15} aria-hidden="true" /> {taller.name}</p>
            </div>
          </div>
          <p className="te-nota">El nombre es el de tu acreditación. Para corregirlo, <Link to={helpContactPath()}>escríbenos al Centro de ayuda</Link>.</p>
        </>
      )}

      {seccion === 'direccion' && (
        <>
          <p className="td-fijo"><Lock size={15} aria-hidden="true" /> {[taller.address, taller.commune, taller.region].filter(Boolean).join(', ') || 'Sin registrar'}</p>
          <p className="te-nota">Es la dirección que registraste al acreditar tu taller. Para corregirla, <Link to={helpContactPath()}>escríbenos al Centro de ayuda</Link>.</p>
        </>
      )}

      {seccion === 'horario' && (
        <>
          <WorkshopHoursSection value={borrador.horario} onChange={(valor) => onCampo('horario', valor)} disabled={ocupado === 'guardar'} idPrefix="estudio-horario" />
          {needsRegularHours(borrador.horario) && !borrador.horario.horario && (
            <>
              <p className="te-nota">Elige el más parecido al tuyo. Después ajustas los días y las horas.</p>
              <div className="te-tarjetones">
                {HORARIOS.map(({ titulo, endDay }) => (
                  <button key={titulo} type="button" onClick={() => onCampo('horario', { ...borrador.horario, horario: { ...createDefaultAgendaConfig(), endDay } })}>
                    <strong>{titulo}</strong><small>09:00 a 18:00</small>
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {seccion === 'servicios' && (
        <>
          {taller.services.length > 0 && (
            <ul className="ec-servicios">
              {taller.services.map(({ id, name, priceFrom }) => (
                <li key={id}><i><Wrench size={17} aria-hidden="true" /></i><strong>{name}</strong><span>{priceFrom != null ? `Desde ${formatCLP(priceFrom)}` : 'A cotizar'}</span></li>
              ))}
            </ul>
          )}
          <div className="te-tarjetones">
            <Link to={`${profilePath('servicios_taller')}?nuevo=1`}><i><Plus size={22} aria-hidden="true" /></i><strong>Agregar un servicio</strong><small>Con su precio desde y sus marcas</small></Link>
            {taller.services.length > 0 && <Link to={profilePath('servicios_taller')}><i><PenLine size={22} aria-hidden="true" /></i><strong>Editar mis servicios</strong><small>Cambia precios o quita alguno</small></Link>}
          </div>
        </>
      )}

      {seccion === 'portada' && (
        <EditorPortadaTaller portada={taller.cover} ocupado={Boolean(ocupado)}
          onElegir={(id) => publicar('portada', () => selectTallerCoverTemplate(id), '¡Qué buena portada! Así da gusto entrar a tu taller.')} />
      )}

      {seccion === 'destacados' && !bloqueada && (taller.services.length > 0 ? (
        <Opciones titulo="Elige tus servicios" opciones={taller.services.map(({ id, name }) => ({ valor: String(id), etiqueta: name }))} elegidas={borrador.destacados}
          maximo={datos.maximoDestacados} Icono={Wrench} onCambio={(valor) => onCampo('destacados', valor)} />
      ) : <p className="te-nota">Primero agrega tus servicios; después eliges cuáles van adelante.</p>)}

      {seccion === 'aviso' && !bloqueada && (
        <>
          <div className={`te-cinta ${borrador.aviso.trim() ? '' : 'is-vacia'}`} aria-hidden="true"><p><span>{aviso}</span><span>{aviso}</span></p></div>
          <label className="pt-campo">
            Escribe tu aviso
            <textarea rows={3} maxLength={datos.maximoAviso} value={borrador.aviso} onChange={(e) => onCampo('aviso', e.target.value)} placeholder={AVISOS[0]} />
            <span className="pt-contador">{borrador.aviso.length}/{datos.maximoAviso}</span>
          </label>
          <div className="te-chips" role="group" aria-label="Avisos de ejemplo">
            <span>O parte de un ejemplo</span>
            {AVISOS.map((texto) => <button key={texto} type="button" className="te-chip" onClick={() => onCampo('aviso', texto.slice(0, datos.maximoAviso))}>{texto}</button>)}
          </div>
        </>
      )}

      {seccion === 'promocion' && !bloqueada && (
        <MiTiendaBanner titulo="Banner de promociones" url={datos.banner} hasta={datos.bannerHasta} subirApi={subirBannerTallerApi} quitarApi={quitarBannerTallerApi}
          onCambio={(respuesta) => { ponerDatos(respuesta); refrescarPublico(); }} />
      )}

      {seccion === 'historia' && (
        <>
          <div className="te-chips" role="group" aria-label="Ideas para empezar">
            <span><PenLine size={15} aria-hidden="true" /> Empieza con</span>
            {COMIENZOS.map((frase) => <button key={frase} type="button" className="te-chip" onClick={() => empezar(frase)}>{frase.trim()}…</button>)}
          </div>
          <label className="pt-campo">
            Tu historia
            <textarea ref={textoRef} rows={5} maxLength={MAX_DESCRIPCION} value={borrador.descripcion} onChange={(e) => onCampo('descripcion', e.target.value)}
              placeholder="Ej: Taller familiar con 15 años en Maipú. Especialistas en frenos y suspensión; entregamos presupuesto antes de cada trabajo." />
            <span className="pt-contador">{borrador.descripcion.length}/{MAX_DESCRIPCION}</span>
          </label>
          <label className="pt-campo ec-corto">
            Años de experiencia
            <input type="text" inputMode="numeric" maxLength={2} placeholder="Ej: 10" value={borrador.anios} onChange={(e) => onCampo('anios', e.target.value.replace(/\D/g, ''))} />
          </label>
        </>
      )}

      {seccion === 'confianza' && (
        <>
          <Opciones titulo="Lo que te distingue" opciones={datos.atributosDisponibles} elegidas={borrador.atributos} maximo={datos.maximoAtributos} Icono={BadgeCheck} onCambio={(valor) => onCampo('atributos', valor)} />
          {opciones.garantia.length > 0 && (
            <Opciones titulo="Garantía de tus trabajos" opciones={enOpciones(opciones.garantia)} elegidas={borrador.garantia ? [borrador.garantia] : []} maximo={1} Icono={ShieldCheck}
              onCambio={(valor) => onCampo('garantia', valor[0] || '')} />
          )}
          {opciones.equipamiento.length > 0 && (
            <Opciones titulo="Equipamiento" ayuda="Opcional: con qué cuentas para trabajar." opciones={enOpciones(opciones.equipamiento)} elegidas={borrador.equipamiento} maximo={MAX_EQUIPAMIENTO} Icono={Wrench}
              onCambio={(valor) => onCampo('equipamiento', valor)} />
          )}
        </>
      )}

      {seccion === 'fotos' && !bloqueada && <EditorFotosTaller fotos={taller.photos} maximo={maxFotos} onTaller={publicado} />}
      {seccion === 'compartir' && <MiTiendaCompartir taller={taller} />}
    </EstudioMarco>
  );
}
