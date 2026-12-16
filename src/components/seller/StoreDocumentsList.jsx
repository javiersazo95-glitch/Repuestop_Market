import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Briefcase, CheckCircle2, Clock, Eye, FilePen, FileText, Loader2, Receipt, ShieldCheck, ShieldAlert, Award, UserRound } from 'lucide-react';
import { getSellerVerificationStatusApi, getStoreDocumentUrlApi, getStoreDocumentsApi } from '../../services/api';
import { Aviso, Cargando, ErrorVista, Estado } from '../vista';

const ICONS = {
  REPRESENTANTE: UserRound,
  INICIO_ACTIVIDADES: Briefcase,
  PATENTE: Award,
  BOLETA_FACTURA: Receipt,
  CONTRATO_ADHESION: FilePen,
};

const STATUS_META = {
  PENDING: { label: 'En revisión', hint: 'Recibimos tus documentos. Te avisaremos cuando el equipo termine de revisarlos.', icon: Clock, tone: 'ambar' },
  APPROVED: { label: 'Tienda verificada', hint: 'Tu documentación está aprobada. No necesitas hacer nada más.', icon: ShieldCheck, tone: 'verde' },
  REJECTED: { label: 'Rechazada', hint: 'La solicitud fue rechazada. Escríbenos desde Ayuda si quieres apelar.', icon: ShieldAlert, tone: 'rojo' },
  NEEDS_CORRECTION: { label: 'Por corregir', hint: 'Falta corregir algo en tu documentación. Si tienes dudas, escríbenos desde Ayuda.', icon: AlertCircle, tone: 'ambar' },
};

function formatDate(iso) {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('es-CL', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

/** «Verificación comercial» (como `SellerVerificationSummary.tsx`): el estado de la revisión de la tienda. */
export function SellerVerificationSummary({ sellerId, onStatus }) {
  const [state, setState] = useState({ loading: true, error: '', status: '' });
  useEffect(() => {
    if (!sellerId) return undefined;
    let active = true;
    getSellerVerificationStatusApi(sellerId)
      .then((data) => {
        if (!active) return;
        const status = data?.reviewStatus ? String(data.reviewStatus) : '';
        setState({ loading: false, error: '', status });
        onStatus?.(status);
      })
      .catch(() => { if (active) setState({ loading: false, error: 'No pudimos cargar tu verificación.', status: '' }); });
    return () => { active = false; };
  }, [sellerId, onStatus]);
  const meta = STATUS_META[state.status];
  if (state.loading) return <Cargando filas={1} texto="Cargando tu verificación…" />;
  return (
    <section aria-label="Verificación comercial">
      {state.error ? <Aviso tono="rojo" icono={AlertCircle}>{state.error}</Aviso>
        : meta ? <Aviso tono={meta.tone} icono={meta.icon} titulo={meta.label}>{meta.hint}</Aviso>
          : <Aviso tono="azul" icono={Award} titulo="Verificación comercial">Aún no hay una solicitud de verificación registrada.</Aviso>}
    </section>
  );
}

/**
 * Todos los documentos cargados de la tienda, numerados en orden (`StoreDocumentsList.tsx` de la app): los del registro y,
 * al final, el contrato de adhesión firmado, cada uno con su vista previa. Lo que aún no existe se ve como pendiente.
 */
export default function StoreDocumentsList({ sellerId }) {
  const [documents, setDocuments] = useState(null);
  const [error, setError] = useState('');
  const [openingType, setOpeningType] = useState(null);
  const [previewError, setPreviewError] = useState('');

  const load = useCallback(async () => {
    if (!sellerId) return;
    setError('');
    try {
      setDocuments(await getStoreDocumentsApi(sellerId));
    } catch (err) {
      setError(err?.message || 'No pudimos cargar tus documentos.');
    }
  }, [sellerId]);
  useEffect(() => { load(); }, [load]);

  // El archivo es privado: el backend da un enlace de un solo uso que se abre en otra pestaña (visor de PDF o imagen
  // del navegador). La pestaña se abre antes de pedir el enlace para que el navegador no la bloquee.
  const preview = async (document) => {
    if (openingType) return;
    setOpeningType(document.tipo);
    setPreviewError('');
    const tab = window.open('', '_blank');
    try {
      const data = await getStoreDocumentUrlApi(sellerId, document.tipo);
      if (!data?.url) throw new Error('No se recibió un enlace para el documento.');
      if (tab) { tab.opener = null; tab.location.href = data.url; } else { window.location.assign(data.url); }
    } catch (err) {
      tab?.close();
      setPreviewError(err?.message || 'No pudimos abrir el documento. Inténtalo de nuevo.');
    } finally {
      setOpeningType(null);
    }
  };

  if (!sellerId) return null;
  if (error) return <ErrorVista onReintentar={load}>{error}</ErrorVista>;
  if (!documents) return <Cargando texto="Cargando tus documentos…" />;

  return (
    <>
      <ol className="vd-documentos" aria-label="Documentos cargados">
        {documents.map((document) => {
          const Icon = ICONS[document.tipo] || FileText;
          const date = formatDate(document.fecha);
          const isContract = document.tipo === 'CONTRATO_ADHESION';
          const meta = document.disponible
            ? [isContract ? (date ? `Firmado el ${date}` : 'Firmado') : (date ? `Enviado el ${date}` : 'Cargado'), document.detalle].filter(Boolean).join(' · ')
            : isContract ? 'Aún no lo firmas' : 'Sin cargar';
          return (
            <li key={document.tipo}>
              <Icon size={22} aria-hidden="true" />
              <div>
                <strong>{document.titulo}</strong>
                {document.descripcion && <p>{document.descripcion}</p>}
                <Estado tono={document.disponible ? 'verde' : 'gris'} icono={document.disponible ? CheckCircle2 : Clock}>{meta}</Estado>
              </div>
              {document.disponible && (
                <button type="button" className="vp-boton is-suave" onClick={() => preview(document)} disabled={Boolean(openingType)} aria-label={`Ver ${document.titulo}`}>
                  {openingType === document.tipo ? <Loader2 size={17} className="spin-icon" aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />} Ver
                </button>
              )}
            </li>
          );
        })}
      </ol>
      {previewError && <Aviso tono="rojo" icono={AlertCircle}>{previewError}</Aviso>}
    </>
  );
}
