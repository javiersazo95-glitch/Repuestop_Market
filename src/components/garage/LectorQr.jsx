import React, { useEffect, useRef, useState } from 'react';
import { Camera, ImageUp } from 'lucide-react';
import { Aviso, HojaVista } from '../vista';

/**
 * El navegador sabe leer códigos QR (Chrome y Edge sí; otros todavía no). No basta con que exista `BarcodeDetector`:
 * algunos lo traen sin el formato QR y crearlo lanzaba un error que botaba la vista. Sin esto queda pegar el enlace.
 */
async function puedeLeerQr() {
  if (typeof window === 'undefined' || !('BarcodeDetector' in window)) return false;
  try {
    const formatos = await window.BarcodeDetector.getSupportedFormats?.();
    return !formatos || formatos.includes('qr_code');
  } catch {
    return false;
  }
}
const lector = () => new window.BarcodeDetector({ formats: ['qr_code'] });

/** Lee el QR con la cámara del computador hasta encontrarlo. */
function Camara({ onLeido, onCerrar }) {
  const video = useRef(null);
  const leido = useRef(onLeido);
  leido.current = onLeido;
  const [error, setError] = useState('');
  useEffect(() => {
    let flujo = null;
    let vuelta = null;
    let vivo = true;
    let detector;
    try {
      detector = lector();
    } catch {
      setError('Este navegador no puede leer códigos QR. Pega el enlace o sube una foto desde otro navegador.');
      return undefined;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('No pudimos usar la cámara en este navegador. Sube una foto del código o pega el enlace.');
      return undefined;
    }
    const buscar = async () => {
      if (!vivo) return;
      try {
        const [qr] = video.current?.readyState >= 2 ? await detector.detect(video.current) : [];
        if (qr?.rawValue) { leido.current(qr.rawValue); return; }
      } catch { /* cuadro sin imagen: se reintenta */ }
      vuelta = setTimeout(buscar, 300);
    };
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then((s) => { if (!vivo) { s.getTracks().forEach((t) => t.stop()); return; } flujo = s; video.current.srcObject = s; video.current.play().catch(() => {}); buscar(); })
      .catch(() => setError('No pudimos usar la cámara. Revisa el permiso del navegador o sube una foto del código.'));
    return () => { vivo = false; clearTimeout(vuelta); flujo?.getTracks().forEach((t) => t.stop()); };
  }, []);
  return (
    <HojaVista titulo="Escanear el código QR" bajada="Pon el código frente a la cámara. Se abre solo al leerlo." icono={Camera} onCerrar={onCerrar}>
      {error ? <Aviso tono="rojo">{error}</Aviso> : <div className="ga-qr-camara"><video ref={video} muted playsInline aria-label="Imagen de la cámara" /><i aria-hidden="true" /></div>}
    </HojaVista>
  );
}

/** Botones para leer un QR con la cámara o desde una foto; solo aparecen si el navegador lo permite. */
export default function LectorQr({ onLeido }) {
  const [camara, setCamara] = useState(false);
  const [error, setError] = useState('');
  const archivo = useRef(null);
  const [disponible, setDisponible] = useState(false);
  useEffect(() => {
    let vivo = true;
    puedeLeerQr().then((si) => { if (vivo) setDisponible(si); });
    return () => { vivo = false; };
  }, []);
  if (!disponible) return null;
  const leerFoto = async (e) => {
    const foto = e.target.files?.[0];
    e.target.value = '';
    if (!foto) return;
    setError('');
    try {
      const [qr] = await lector().detect(await createImageBitmap(foto));
      if (qr?.rawValue) onLeido(qr.rawValue); else setError('No encontramos un código QR en esa imagen. Prueba con una foto más cerca y nítida.');
    } catch { setError('No pudimos leer esa imagen. Prueba con otra foto.'); }
  };
  return (
    <div className="ga-qr-lector">
      <div className="ga-botones">
        <button type="button" className="vp-boton is-suave" onClick={() => { setError(''); setCamara(true); }}><Camera size={18} aria-hidden="true" /> Escanear con la cámara</button>
        <button type="button" className="vp-boton is-suave" onClick={() => archivo.current?.click()}><ImageUp size={18} aria-hidden="true" /> Subir una foto del QR</button>
        <input ref={archivo} type="file" accept="image/*" hidden onChange={leerFoto} />
      </div>
      {error && <p className="ga-falta" role="alert">{error}</p>}
      {camara && <Camara onLeido={(texto) => { setCamara(false); onLeido(texto); }} onCerrar={() => setCamara(false)} />}
    </div>
  );
}
