import React, { useState } from 'react';
import { CalendarClock, FolderCheck, Loader2, RefreshCw } from 'lucide-react';
import { useLista } from '../../remoteConfig/hooks';
import { fechaLarga } from '../../utils/activacionTienda';
import { Aviso, HojaVista } from '../vista';
import '../../styles/vista-agenda.css';

const MINIMO_MOTIVO = 10;
const OTRO = 'otro';
const conValor = (etiquetas) => etiquetas.map((etiqueta, orden) => ({ valor: String(orden), etiqueta }));

/** Las opciones de cada perfil. Tiendas y talleres tienen su lista en el mantenedor; aquí va su respaldo. */
export const MOTIVOS = {
  tiendas: conValor(['No he tenido ventas.', 'La mensualidad no me conviene.', 'Me cuesta usar la plataforma.', 'Voy a cerrar o pausar mi negocio.', 'Voy a vender por otro medio.']),
  talleres: conValor(['No he recibido citas.', 'La mensualidad no me conviene.', 'Me cuesta usar la plataforma.', 'Voy a cerrar o pausar mi negocio.']),
  automotora: conValor(['No he vendido autos.', 'La mensualidad no me conviene.', 'Me cuesta usar la plataforma.', 'Voy a cerrar o pausar mi negocio.']),
  garage: conValor(['No lo uso.', 'El precio no me conviene.', 'Me cuesta usar la plataforma.', 'Ya no tengo auto.']),
};

/** Lo que se dice con el plan ya cancelado. `hasta`: el último día en que lo usa. */
export const textoCancelado = (hasta) => `Cancelaste tu plan. Lo sigues usando hasta el ${fechaLarga(hasta)}; después pasas al Gratis. No se borra nada.`;

/**
 * «Cancelar plan» de los cuatro perfiles: el motivo y la confirmación. `hasta`: el último día que alcanza a usarlo, vacío si no se
 * sabe; con `impago` no hay nada pagado que terminar y pasa hoy al Gratis. `onCancelar(motivo)` lo pide al servidor. `abierta`: se
 * llega con la ventana ya abierta y `onCerrar` avisa al cerrarla. `children`: lo propio del perfil, en la confirmación.
 */
export default function CancelarPlan({ perfil, hasta, impago, onCancelar, abierta, onCerrar, children }) {
  const [paso, setPaso] = useState(abierta ? 'motivo' : 'inicio');
  const [elegido, setElegido] = useState('');
  const [escrito, setEscrito] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const deTienda = useLista('MOTIVO_BAJA_PLAN', MOTIVOS.tiendas);
  const deTaller = useLista('MOTIVO_BAJA_PLAN_TALLER', MOTIVOS.talleres);
  const motivos = { ...MOTIVOS, tiendas: deTienda, talleres: deTaller }[perfil];
  const motivo = elegido === OTRO ? escrito.trim() : motivos.find((m) => m.valor === elegido)?.etiqueta || '';
  const motivoListo = elegido === OTRO ? motivo.length >= MINIMO_MOTIVO : Boolean(motivo);

  const cerrar = () => {
    if (ocupado) return;
    setPaso('inicio');
    setElegido('');
    setEscrito('');
    setError('');
    onCerrar?.();
  };

  const confirmar = async () => {
    setOcupado(true);
    setError('');
    try {
      await onCancelar(motivo);
      setPaso('inicio');
      onCerrar?.();
    } catch (err) {
      setError(err?.message || 'No pudimos cancelar tu plan. Intenta nuevamente.');
    }
    setOcupado(false);
  };

  return (
    <>
      {!abierta && <button type="button" className="vp-enlace is-peligro" onClick={() => setPaso('motivo')}>Cancelar plan</button>}
      {paso !== 'inicio' && (
        <HojaVista
          titulo={paso === 'motivo' ? '¿Por qué quieres cancelar tu plan?' : '¿Cancelar tu plan?'}
          bajada={paso === 'motivo' ? 'Tu respuesta nos ayuda a mejorar.' : 'Esto es lo que va a pasar.'}
          fijo={ocupado}
          onCerrar={cerrar}
          pie={(
            <>
              <button type="button" className="vp-boton is-suave" onClick={cerrar} disabled={ocupado}>Seguir con mi plan</button>
              {paso === 'motivo'
                ? <button type="button" className="vp-boton" onClick={() => setPaso('confirmar')} disabled={!motivoListo}>Continuar</button>
                : <button type="button" className="vp-boton is-peligro" onClick={confirmar} disabled={ocupado}>{ocupado && <Loader2 size={17} className="spin-icon" aria-hidden="true" />} Cancelar plan</button>}
            </>
          )}
        >
          {paso === 'motivo' ? (
            <>
              <fieldset className="vg-opciones">
                <legend className="vp-solo-lector">Motivo</legend>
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
              <li><CalendarClock size={20} aria-hidden="true" /> {impago ? 'Pasas hoy al Gratis, sin deuda.' : `Lo sigues usando hasta ${hasta ? `el ${fechaLarga(hasta)}` : 'terminar lo que ya pagaste'}; después pasas al Gratis.`}</li>
              <li><FolderCheck size={20} aria-hidden="true" /> No se borra nada.</li>
              {!impago && <li><RefreshCw size={20} aria-hidden="true" /> Hasta ese día puedes volver a activarlo.</li>}
            </ul>
          )}
          {paso === 'confirmar' && children}
          {error && <Aviso tono="rojo">{error}</Aviso>}
        </HojaVista>
      )}
    </>
  );
}
