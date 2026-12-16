import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Aviso, HojaVista } from '../vista';
import EstrellasNota from './EstrellasNota';

const COMMENT_MAX = 500;

/**
 * Califica al taller de una cita ya realizada: de 1 a 5 estrellas y un comentario opcional de hasta
 * 500 caracteres. Se puede una sola vez por cita y no se edita despues; la opinion queda publica en el
 * perfil del taller con el nombre abreviado de quien la deja. Contraparte de `TallerRatingSheet` de la app.
 *
 * `onSubmit(estrellas, comentario)` puede lanzar: el error se muestra aqui y la ventana sigue abierta.
 */
export default function WorkshopRatingDialog({ workshopName, onSubmit, onClose, requireComment = false }) {
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (stars < 1 || busy) return;
    if (requireComment && comment.trim().length < 3) { setError('Cuéntanos en pocas palabras cómo fue tu experiencia con el taller.'); return; }
    setBusy(true);
    setError('');
    try {
      await onSubmit(stars, comment.trim());
      onClose();
    } catch (err) {
      setError(err?.message || 'No pudimos guardar tu opinión. Inténtalo nuevamente.');
      setBusy(false);
    }
  };

  return (
    <HojaVista titulo="Califica al taller" bajada={workshopName} fijo={busy} onCerrar={onClose} pie={(
      <>
        <button type="button" className="vp-boton is-suave" onClick={onClose} disabled={busy}>Volver</button>
        <button type="button" className="vp-boton" onClick={submit} disabled={busy || stars < 1 || (requireComment && comment.trim().length < 3)}>
          {busy && <Loader2 size={17} className="spin-icon" aria-hidden="true" />} {requireComment ? 'Enviar y ver resultado' : 'Enviar opinión'}
        </button>
      </>
    )}>
      <EstrellasNota valor={stars} onElegir={setStars} etiqueta="Nota de 1 a 5 estrellas" conTexto />
      <label className="vp-campo">
        <span>{requireComment ? '¿Cómo fue tu experiencia con el taller?' : 'Comentario (opcional)'}</span>
        <textarea rows={3} value={comment} maxLength={COMMENT_MAX} onChange={(event) => setComment(event.target.value)}
          placeholder={requireComment ? 'Ej: Atención rápida, me explicaron todo con claridad' : 'Cuéntanos cómo fue tu experiencia'} />
        <small>{comment.length} de {COMMENT_MAX} letras</small>
      </label>
      <p className="vg-nota-pie">{requireComment ? 'Tu evaluación y tu comentario son públicos en el perfil del taller, con tu nombre abreviado. Al enviarla verás el resultado de tu cita.' : 'Tu opinión es pública, con tu nombre abreviado, y no se puede editar después.'}</p>
      {error && <Aviso tono="rojo">{error}</Aviso>}
    </HojaVista>
  );
}
