import { useEffect, useRef, useState } from 'react';

const ORIGEN = 'https://www.youtube-nocookie.com';

/** Dónde se ve el video. Sin cookies de seguimiento, y solo se pide cuando alguien lo abre. */
export const urlVideo = (videoId) => `${ORIGEN}/embed/${encodeURIComponent(videoId)}?autoplay=1&playsinline=1&rel=0&hl=es&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`;

/**
 * Lo que dice un mensaje del reproductor. `largo`: lo que dura el video, que YouTube manda una sola vez y hay que recordar.
 * null si no es un mensaje suyo.
 */
export function leerMensaje(texto, largo = 0) {
  let m;
  try { m = JSON.parse(texto); } catch { return null; }
  if (!m || typeof m !== 'object') return null;
  if (m.event === 'onError') return { largo, falla: true };
  const { currentTime, duration } = m.info || {};
  const dura = duration > 0 ? duration : largo;
  return {
    largo: dura,
    ...(currentTime != null && dura ? { avance: Math.min(1, currentTime / dura) } : {}),
    termino: (m.event === 'onStateChange' ? m.info : m.info?.playerState) === 0,
  };
}

/**
 * Escucha al reproductor de YouTube por mensajes, sin cargar su script: cuánto lleva (0 a 1), si terminó y si ya no está.
 * `clave` cambia con cada video.
 */
export function useReproductor(clave, alTerminar) {
  const marco = useRef(null);
  const terminar = useRef(alTerminar);
  const [estado, setEstado] = useState({ clave, avance: 0, falla: false });
  useEffect(() => { terminar.current = alTerminar; });
  useEffect(() => {
    let acabado = false;
    let largo = 0;
    const oir = (e) => {
      if (e.origin !== ORIGEN || e.source !== marco.current?.contentWindow || typeof e.data !== 'string') return;
      const dicho = leerMensaje(e.data, largo);
      if (!dicho) return;
      largo = dicho.largo;
      if (dicho.falla) setEstado({ clave, avance: 0, falla: true });
      else if (dicho.avance != null) setEstado({ clave, avance: dicho.avance, falla: false });
      if (dicho.termino && !acabado) { acabado = true; terminar.current(); }
    };
    window.addEventListener('message', oir);
    return () => window.removeEventListener('message', oir);
  }, [clave]);
  const alCargar = () => {
    const decir = (mensaje) => marco.current?.contentWindow?.postMessage(JSON.stringify({ id: 1, channel: 'widget', ...mensaje }), ORIGEN);
    decir({ event: 'listening' });
    ['onStateChange', 'onError'].forEach((x) => decir({ event: 'command', func: 'addEventListener', args: [x] }));
  };
  const vigente = estado.clave === clave;
  return { marco, alCargar, avance: vigente ? estado.avance : 0, falla: vigente && estado.falla };
}
