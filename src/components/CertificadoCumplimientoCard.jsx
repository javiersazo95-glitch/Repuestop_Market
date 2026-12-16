import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, FileText, Loader2, UploadCloud } from 'lucide-react';
import { getSellerCertificadoCumplimientoApi, uploadSellerCertificadoCumplimientoApi } from '../services/api';
import { Aviso, Cargando } from './vista';

function fechaCorta(iso) {
  const [anio, mes, dia] = String(iso || '').slice(0, 10).split('-');
  return dia ? `${dia}/${mes}/${anio}` : '';
}

const MAX_BYTES = 10 * 1024 * 1024;

/**
 * Certificado de cumplimiento tributario del semestre (Res. SII 168 de 2025: la plataforma lo
 * verifica en enero y julio). La tienda lo descarga desde su sitio en sii.cl y lo sube aca; queda
 * en revision del equipo SIN volver la tienda a revision: sigue vendiendo.
 *
 * Paridad con `mobile/components/seller/CertificadoCumplimientoCard.tsx`.
 */
export default function CertificadoCumplimientoCard({ sellerId }) {
  const [estado, setEstado] = useState(null);
  const [loading, setLoading] = useState(true);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  const load = useCallback(async (signal) => {
    if (!sellerId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      setEstado(await getSellerCertificadoCumplimientoApi(sellerId, { signal }));
    } catch {
      if (!signal?.aborted) setEstado(null);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [sellerId]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const subir = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError('Sube el PDF que descargas desde sii.cl.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('El certificado no puede superar 10 MB.');
      return;
    }
    setSubiendo(true);
    try {
      setEstado(await uploadSellerCertificadoCumplimientoApi(sellerId, file));
    } catch (err) {
      setError(err?.message || 'No pudimos subir el certificado.');
    } finally {
      setSubiendo(false);
    }
  };

  if (loading) return <Cargando filas={1} texto="Cargando tu certificado…" />;
  if (!estado) return null;

  const ultimo = estado.ultimo;
  const enRevision = ultimo?.estado === 'PENDIENTE' && ultimo.semestre === estado.semestreActual;
  const rechazado = ultimo?.estado === 'RECHAZADO';
  const meta = estado.alDia
    ? { Icon: CheckCircle2, tono: 'verde', titulo: `Al día · semestre ${estado.semestreActual}`,
        texto: 'Tu certificado de cumplimiento está revisado para este semestre. No necesitas hacer nada hasta la próxima revisión de enero o julio.' }
    : enRevision
      ? { Icon: Clock, tono: 'ambar', titulo: 'En revisión',
          texto: `Recibimos tu certificado el ${fechaCorta(ultimo.subidoAt)}. Te avisaremos cuando lo revisemos.` }
      : rechazado
        ? { Icon: AlertTriangle, tono: 'rojo', titulo: 'Sube un certificado nuevo',
            texto: `No pudimos validar el anterior: ${ultimo?.motivoRechazo || 'revisa el archivo'}.` }
        : { Icon: FileText, tono: 'ambar', titulo: 'Sube tu certificado actualizado',
            texto: `El SII nos pide verificar en enero y julio que cada tienda esté al día. Descarga tu certificado de cumplimiento desde tu sitio personal en sii.cl y súbelo aquí${estado.mesDeReverificacion ? ` antes del ${fechaCorta(estado.plazoHasta)}` : ''}. No afecta tus ventas.` };
  return (
    <section className="vd-bloque">
      <div><h3>Certificado de cumplimiento tributario</h3><p>Se renueva dos veces al año, aparte de tus documentos.</p></div>
      <Aviso tono={meta.tono} icono={meta.Icon} titulo={meta.titulo}>{meta.texto}</Aviso>
      {(estado.debeSubir || rechazado) && (
        <>
          <input ref={inputRef} type="file" accept=".pdf,application/pdf" hidden onChange={subir} />
          <button type="button" className="vp-boton vd-guardar" disabled={subiendo} onClick={() => inputRef.current?.click()}>
            {subiendo ? <Loader2 size={17} className="spin-icon" aria-hidden="true" /> : <UploadCloud size={17} aria-hidden="true" />}
            {subiendo ? ' Subiendo…' : ' Subir certificado (PDF)'}
          </button>
        </>
      )}
      {error && <Aviso tono="rojo" icono={AlertTriangle}>{error}</Aviso>}
    </section>
  );
}
