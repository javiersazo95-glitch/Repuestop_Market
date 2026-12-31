import React, { useRef, useState } from 'react';
import {
  CheckCircle2, ChevronDown, ChevronUp, Clock, FileSpreadsheet, Headset, History, Loader2, PackagePlus, Paperclip,
  ShieldCheck, Tag, UserRound, X, XCircle,
} from 'lucide-react';
import {
  autorizarAccesoAsistidoApi,
  rechazarAccesoAsistidoApi,
  revocarAccesoAsistidoApi,
  solicitarAyudaCargaApi,
} from '../../services/api';
import { DURACIONES, NIVELES, TEXTO_ESTADO, etiquetaDuracion, fechaHora, nivelesHasta, tituloNivel } from './accesoAsistido';
import { useAccesoAsistido, useRestante } from './useAccesoAsistido';
import CambiosAcceso, { CifrasAcceso } from './CambiosAcceso';
import { plural } from '../../utils/consejosPerfil';
import { usePermisosTienda } from '../../hooks/usePermisosTienda';
import OfertaPermiso from '../planes/OfertaPermiso';
import { Aviso, Cargando, ErrorVista, Estado, Ficha, HojaVista, Vacio, VistaPerfil } from '../vista';
import '../../styles/vista-dinero.css';

/** Adjunto de la solicitud: los tipos que acepta el backend (que ademas revisa el contenido real). */
const ADJUNTO_ACCEPT = '.xlsx,.pdf,image/jpeg,image/png,image/webp'; // SEC-BACKEND-218: sin .xls
const ADJUNTO_MAX_BYTES = 10 * 1024 * 1024;

/** Tope de la justificacion y del comentario de rechazo: mismas columnas que la base (500 y 300). */
export const JUSTIFICACION_MIN = 10;
export const JUSTIFICACION_MAX = 500;
export const COMENTARIO_MAX = 300;

/** Icono de cada nivel (el mismo en el formulario y la autorización). */
const ICONO_NIVEL = { BASICO: PackagePlus, MEDIO: Tag, COMPLETO: FileSpreadsheet };

/** Color del estado de un acceso en el historial. */
const COLOR_ESTADO = {
  PENDIENTE_VENDEDOR: 'ambar', PENDIENTE_SOPORTE: 'azul', ACTIVO: 'verde',
  FINALIZADO: 'verde', EXPIRADO: 'gris', REVOCADO: 'rojo', RECHAZADO: 'rojo', CANCELADO: 'gris',
};

const CONSEJOS = {
  PENDIENTE_VENDEDOR: { texto: 'Soporte quiere entrar a tu panel para publicar tus repuestos. Nadie entra si tú no lo autorizas.', tono: 'ambar' },
  PENDIENTE_SOPORTE: { texto: 'Ya pediste ayuda. Te avisamos cuando soporte la acepte.' },
  ACTIVO: { texto: 'Soporte está publicando tus repuestos. Aquí ves cada cambio y puedes cortar el acceso cuando quieras.' },
};
/** El contador: gris con tiempo de sobra, ámbar y rojo cuando queda poco. */
const TONO_RELOJ = { normal: 'gris', ambar: 'ambar', rojo: 'rojo' };

const CONSEJO_PEDIR = { texto: '¿Sin tiempo para publicar? Cuéntanos qué necesitas y lo hacemos por ti, solo con tu permiso.' };

/**
 * Pestaña «Ayuda para publicar» del perfil del vendedor: ver, pedir, autorizar o cortar el acceso de soporte y su historial.
 * El plan solo decide si puede pedir ayuda; el resto va con cualquiera.
 */
export default function AccesoAsistidoPanel({ sellerId }) {
  const { actual, historial, offsetMs, isLoading, isError, refetch, refrescar } = useAccesoAsistido(sellerId);
  const puedePedir = usePermisosTienda().permitido('carga.asistida');
  const [mensaje, setMensaje] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const ejecutar = async (tarea, exito) => {
    setOcupado(true);
    setMensaje(null);
    try {
      await tarea();
      await refrescar();
      setMensaje({ tono: 'ok', texto: exito });
      return true;
    } catch (err) {
      setMensaje({ tono: 'error', texto: err?.message || 'No se pudo completar la acción.' });
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const cerrados = historial.filter((a) => a.id !== actual?.id);

  return (
    <VistaPerfil vista="ayuda_carga" perfil="seller" icono={Headset} consejo={!isLoading && !isError && (CONSEJOS[actual?.estado] || (puedePedir && CONSEJO_PEDIR))}>
      {mensaje && <div role="status"><Aviso tono={mensaje.tono === 'ok' ? 'verde' : 'rojo'} icono={mensaje.tono === 'ok' ? CheckCircle2 : XCircle}>{mensaje.texto}</Aviso></div>}

      {isLoading ? <Cargando /> : isError ? <ErrorVista onReintentar={refetch}>No pudimos cargar tu ayuda para publicar. Intenta de nuevo.</ErrorVista> : (
        <>
          {actual ? (
            <AccesoVigente
              acceso={actual}
              offsetMs={offsetMs}
              ocupado={ocupado}
              onAutorizar={(body) => ejecutar(() => autorizarAccesoAsistidoApi(sellerId, actual.id, body), 'Autorizaste el acceso. Soporte ya puede cargar tus repuestos.')}
              onRechazar={(comentario) => ejecutar(() => rechazarAccesoAsistidoApi(sellerId, actual.id, comentario), 'Rechazaste la solicitud.')}
              onRevocar={() => ejecutar(() => revocarAccesoAsistidoApi(sellerId, actual.id), actual.estado === 'ACTIVO' ? 'Cortaste el acceso de soporte.' : 'Retiraste tu solicitud.')}
            />
          ) : !puedePedir ? (
            <OfertaPermiso clave="carga.asistida" />
          ) : (
            <FormularioSolicitud
              ocupado={ocupado}
              onEnviar={(body, adjunto) => ejecutar(() => solicitarAyudaCargaApi(sellerId, body, adjunto), 'Enviamos tu solicitud a soporte. Te avisamos cuando la acepten.')}
            />
          )}

          <Garantias />
          <Historial accesos={cerrados} />
        </>
      )}
    </VistaPerfil>
  );
}

/** Una sola opción entre varias, con botones grandes. */
function Chips({ opciones, valor, onCambio, deshabilitado, titulo }) {
  return (
    <fieldset className="vp-filtro">
      <legend>{titulo}</legend>
      {opciones.map((o) => (
        <button key={o.valor} type="button" className="vp-chip" aria-pressed={valor === o.valor} disabled={deshabilitado} onClick={() => onCambio(o.valor)}>{o.etiqueta}</button>
      ))}
    </fieldset>
  );
}

const OPCIONES_DURACION = DURACIONES.map((d) => ({ valor: d.horas, etiqueta: d.etiqueta }));

function AccesoVigente({ acceso, offsetMs, ocupado, onAutorizar, onRechazar, onRevocar }) {
  const activo = acceso.estado === 'ACTIVO';
  const pideSoporte = acceso.estado === 'PENDIENTE_VENDEDOR';
  const restante = useRestante(activo ? acceso.expiraEn : acceso.solicitudExpiraEn, offsetMs);
  const [horas, setHoras] = useState(8);
  const [nivel, setNivel] = useState(acceso.nivelSolicitado);
  const [rechazando, setRechazando] = useState(false);
  const [comentario, setComentario] = useState('');
  const nivelMostrado = acceso.nivel || acceso.nivelSolicitado;
  const IconoNivel = ICONO_NIVEL[nivelMostrado] || PackagePlus;

  return (
    <section className="vp-caja vd-acceso" aria-label="Estado del acceso">
      <header>
        <div>
          <Estado tono={pideSoporte ? 'ambar' : activo ? 'verde' : 'azul'}>{pideSoporte ? 'Necesita tu respuesta' : activo ? 'En curso' : 'En espera'}</Estado>
          <h3>{TEXTO_ESTADO[acceso.estado]}</h3>
          <p className="vp-etiquetas">
            <span><IconoNivel size={15} aria-hidden="true" /> {tituloNivel(nivelMostrado)}</span>
            {acceso.duracionHoras ? <span><Clock size={15} aria-hidden="true" /> {etiquetaDuracion(acceso.duracionHoras)}</span> : null}
            {acceso.operadorNombre ? <span><UserRound size={15} aria-hidden="true" /> {acceso.operadorNombre}</span> : null}
          </p>
        </div>
        <div className={`vd-reloj is-${TONO_RELOJ[restante.tono]}`} role="timer" aria-live="off">
          <small>{activo ? 'El acceso vence en' : pideSoporte ? 'Responde antes de' : 'Tu solicitud vence en'}</small>
          <strong>{restante.texto}</strong>
        </div>
      </header>
      {acceso.justificacion && (
        <p className="vd-motivo"><strong>{acceso.origen === 'SOPORTE' ? 'Motivo de soporte:' : 'Tu justificación:'}</strong> {acceso.justificacion}</p>
      )}

      {pideSoporte && (
        <>
          <h4>¿Aceptas la solicitud del equipo de soporte?</h4>
          <Chips titulo="¿Por cuánto tiempo?" valor={horas} onCambio={setHoras} deshabilitado={ocupado} opciones={OPCIONES_DURACION} />
          {nivelesHasta(acceso.nivelSolicitado).length > 1 && (
            <Chips titulo="¿Qué les permites? (puedes dar menos de lo pedido)" valor={nivel} onCambio={setNivel} deshabilitado={ocupado}
              opciones={nivelesHasta(acceso.nivelSolicitado).map((n) => ({ valor: n.valor, etiqueta: n.titulo }))} />
          )}
          <div className="vp-ficha-acciones">
            <button type="button" className="vp-boton is-verde" disabled={ocupado} onClick={() => onAutorizar({ duracionHoras: horas, nivel })}>
              <CheckCircle2 size={18} aria-hidden="true" /> Autorizar por {etiquetaDuracion(horas)}
            </button>
            <button type="button" className="vp-boton is-peligro" disabled={ocupado} onClick={() => setRechazando(true)}>Rechazar</button>
          </div>
          {rechazando && (
            <HojaVista
              titulo="Rechazar la solicitud"
              fijo={ocupado}
              onCerrar={() => setRechazando(false)}
              pie={(
                <>
                  <button type="button" className="vp-boton is-suave" disabled={ocupado} onClick={() => setRechazando(false)}>Volver</button>
                  <button type="button" className="vp-boton is-peligro" disabled={ocupado} onClick={async () => { if (!await onRechazar(comentario.trim())) setRechazando(false); }}>Confirmar rechazo</button>
                </>
              )}
            >
              <label className="vp-campo">
                <span>Comentario para soporte (opcional)</span>
                <input type="text" value={comentario} maxLength={COMENTARIO_MAX} onChange={(e) => setComentario(e.target.value)} disabled={ocupado} placeholder="Ej: lo cargo yo esta semana" />
              </label>
            </HojaVista>
          )}
        </>
      )}

      {activo && (
        <>
          <h4>Lo que soporte está haciendo en tu panel</h4>
          <CifrasAcceso acceso={acceso} />
          <CambiosAcceso acceso={acceso} />
        </>
      )}

      {(activo || acceso.estado === 'PENDIENTE_SOPORTE') && (
        <div className="vp-ficha-acciones">
          <button type="button" className={`vp-boton ${activo ? 'is-peligro' : 'is-suave'}`} disabled={ocupado} onClick={onRevocar}>
            {activo ? 'Cortar el acceso ahora' : 'Retirar mi solicitud'}
          </button>
        </div>
      )}
    </section>
  );
}

function FormularioSolicitud({ ocupado, onEnviar }) {
  const [nivel, setNivel] = useState('BASICO');
  const [horas, setHoras] = useState(24);
  const [justificacion, setJustificacion] = useState('');
  const [adjunto, setAdjunto] = useState(null);
  const [errorAdjunto, setErrorAdjunto] = useState('');
  const archivoRef = useRef(null);
  const largo = justificacion.trim().length;
  const valido = largo >= JUSTIFICACION_MIN;

  const elegirAdjunto = (e) => {
    const archivo = e.target.files?.[0] ?? null;
    setErrorAdjunto('');
    if (archivo && archivo.size > ADJUNTO_MAX_BYTES) {
      setErrorAdjunto('El adjunto no puede pesar más de 10 MB.');
      e.target.value = '';
      setAdjunto(null);
      return;
    }
    setAdjunto(archivo);
  };

  const quitarAdjunto = () => {
    setAdjunto(null);
    if (archivoRef.current) archivoRef.current.value = '';
  };

  const enviar = async (e) => {
    e.preventDefault();
    if (!valido || ocupado) return;
    const ok = await onEnviar({ nivel, duracionHoras: horas, justificacion: justificacion.trim() }, adjunto);
    if (ok) {
      setJustificacion('');
      quitarAdjunto();
    }
  };

  return (
    <form className="vp-caja vd-pedir-ayuda" onSubmit={enviar}>
      <h3>Pide ayuda para publicar</h3>

      <fieldset className="vd-niveles">
        <legend>1. ¿Qué necesitas que haga soporte?</legend>
        {NIVELES.map((n) => {
          const Icono = ICONO_NIVEL[n.valor];
          return (
            <label key={n.valor}>
              <input type="radio" name="nivel" checked={nivel === n.valor} onChange={() => setNivel(n.valor)} disabled={ocupado} />
              <Icono size={24} aria-hidden="true" />
              <strong>{n.titulo}</strong>
              <small>{n.detalle}</small>
            </label>
          );
        })}
      </fieldset>

      <Chips titulo="2. ¿Por cuánto tiempo?" valor={horas} onCambio={setHoras} deshabilitado={ocupado} opciones={OPCIONES_DURACION} />

      <label className="vp-campo">
        <span>3. Cuéntanos por qué necesitas ayuda</span>
        <textarea
          value={justificacion}
          maxLength={JUSTIFICACION_MAX}
          rows={4}
          placeholder="Ej: Tengo 400 repuestos nuevos en un Excel y no alcanzo a subirlos esta semana."
          onChange={(e) => setJustificacion(e.target.value)}
          disabled={ocupado}
        />
        <small className={largo > 0 && !valido ? 'is-mal' : ''}>
          {largo}/{JUSTIFICACION_MAX}{largo > 0 && !valido ? ` · faltan ${JUSTIFICACION_MIN - largo} letras` : ` · mínimo ${JUSTIFICACION_MIN}`}
        </small>
      </label>

      <div className="vp-campo">
        <span>4. Tu lista de repuestos (opcional)</span>
        {adjunto ? (
          <div className="vd-adjunto">
            <Paperclip size={18} aria-hidden="true" />
            <span>{adjunto.name}</span>
            <button type="button" onClick={quitarAdjunto} aria-label="Quitar adjunto" disabled={ocupado}><X size={18} /></button>
          </div>
        ) : (
          <label className="vd-soltar">
            <input ref={archivoRef} type="file" accept={ADJUNTO_ACCEPT} onChange={elegirAdjunto} disabled={ocupado} />
            <Paperclip size={22} aria-hidden="true" />
            <span><strong>Adjunta tu Excel, PDF o una foto</strong><small>Hasta 10 MB. Así soporte sabe qué cargar.</small></span>
          </label>
        )}
        {errorAdjunto && <small className="is-mal" role="alert">{errorAdjunto}</small>}
      </div>

      <button type="submit" className="vp-boton" disabled={!valido || ocupado}>
        {ocupado ? <Loader2 className="spin-icon" size={18} aria-hidden="true" /> : <Headset size={18} aria-hidden="true" />} Enviar solicitud
      </button>
    </form>
  );
}

function Garantias() {
  return (
    <section className="vd-garantias" aria-label="Qué puede y qué no puede hacer soporte">
      <div className="vp-caja is-verde">
        <h3><CheckCircle2 size={20} aria-hidden="true" /> Soporte puede</h3>
        <ul>
          <li>Ver tu inventario, solo para consultar</li>
          <li>Crear repuestos nuevos (uno a uno o con Excel, según lo que autorices)</li>
          <li>Ajustar el precio de lo que cargó, si lo autorizas (no toca el stock ni lo que ya tenías)</li>
        </ul>
      </div>
      <div className="vp-caja is-rojo">
        <h3><XCircle size={20} aria-hidden="true" /> Soporte nunca puede</h3>
        <ul>
          <li>Editar, eliminar ni pausar tus repuestos</li>
          <li>Ver tus pedidos, monedero, retiros o datos bancarios</li>
          <li>Cambiar tu contraseña, contrato o datos de cuenta</li>
        </ul>
      </div>
      <Aviso tono="azul" icono={ShieldCheck}>Entran como invitados, sin tu contraseña. Cada cambio queda registrado aquí y puedes cortar el acceso cuando quieras.</Aviso>
    </section>
  );
}

function Historial({ accesos }) {
  const [abierto, setAbierto] = useState(null);
  return (
    <section className="vd-ventas" aria-label="Historial de accesos">
      <div className="vp-subtitulo"><h3>Historial de accesos</h3></div>
      {accesos.length === 0 ? <Vacio icono={History} titulo="Soporte aún no ha entrado a tu panel." /> : (
        <div className="vp-lista">
          {accesos.map((a) => {
            const creados = a.cambios ? a.cambios.totalCreados : a.resumen.productosCreados;
            const precios = a.cambios ? a.cambios.precios.length : a.resumen.preciosActualizados;
            const abiertoAqui = abierto === a.id;
            return (
              <Ficha
                key={a.id}
                arriba={fechaHora(a.creadoEn)}
                titulo={tituloNivel(a.nivel || a.nivelSolicitado)}
                datos={[[a.duracionHoras && etiquetaDuracion(a.duracionHoras), a.operadorNombre].filter(Boolean).join(' · '), `${plural(creados, 'repuesto', 'repuestos')} · ${plural(precios, 'precio', 'precios')}`]}
                estado={<Estado tono={COLOR_ESTADO[a.estado] || 'gris'}>{TEXTO_ESTADO[a.estado]}</Estado>}
                acciones={(
                  <button type="button" className="vp-enlace" onClick={() => setAbierto(abiertoAqui ? null : a.id)} aria-expanded={abiertoAqui}>
                    {abiertoAqui ? <ChevronUp size={17} aria-hidden="true" /> : <ChevronDown size={17} aria-hidden="true" />} {abiertoAqui ? 'Ocultar' : 'Ver cambios'}
                  </button>
                )}
              >
                {abiertoAqui && (
                  <>
                    {a.comentarioRechazo && <p className="vd-motivo"><strong>Tu comentario:</strong> {a.comentarioRechazo}</p>}
                    <CambiosAcceso acceso={a} />
                  </>
                )}
              </Ficha>
            );
          })}
        </div>
      )}
    </section>
  );
}
