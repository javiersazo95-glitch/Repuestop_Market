import React, { useState } from 'react';
import { ChevronRight, Headset } from 'lucide-react';
import { autorizarAccesoAsistidoApi, revocarAccesoAsistidoApi } from '../../services/api';
import { DURACIONES, etiquetaDuracion, tituloNivel } from './accesoAsistido';
import { useAccesoAsistido, useRestante } from './useAccesoAsistido';
import { Aviso } from '../vista';
import '../../styles/vista-dinero.css';

/**
 * Tarjeta del Resumen del vendedor: si soporte pide entrar a su panel, lo dice arriba con el contador de cuánto
 * queda para responder y deja autorizar en un clic (eligiendo la duración); si soporte ya está dentro, muestra
 * cuánto le queda y deja cortarlo. El detalle (nivel, rechazar con comentario, historial) sigue en
 * «Ayuda para publicar». Sin solicitud viva no ocupa espacio.
 */
export default function AccesoAsistidoResumen({ sellerId, onVerDetalle }) {
  const { actual, offsetMs, refrescar } = useAccesoAsistido(sellerId);
  const pide = actual?.estado === 'PENDIENTE_VENDEDOR';
  const activo = actual?.estado === 'ACTIVO';
  const propia = actual?.estado === 'PENDIENTE_SOPORTE';
  const restante = useRestante(activo ? actual?.expiraEn : (pide || propia) ? actual?.solicitudExpiraEn : null, offsetMs);
  const [horas, setHoras] = useState(8);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState('');

  // Al cortar el acceso la solicitud deja de estar viva: queda solo la confirmación.
  if (!actual || (!pide && !activo && !propia)) {
    return mensaje ? <div role="status"><Aviso tono="verde" icono={Headset}>{mensaje}</Aviso></div> : null;
  }

  const ejecutar = async (tarea, exito) => {
    setOcupado(true);
    setMensaje('');
    try {
      await tarea();
      await refrescar();
      setMensaje(exito);
    } catch (err) {
      setMensaje(err?.message || 'No se pudo completar la acción.');
    } finally {
      setOcupado(false);
    }
  };

  const titulo = pide ? 'Soporte pide acceso a tu panel' : activo ? 'Soporte tiene acceso a tu panel' : 'Tu solicitud de ayuda espera a soporte';
  const nivel = tituloNivel(actual.nivel ?? actual.nivelSolicitado);

  const rotuloCorto = pide ? 'responde en' : 'vence en';
  const nota = activo ? 'Solo crea repuestos: no edita ni elimina.' : propia ? 'Te avisamos cuando la acepte.' : null;

  return (
    <section className={`vp-aviso vd-ayuda-resumen is-${pide ? 'ambar' : activo ? 'verde' : 'azul'}`} aria-label="Ayuda para publicar">
      <Headset size={22} aria-hidden="true" />
      <div>
        <strong>{titulo}</strong>
        <p>
          {nivel}{activo && actual.duracionHoras ? ` · ${etiquetaDuracion(actual.duracionHoras)}` : ''}
          {' · '}
          <span className={`vd-tiempo tono-${restante.tono}`} role="timer" aria-live="off">{rotuloCorto} {restante.texto}</span>
          {nota && ` · ${nota}`}
        </p>
        {pide && actual.justificacion && <p>Motivo: {actual.justificacion}</p>}
      </div>

      <div className="vd-ayuda-resumen-acciones">
        {pide && (
          <>
            <label className="vp-elegir">
              <span>Por</span>
              <select value={horas} onChange={(e) => setHoras(Number(e.target.value))} disabled={ocupado} aria-label="Duración del acceso">
                {DURACIONES.map((d) => <option key={d.horas} value={d.horas}>{d.etiqueta}</option>)}
              </select>
            </label>
            <button
              type="button"
              className="vp-boton"
              disabled={ocupado}
              onClick={() => ejecutar(() => autorizarAccesoAsistidoApi(sellerId, actual.id, { duracionHoras: horas }), 'Autorizaste el acceso. Soporte ya puede cargar tus repuestos.')}
            >
              Autorizar
            </button>
          </>
        )}
        {activo && (
          <button
            type="button"
            className="vp-boton is-suave"
            disabled={ocupado}
            onClick={() => ejecutar(() => revocarAccesoAsistidoApi(sellerId, actual.id), 'Cortaste el acceso de soporte.')}
          >
            Cortar el acceso
          </button>
        )}
        <button type="button" className="vp-enlace" onClick={onVerDetalle}>{pide ? 'Ver detalle o rechazar' : 'Ver detalle'} <ChevronRight size={17} aria-hidden="true" /></button>
      </div>
      {mensaje && <p className="vd-ayuda-resumen-mensaje" role="status">{mensaje}</p>}
    </section>
  );
}
