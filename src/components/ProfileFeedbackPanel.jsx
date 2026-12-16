import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, MessageSquareHeart, Send, Star } from 'lucide-react';
import { createSystemFeedbackApi, getMySystemFeedbackApi } from '../services/api';
import { Aviso, Cargando, ErrorVista, VistaPerfil } from './vista';
import { fechaCorta } from './conversacion/Conversacion';

const NOTAS = ['', 'Muy mala', 'Mala', 'Más o menos', 'Buena', 'Muy buena'];

function Estrellas({ cuantas }) {
  return <span className="vc-estrellas is-chica" role="img" aria-label={`${cuantas} de 5 estrellas`}>{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={18} fill="currentColor" className={n <= cuantas ? 'is-on' : ''} aria-hidden="true" />)}</span>;
}

/** «Danos tu opinión»: estrellas y comentario sobre RepuesTop, y abajo lo que ya mandó. */
export default function ProfileFeedbackPanel() {
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [marcada, setMarcada] = useState(0);
  const [history, setHistory] = useState([]);
  const [status, setStatus] = useState(null);
  const [isSending, setIsSending] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [falloHistorial, setFalloHistorial] = useState('');

  const loadHistory = async () => {
    setIsLoadingHistory(true);
    setFalloHistorial('');
    try {
      setHistory(await getMySystemFeedbackApi());
    } catch (error) {
      setFalloHistorial(error?.message || 'No pudimos cargar lo que nos has dicho.');
    } finally {
      setIsLoadingHistory(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleSendFeedback = async (event) => {
    event.preventDefault();
    if (!rating || !text.trim() || isSending) return;
    setIsSending(true);
    setStatus(null);
    try {
      await createSystemFeedbackApi({ calificacion: rating, comentario: text.trim() });
      setRating(0);
      setText('');
      setStatus({ type: 'success', message: 'Gracias, ya recibimos tu opinión.' });
      await loadHistory();
    } catch (error) {
      setStatus({ type: 'error', message: error?.message || 'No pudimos enviar tu opinión. Inténtalo otra vez.' });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <VistaPerfil vista="feedback" icono={MessageSquareHeart}>
      <form className="vp-caja" onSubmit={handleSendFeedback}>
        <fieldset className="vc-nota-estrellas">
          <legend>¿Cómo ha sido usar RepuesTop?</legend>
          <div className="vc-estrellas" onMouseLeave={() => setMarcada(0)}>
            {[1, 2, 3, 4, 5].map((value) => (
              <button key={value} type="button" className={value <= (marcada || rating) ? 'is-on' : ''} aria-pressed={value === rating} onMouseEnter={() => setMarcada(value)} onClick={() => setRating(value)} aria-label={`${value} de 5 estrellas: ${NOTAS[value]}`}><Star size={34} fill="currentColor" aria-hidden="true" /></button>
            ))}
          </div>
          <strong aria-live="polite">{NOTAS[marcada || rating] || 'Toca una estrella'}</strong>
        </fieldset>
        <label className="vp-campo">Cuéntanos por qué
          <textarea rows="5" value={text} onChange={(event) => setText(event.target.value)} placeholder="Qué te gustó, qué te costó o qué te falta" maxLength={1500} required />
          <small>{text.length}/1500</small>
        </label>
        <div className="vp-ficha-acciones"><button type="submit" className="vp-boton" disabled={!rating || !text.trim() || isSending}>{isSending ? <Loader2 size={18} className="spin-icon" aria-hidden="true" /> : <Send size={18} aria-hidden="true" />} {isSending ? 'Enviando…' : 'Enviar mi opinión'}</button></div>
        {status && <Aviso tono={status.type === 'error' ? 'rojo' : 'verde'} icono={status.type === 'error' ? AlertTriangle : CheckCircle2}>{status.message}</Aviso>}
      </form>

      {isLoadingHistory && history.length === 0 ? <Cargando filas={1} texto="Cargando lo que nos has dicho…" /> : falloHistorial ? <ErrorVista onReintentar={loadHistory}>{falloHistorial}</ErrorVista> : history.length > 0 && (
        <>
          <h3 className="vp-subtitulo">Lo que ya nos dijiste</h3>
          <div className="vp-lista">
            {history.map((item) => (
              <article className="vp-ficha" key={item.id}>
                <div className="vc-dicho"><Estrellas cuantas={item.calificacion} /><time>{fechaCorta(item.fechaCreacion)}</time></div>
                <p className="vc-siguiente">{item.comentario}</p>
              </article>
            ))}
          </div>
        </>
      )}
    </VistaPerfil>
  );
}
