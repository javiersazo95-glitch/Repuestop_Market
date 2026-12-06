import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarClock, EyeOff, Loader2, Wallet, X } from 'lucide-react';
import { bajaPlanTallerApi } from '../../services/workshopApi';
import { useLista } from '../../remoteConfig/hooks';

const MINIMO_MOTIVO = 10;
const OTRO = 'otro';

/** Respaldo si el mantenedor aún no entrega la lista `MOTIVO_BAJA_PLAN`. */
const MOTIVOS = [
  'No he recibido citas.',
  'La mensualidad no me conviene.',
  'Me cuesta usar la plataforma.',
  'Voy a cerrar o pausar mi negocio.',
].map((etiqueta, orden) => ({ valor: String(orden), etiqueta }));

/** Baja del plan del taller: motivo y confirmación, en el mismo popup de la baja de tienda. */
export default function PlanTallerBaja({ onBaja }) {
  const [paso, setPaso] = useState('inicio');
  const [elegido, setElegido] = useState('');
  const [escrito, setEscrito] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const motivos = useLista('MOTIVO_BAJA_PLAN', MOTIVOS);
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
      <button type="button" className="at-boton at-boton-baja" onClick={() => setPaso('motivo')}>Dar de baja mi plan</button>
      {paso !== 'inicio' && createPortal(
        <div className="commission-modal-backdrop at-popup-fondo" onClick={cerrar}>
          <div className="commission-modal-card at-popup" role="dialog" aria-modal="true" aria-labelledby="at-popup-titulo" onClick={(e) => e.stopPropagation()}>
            <header className="at-popup-cabecera">
              <h2 id="at-popup-titulo">{paso === 'motivo' ? '¿Por qué quieres darte de baja?' : 'Confirma tu baja'}</h2>
              <p>{paso === 'motivo' ? 'Tu respuesta nos ayuda a mejorar.' : 'Esto es lo que va a pasar.'}</p>
              <button type="button" className="at-popup-cerrar" aria-label="Cerrar" onClick={cerrar} disabled={ocupado}><X size={18} aria-hidden="true" /></button>
            </header>

            <div className="at-popup-cuerpo">
              {paso === 'motivo' ? (
                <>
                  <label className="at-popup-campo">
                    <span>Motivo</span>
                    <select value={elegido} onChange={(e) => setElegido(e.target.value)} aria-label="Motivo de la baja">
                      <option value="">Elige un motivo</option>
                      {motivos.map((m) => <option key={m.valor} value={m.valor}>{m.etiqueta}</option>)}
                      <option value={OTRO}>Otro (escribirlo)</option>
                    </select>
                  </label>
                  {elegido === OTRO && (
                    <label className="at-popup-campo">
                      <span>Cuéntanos qué pasó</span>
                      <textarea rows={3} maxLength={500} value={escrito} onChange={(e) => setEscrito(e.target.value)}
                        aria-label="Escribe el motivo" placeholder={`Mínimo ${MINIMO_MOTIVO} letras`} />
                    </label>
                  )}
                </>
              ) : (
                <ul className="at-popup-efectos">
                  <li><span><EyeOff size={17} aria-hidden="true" /></span>Tu taller deja de aparecer en el buscador.</li>
                  <li><span><Wallet size={17} aria-hidden="true" /></span>Se cancelan los cobros siguientes.</li>
                  <li><span><CalendarClock size={17} aria-hidden="true" /></span>Lo ya cobrado no se devuelve.</li>
                </ul>
              )}
              {error && <p className="at-aviso at-aviso-error" role="alert">{error}</p>}
            </div>

            <footer className="at-popup-pie">
              <button type="button" className="btn-auth-secondary" onClick={cerrar} disabled={ocupado}>Volver sin cambios</button>
              {paso === 'motivo'
                ? <button type="button" className="btn-auth-primary" onClick={() => setPaso('confirmar')} disabled={!motivoListo}>Continuar</button>
                : <button type="button" className="btn-auth-danger" onClick={confirmar} disabled={ocupado}>{ocupado && <Loader2 size={16} className="spin" />}Dar de baja mi plan</button>}
            </footer>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
