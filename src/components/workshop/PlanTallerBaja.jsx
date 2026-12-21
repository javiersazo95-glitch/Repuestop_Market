import React, { useState } from 'react';
import { CalendarClock, EyeOff, Loader2, Wallet } from 'lucide-react';
import { bajaPlanTallerApi } from '../../services/workshopApi';
import { useLista } from '../../remoteConfig/hooks';
import { Aviso, HojaVista } from '../vista';

const MINIMO_MOTIVO = 10;
const OTRO = 'otro';

/** Respaldo si el mantenedor aún no entrega la lista `MOTIVO_BAJA_PLAN_TALLER`. */
const MOTIVOS = [
  'No he recibido citas.',
  'La mensualidad no me conviene.',
  'Me cuesta usar la plataforma.',
  'Voy a cerrar o pausar mi negocio.',
].map((etiqueta, orden) => ({ valor: String(orden), etiqueta }));

/** Baja del plan del taller: motivo y confirmación. */
export default function PlanTallerBaja({ onBaja }) {
  const [paso, setPaso] = useState('inicio');
  const [elegido, setElegido] = useState('');
  const [escrito, setEscrito] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  // Lista propia del taller: la de la tienda habla de ventas.
  const motivos = useLista('MOTIVO_BAJA_PLAN_TALLER', MOTIVOS);
  const motivo = elegido === OTRO ? escrito.trim() : motivos.find((m) => m.valor === elegido)?.etiqueta || '';
  const motivoListo = elegido === OTRO ? motivo.length >= MINIMO_MOTIVO : Boolean(motivo);

  const cerrar = () => {
    if (ocupado) return;
    setPaso('inicio');
    setElegido('');
    setEscrito('');
    setError('');
  };

  const confirmar = async () => {
    setOcupado(true);
    setError('');
    try {
      await bajaPlanTallerApi(motivo);
      setPaso('inicio');
      await onBaja();
    } catch (err) {
      setError(err?.message || 'No pudimos completar la baja. Intenta nuevamente.');
    }
    setOcupado(false);
  };

  return (
    <>
      <button type="button" className="vp-enlace is-peligro" onClick={() => setPaso('motivo')}>Dar de baja mi plan</button>
      {paso !== 'inicio' && (
        <HojaVista
          titulo={paso === 'motivo' ? '¿Por qué quieres darte de baja?' : 'Confirma tu baja'}
          bajada={paso === 'motivo' ? 'Tu respuesta nos ayuda a mejorar.' : 'Esto es lo que va a pasar.'}
          fijo={ocupado}
          onCerrar={cerrar}
          pie={(
            <>
              <button type="button" className="vp-boton is-suave" onClick={cerrar} disabled={ocupado}>Volver sin cambios</button>
              {paso === 'motivo'
                ? <button type="button" className="vp-boton" onClick={() => setPaso('confirmar')} disabled={!motivoListo}>Continuar</button>
                : <button type="button" className="vp-boton is-peligro" onClick={confirmar} disabled={ocupado}>{ocupado && <Loader2 size={17} className="spin-icon" aria-hidden="true" />} Dar de baja mi plan</button>}
            </>
          )}
        >
          {paso === 'motivo' ? (
            <>
              <fieldset className="vg-opciones">
                <legend className="vp-solo-lector">Motivo de la baja</legend>
                {[...motivos, { valor: OTRO, etiqueta: 'Otro (escribirlo)' }].map((m) => (
                  <label key={m.valor} className={elegido === m.valor ? 'is-elegida' : ''}>
                    <input type="radio" name="motivo-baja" checked={elegido === m.valor} onChange={() => setElegido(m.valor)} />
                    <span><strong>{m.etiqueta}</strong></span>
                  </label>
                ))}
              </fieldset>
              {elegido === OTRO && (
                <label className="vp-campo">
                  <span>Cuéntanos qué pasó</span>
                  <textarea rows={3} maxLength={500} value={escrito} onChange={(e) => setEscrito(e.target.value)} aria-label="Escribe el motivo" />
                  <small>Mínimo {MINIMO_MOTIVO} letras.</small>
                </label>
              )}
            </>
          ) : (
            <ul className="vg-efectos">
              <li><EyeOff size={20} aria-hidden="true" /> Tu taller deja de aparecer en el buscador.</li>
              <li><Wallet size={20} aria-hidden="true" /> Se cancelan los cobros siguientes.</li>
              <li><CalendarClock size={20} aria-hidden="true" /> Lo ya cobrado no se devuelve.</li>
            </ul>
          )}
          {error && <Aviso tono="rojo">{error}</Aviso>}
        </HojaVista>
      )}
    </>
  );
}
