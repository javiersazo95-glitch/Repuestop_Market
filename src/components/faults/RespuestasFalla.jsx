import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, CheckCircle2, Loader2, Lock, MessageCircle, Send, Wrench } from 'lucide-react';
import { commentFault, getFaultComments, priceRange, timeSince } from '../../services/faultApi';
import { faultDetailPath, workshopPath } from '../../routes/paths';
import { plural } from '../../utils/consejosPerfil';
import { workshopThreads } from '../../utils/trackingNews';
import TallerAvatar from '../TallerAvatar';
import TallerRating from '../talleres/TallerRating';
import DiagnosticoDesglose from '../tracking/DiagnosticoDesglose';
import { Aviso, Cargando, ErrorVista, Estado, Ficha, HojaVista, Vacio } from '../vista';

const MAX = 1500;
const fecha = (iso) => (iso ? new Date(iso).toLocaleString('es-CL', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
const cara = (c) => <TallerAvatar src={c.autorFotoUrl || c.taller?.logoUrl} name={c.autor || ''} tallerId={c.taller?.tallerId} />;

function useComentarios(fallaId) {
  const [comentarios, setComentarios] = useState(null);
  const [error, setError] = useState('');
  const cargar = useCallback(async () => {
    try {
      const lista = await getFaultComments(fallaId);
      setComentarios(Array.isArray(lista) ? lista : []);
      setError('');
    } catch (err) {
      setError(err?.message || 'No pudimos cargar las respuestas.');
    }
  }, [fallaId]);
  useEffect(() => { cargar(); }, [cargar]);
  return { comentarios, setComentarios, error, cargar };
}

const Mensaje = ({ quien, dato }) => <div className="vr-mensaje"><strong>{quien}</strong> <small>{fecha(dato.createdAt)}</small><p>{dato.texto}</p></div>;

function Pregunta({ fallaId, pregunta, respuestas, puedeResponder, onRespondida }) {
  const [escribiendo, setEscribiendo] = useState(!respuestas.length);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  const enviar = async (event) => {
    event.preventDefault();
    const valor = texto.trim();
    if (!valor) return;
    setEnviando(true);
    setError('');
    try {
      onRespondida(await commentFault(fallaId, { texto: valor, respondeAId: pregunta.id, tipo: 'COMENTARIO' }));
      setTexto('');
      setEscribiendo(false);
    } catch (err) {
      setError(err?.message || 'No pudimos publicar tu respuesta.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Ficha
      className="vr-oferta"
      foto={cara(pregunta)}
      arriba={fecha(pregunta.createdAt)}
      titulo={pregunta.autor || 'Taller'}
      datos={[pregunta.taller && <TallerRating key="r" rating={pregunta.taller.calificacion} count={pregunta.taller.opiniones} />, pregunta.taller?.comuna]}
      estado={<Estado tono={respuestas.length ? 'verde' : 'ambar'}>{respuestas.length ? 'Respondida' : 'Te falta responder'}</Estado>}
      acciones={(pregunta.taller || (puedeResponder && !escribiendo)) && (
        <>
          {puedeResponder && !escribiendo && <button type="button" className="vp-enlace" onClick={() => setEscribiendo(true)}><MessageCircle size={16} aria-hidden="true" /> Agregar otra respuesta</button>}
          {pregunta.taller && <Link className="vp-enlace" to={workshopPath(pregunta.taller.tallerId)}>Ver el taller</Link>}
        </>
      )}
    >
      <p className="vr-texto">{pregunta.texto}</p>
      {respuestas.map((r) => <Mensaje key={r.id} quien="Tu respuesta" dato={r} />)}
      {puedeResponder && escribiendo && (
        <form className="vr-responder" onSubmit={enviar}>
          <label className="vp-campo">
            <span>Tu respuesta</span>
            <textarea rows={3} value={texto} maxLength={MAX} onChange={(event) => setTexto(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) enviar(event); }} placeholder="Cuéntale lo que pregunta" />
          </label>
          <p className="vr-nota">La ven los talleres que miran esta falla. {texto.length}/{MAX}</p>
          {error && <Aviso tono="rojo" icono={AlertCircle}>{error}</Aviso>}
          <button type="submit" className="vp-boton" disabled={enviando || !texto.trim()}>{enviando ? <Loader2 size={17} className="spin-icon" /> : <Send size={17} aria-hidden="true" />} Responder</button>
        </form>
      )}
    </Ficha>
  );
}

/**
 * Lo que dijeron los talleres de una falla propia: sus diagnósticos, para compararlos y abrir el completo (ahí se acepta y se pide
 * hora), y sus preguntas, para responderlas.
 */
export function RespuestasFalla({ falla, auto, puedeActuar, nuevos = 0, vistaInicial = 'diagnosticos', onCambio, onCerrar }) {
  const { comentarios, setComentarios, error, cargar } = useComentarios(falla.id);
  const [vista, setVista] = useState(vistaInicial);
  const [completo, setCompleto] = useState(null);

  const { diagnosticos, preguntas } = useMemo(() => {
    const raices = (comentarios || []).filter((c) => c.respondeAId == null);
    return {
      diagnosticos: raices.filter((c) => c.tipo === 'DIAGNOSTICO').sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
      preguntas: raices.filter((c) => c.tipo !== 'DIAGNOSTICO' && !c.esCreador).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)),
    };
  }, [comentarios]);
  const respuestasDe = (id) => (comentarios || []).filter((c) => c.respondeAId === id);
  const porResponder = preguntas.filter((p) => !respuestasDe(p.id).length);
  const abierto = diagnosticos.find((d) => d.id === completo);

  // El diagnóstico completo se abre en su propia ventana, en el lugar de esta.
  return abierto ? (
    <DiagnosticoDesglose
      key={abierto.id}
      faultId={falla.id}
      diagnosis={abierto}
      replies={respuestasDe(abierto.id)}
      canAct={puedeActuar}
      onClose={() => setCompleto(null)}
      onChanged={() => { cargar(); onCambio?.(); }}
    />
  ) : (
    <HojaVista
      ancha
      titulo="Lo que dicen los talleres"
      bajada={[auto, falla.titulo].filter(Boolean).join(' · ')}
      icono={<span className="vr-hoja-icono"><Wrench size={22} aria-hidden="true" /></span>}
      onCerrar={onCerrar}
      pie={<Link className="vp-boton is-suave" to={faultDetailPath(falla)}>Ver la falla completa <ArrowRight size={17} aria-hidden="true" /></Link>}
    >
      {!comentarios ? (error ? <ErrorVista onReintentar={cargar}>{error}</ErrorVista> : <Cargando texto="Cargando respuestas" filas={2} />) : (
        <>
          <div className="vp-pestanas" role="tablist" aria-label="Respuestas de los talleres">
            <button type="button" role="tab" aria-selected={vista === 'diagnosticos'} onClick={() => setVista('diagnosticos')}>Diagnósticos ({diagnosticos.length})</button>
            <button type="button" role="tab" aria-selected={vista === 'preguntas'} onClick={() => setVista('preguntas')}>Preguntas ({preguntas.length}){porResponder.length > 0 && <b aria-label={`${porResponder.length} sin responder`}>{porResponder.length}</b>}</button>
          </div>
          {!puedeActuar && <Aviso tono="gris" icono={Lock}>{falla.motivoEdicion || 'Esta falla está cerrada.'} Puedes leer todo, pero ya no responder.</Aviso>}
          {vista === 'diagnosticos' ? (
            !diagnosticos.length ? <Vacio icono={Wrench} titulo="Aún no hay diagnósticos">Cuando un taller te diga qué puede ser, lo verás aquí para compararlo y pedirle hora.</Vacio>
              : diagnosticos.map((d, i) => {
                const conversacion = respuestasDe(d.id).length;
                return (
                  <Ficha
                    key={d.id}
                    className="vr-oferta"
                    tono={d.aceptado ? 'verde' : undefined}
                    foto={cara(d)}
                    arriba={[d.taller?.comuna, timeSince(d.createdAt)].filter(Boolean).join(' · ')}
                    titulo={d.autor}
                    datos={[d.taller && <TallerRating key="r" rating={d.taller.calificacion} count={d.taller.opiniones} />, conversacion > 0 && plural(conversacion, 'mensaje', 'mensajes')]}
                    estado={d.aceptado ? <Estado tono="verde" icono={CheckCircle2}>Lo aceptaste</Estado> : i < nuevos ? <Estado tono="azul">Nuevo</Estado> : null}
                    precio={priceRange(d.precioDesde, d.precioHasta) || 'Sin precio aún'}
                    precioNota="Precio aproximado"
                    acciones={<><button type="button" className="vp-boton" onClick={() => setCompleto(d.id)} aria-haspopup="dialog">Ver diagnóstico completo</button>{d.taller && <Link className="vp-enlace" to={workshopPath(d.taller.tallerId)}>Ver el taller</Link>}</>}
                  >
                    <p className="vr-texto">{d.texto}</p>
                  </Ficha>
                );
              })
          ) : !preguntas.length ? <Vacio icono={MessageCircle} titulo="Aún no hay preguntas">Si un taller necesita saber algo más, su pregunta aparecerá aquí.</Vacio>
            : [...porResponder, ...preguntas.filter((p) => !porResponder.includes(p))].map((p) => (
              <Pregunta key={p.id} fallaId={falla.id} pregunta={p} respuestas={respuestasDe(p.id)} puedeResponder={puedeActuar} onRespondida={(creada) => { setComentarios((v) => [...v, creada]); onCambio?.(); }} />
            ))}
        </>
      )}
    </HojaVista>
  );
}

/** Para el taller: el diagnóstico y las preguntas que dejó en una falla, con lo que contestó el cliente. */
export function MiDiagnostico({ falla, auto, usuarioId, onCerrar }) {
  const { comentarios, error, cargar } = useComentarios(falla.id);
  const hilos = workshopThreads(comentarios || [], usuarioId);
  const orden = [...hilos.filter(({ mine }) => mine.tipo === 'DIAGNOSTICO'), ...hilos.filter(({ mine }) => mine.tipo !== 'DIAGNOSTICO')];
  return (
    <HojaVista
      ancha
      titulo="Lo que respondiste"
      bajada={[auto, falla.clienteNombre].filter(Boolean).join(' · ')}
      icono={<span className="vr-hoja-icono"><Wrench size={22} aria-hidden="true" /></span>}
      onCerrar={onCerrar}
      pie={<Link className="vp-boton" to={faultDetailPath(falla)}>Ver la falla completa <ArrowRight size={17} aria-hidden="true" /></Link>}
    >
      {!comentarios ? (error ? <ErrorVista onReintentar={cargar}>{error}</ErrorVista> : <Cargando texto="Cargando lo que respondiste" filas={2} />)
        : !orden.length ? <Vacio icono={Wrench} titulo="No encontramos tu respuesta">Abre la falla completa para ver la conversación.</Vacio>
          : orden.map(({ mine, replies }) => {
            const esDiagnostico = mine.tipo === 'DIAGNOSTICO';
            return (
              <Ficha
                key={mine.id}
                icono={esDiagnostico ? Wrench : MessageCircle}
                arriba={fecha(mine.createdAt)}
                titulo={esDiagnostico ? 'Tu diagnóstico' : 'Tu pregunta'}
                datos={[replies.length ? plural(replies.length, 'respuesta del cliente', 'respuestas del cliente') : 'El cliente aún no contesta']}
                estado={esDiagnostico ? <Estado tono={mine.aceptado ? 'verde' : 'ambar'}>{mine.aceptado ? 'Lo aceptaron' : 'Sin aceptar aún'}</Estado> : null}
                precio={esDiagnostico ? priceRange(mine.precioDesde, mine.precioHasta) || 'Sin precio' : undefined}
                precioNota={esDiagnostico ? 'Precio aproximado' : undefined}
              >
                <p className="vr-texto">{mine.texto}</p>
                {replies.map((r) => <Mensaje key={r.id} quien={`${r.autor} (cliente)`} dato={r} />)}
              </Ficha>
            );
          })}
    </HojaVista>
  );
}
