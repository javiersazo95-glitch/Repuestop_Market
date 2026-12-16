import React, { useCallback, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { qk } from '../services/queryKeys';
import {
  ShieldCheck, ShieldAlert, ShieldQuestion, Clock, FileUp, X,
  Loader2, CheckCircle2, AlertTriangle, FileSignature, Eye, ScrollText,
} from 'lucide-react';
import {
  getSellerVerificationStatusApi,
  submitSellerVerificationApi,
  updateSellerVerificationApi,
  appealSellerVerificationApi,
  acceptSellerAdhesionApi,
  getSellerAdhesionPreviewApi,
  resolveMediaUrl,
} from '../services/api';
import SocialLinksFields from './SocialLinksFields';
import {
  EMPTY_SOCIAL_LINKS,
  socialLinksFromVerification,
  socialLinksPayload,
  validateSocialLinks,
} from '../utils/socialLinks';
import { Aviso, Cargando, ErrorVista, Estado, HojaVista } from './vista';
import { VENDEDOR_TERMS, PRIVACIDAD_POLICY, LEGAL_VERSION } from '../data/legalTexts';

/**
 * Verificación comercial y contrato de adhesión del vendedor (A7 y A12).
 *
 * Antes esto era una tarjeta con dos líneas fijas que decían "Tienda Verificada" y
 * "Términos y condiciones aceptados" pase lo que pase: `TiendaResponseDTO` no trae el
 * estado de verificación, así que el `||` de respaldo se aplicaba SIEMPRE. Un vendedor
 * rechazado veía un visto verde. Ahora el estado sale de
 * `GET /proveedores/{id}/verificacion` y, si no hay solicitud, se dice que no la hay.
 *
 * Los cuatro documentos son los mismos que pide el backoffice en su bandeja de
 * validaciones, con sus mismas etiquetas: si acá se llaman distinto, el vendedor no
 * entiende qué le están rechazando.
 */
const DOCUMENTS = [
  { field: 'inicioActividadesDoc', label: 'Certificado de inicio de actividades', responseField: 'inicioActividadesDoc' },
  { field: 'patenteDoc', label: 'Patente comercial actualizada', responseField: 'patenteDoc' },
  { field: 'boletaFacturaDoc', label: 'Factura de venta o boleta electrónica', responseField: 'boletaFacturaDoc' },
  { field: 'representativeDocument', label: 'Declaración de representante legal', responseField: 'representativeDocument' },
];

// `EstadoRevisionVerificacion` del backend. Las etiquetas son las del backoffice.
const STATUS_META = {
  PENDING: { label: 'En revisión', tone: 'ambar', icon: Clock, hint: 'Recibimos tus documentos. Te avisaremos cuando el equipo termine de revisarlos.' },
  APPROVED: { label: 'Tienda verificada', tone: 'verde', icon: ShieldCheck, hint: 'Tu documentación está aprobada. No necesitas hacer nada más.' },
  REJECTED: { label: 'Rechazada', tone: 'rojo', icon: ShieldAlert, hint: 'La solicitud fue rechazada. Puedes apelar explicando tu caso al equipo de revisión.' },
  NEEDS_CORRECTION: { label: 'Por corregir', tone: 'ambar', icon: AlertTriangle, hint: 'Falta corregir algo en tu documentación. Vuelve a subir los archivos indicados.' },
};

const NOT_SUBMITTED = {
  label: 'Sin enviar',
  tone: 'gris',
  icon: ShieldQuestion,
  hint: 'Todavía no envías tu documentación. Verificar tu tienda mejora la confianza de los compradores.',
};

export default function SellerVerificationCard({ sellerId }) {
  const [verification, setVerification] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [files, setFiles] = useState({});
  const [socialLinks, setSocialLinks] = useState(EMPTY_SOCIAL_LINKS);
  const [socialErrors, setSocialErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [showForm, setShowForm] = useState(false);

  const [appealText, setAppealText] = useState('');
  const [showAppeal, setShowAppeal] = useState(false);
  const [isAppealing, setIsAppealing] = useState(false);

  const [isAcceptingAdhesion, setIsAcceptingAdhesion] = useState(false);
  // Lectura del contrato antes de aceptarlo, y de los textos legales despues.
  const [adhesionPreviewUrl, setAdhesionPreviewUrl] = useState('');
  const [isLoadingAdhesion, setIsLoadingAdhesion] = useState(false);
  const [adhesionError, setAdhesionError] = useState('');
  const [legalDoc, setLegalDoc] = useState(null); // 'terms' | 'privacy'

  const load = useCallback(async (signal) => {
    if (!sellerId) return;
    setLoading(true);
    setLoadError('');
    try {
      const data = await getSellerVerificationStatusApi(sellerId, { signal });
      setVerification(data);
      setSocialLinks(socialLinksFromVerification(data));
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setLoadError(err?.message || 'No pudimos cargar el estado de tu verificación.');
    } finally {
      setLoading(false);
    }
  }, [sellerId]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  // 20-oct: la misma verificacion que usa el aviso del contrato (SellerAdhesionModal). Al firmar
  // desde el aviso, esta tarjeta seguia con la copia anterior ("sin contrato") y ofrecia leer y
  // aceptar de nuevo en vez de "Ver contrato firmado". Las redes sociales no se tocan: se pueden
  // estar editando.
  const { data: verificacionCompartida } = useQuery({
    queryKey: qk.sellerVerification(sellerId),
    queryFn: ({ signal }) => getSellerVerificationStatusApi(sellerId, { signal }),
    enabled: Boolean(sellerId),
    staleTime: 30_000,
  });
  useEffect(() => {
    if (verificacionCompartida) setVerification(verificacionCompartida);
  }, [verificacionCompartida]);

  const status = verification?.reviewStatus || null;
  const meta = status ? (STATUS_META[status] || NOT_SUBMITTED) : NOT_SUBMITTED;

  // El PUT es para corregir una solicitud que ya existe; el POST la crea.
  const isCorrection = Boolean(verification?.verificationId);
  const canSubmit = !status || status === 'NEEDS_CORRECTION' || status === 'REJECTED';
  const adhesionAccepted = Boolean(verification?.adhesionContractDoc);
  // El contrato se firma con la TIENDA aprobada: el backend rechaza la aceptación en cualquier
  // otro estado (30-sep). `tiendaAprobada` es el estado de la tienda, no el de esta solicitud; el
  // respaldo en `reviewStatus` cubre un backend anterior que todavía no lo envía.
  const tiendaAprobada = verification?.tiendaAprobada ?? status === 'APPROVED';

  const pickFile = (field, file) => {
    setFormError('');
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setFormError('Cada documento debe pesar menos de 10 MB.');
      return;
    }
    setFiles((previous) => ({ ...previous, [field]: file }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const chosen = DOCUMENTS.filter((doc) => files[doc.field]);
    if (chosen.length === 0) {
      setFormError('Adjunta al menos un documento para enviar tu solicitud.');
      return;
    }

    // Solo enlaces del dominio de cada red: se muestran como enlace en el perfil público.
    const nextSocialErrors = validateSocialLinks(socialLinks);
    setSocialErrors(nextSocialErrors);
    if (Object.keys(nextSocialErrors).length > 0) {
      setFormError('Revisa los enlaces de tus redes sociales.');
      return;
    }

    setIsSubmitting(true);
    setFormError('');
    try {
      const payload = new FormData();
      chosen.forEach((doc) => payload.append(doc.field, files[doc.field]));
      Object.entries(socialLinksPayload(socialLinks)).forEach(([key, url]) => payload.append(key, url));

      const updated = isCorrection
        ? await updateSellerVerificationApi(sellerId, payload)
        : await submitSellerVerificationApi(sellerId, payload);

      setVerification(updated);
      setFiles({});
      setShowForm(false);
      setSuccessMessage(isCorrection
        ? 'Documentos actualizados. Tu solicitud vuelve a la cola de revisión.'
        : 'Solicitud enviada. Te avisaremos cuando el equipo la revise.');
    } catch (err) {
      setFormError(err?.message || 'No se pudo enviar la documentación.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAppeal = async (event) => {
    event.preventDefault();
    if (isAppealing || !appealText.trim()) return;
    setIsAppealing(true);
    setFormError('');
    try {
      const updated = await appealSellerVerificationApi(sellerId, appealText.trim());
      setVerification(updated);
      setAppealText('');
      setShowAppeal(false);
      setSuccessMessage('Apelación enviada. El equipo revisará tu caso nuevamente.');
    } catch (err) {
      setFormError(err?.message || 'No se pudo enviar la apelación.');
    } finally {
      setIsAppealing(false);
    }
  };

  // El PDF se pide con el token (fetchApi), asi que no sirve un <iframe src>: se trae
  // como Blob y se muestra por objectURL. Se revoca al cerrar para no dejarlo colgando.
  const openAdhesionPreview = async () => {
    if (isLoadingAdhesion) return;
    setIsLoadingAdhesion(true);
    setAdhesionError('');
    try {
      const blob = await getSellerAdhesionPreviewApi(sellerId);
      setAdhesionPreviewUrl(URL.createObjectURL(blob));
    } catch (err) {
      setAdhesionError(err?.message || 'No pudimos abrir el contrato. Inténtalo nuevamente.');
    } finally {
      setIsLoadingAdhesion(false);
    }
  };

  const closeAdhesionPreview = () => {
    if (adhesionPreviewUrl) URL.revokeObjectURL(adhesionPreviewUrl);
    setAdhesionPreviewUrl('');
    setAdhesionError('');
  };

  const handleAcceptAdhesion = async () => {
    if (isAcceptingAdhesion) return;
    setIsAcceptingAdhesion(true);
    setFormError('');
    try {
      const updated = await acceptSellerAdhesionApi(sellerId);
      setVerification(updated);
      setSuccessMessage('Contrato de adhesión aceptado.');
      closeAdhesionPreview();
    } catch (err) {
      setFormError(err?.message || 'No se pudo registrar la aceptación del contrato.');
    } finally {
      setIsAcceptingAdhesion(false);
    }
  };

  if (loading) return <Cargando filas={1} texto="Cargando tu estado…" />;
  if (loadError) return <ErrorVista onReintentar={() => load()}>{loadError}</ErrorVista>;

  return (
    <section className="vp-caja">
      <h3>Verificación comercial y adhesión</h3>
      <Aviso tono={meta.tone} icono={meta.icon} titulo={meta.label}>{meta.hint}</Aviso>
      {verification?.reviewNotes && <p className="vd-motivo"><strong>Comentario del equipo de revisión:</strong> {verification.reviewNotes}</p>}
      {successMessage && <div role="status"><Aviso tono="verde" icono={CheckCircle2}>{successMessage}</Aviso></div>}
      {formError && !adhesionPreviewUrl && <Aviso tono="rojo" icono={AlertTriangle}>{formError}</Aviso>}

      {/* Documentos ya enviados */}
      {isCorrection && (
        <ul className="vd-enviados">
          {DOCUMENTS.map((doc) => {
            const sent = verification?.[doc.responseField];
            return <li key={doc.field}><span>{doc.label}</span><Estado tono={sent ? 'verde' : 'ambar'} icono={sent ? CheckCircle2 : X}>{sent ? 'Enviado' : 'No enviado'}</Estado></li>;
          })}
        </ul>
      )}

      {/* Formulario de envío o corrección */}
      {canSubmit && !showForm && (
        <button type="button" className="vp-boton vd-guardar" onClick={() => { setShowForm(true); setSuccessMessage(''); }}>
          <FileUp size={17} aria-hidden="true" /> {isCorrection ? 'Corregir documentación' : 'Enviar documentación'}
        </button>
      )}

      {canSubmit && showForm && (
        <form className="vd-formulario" onSubmit={handleSubmit}>
          {DOCUMENTS.map((doc) => (
            <div className="vp-campo" key={doc.field}>
              <span>{doc.label}</span>
              {files[doc.field] ? (
                <div className="vd-adjunto">
                  <FileUp size={18} aria-hidden="true" />
                  <span>{files[doc.field].name}</span>
                  <button
                    type="button"
                    aria-label="Quitar archivo"
                    onClick={() => setFiles((previous) => {
                      const next = { ...previous };
                      delete next[doc.field];
                      return next;
                    })}
                  >
                    <X size={18} />
                  </button>
                </div>
              ) : (
                <label className="vd-soltar">
                  <input type="file" accept="image/*,application/pdf" aria-label={doc.label} onChange={(e) => pickFile(doc.field, e.target.files?.[0])} />
                  <FileUp size={20} aria-hidden="true" />
                  <span>Adjuntar PDF o imagen</span>
                </label>
              )}
            </div>
          ))}

          <SocialLinksFields
            value={socialLinks}
            errors={socialErrors}
            fieldClassName="vp-campo"
            onChange={(next) => { setSocialLinks(next); setSocialErrors({}); setFormError(''); }}
          />

          <div className="vp-ficha-acciones">
            <button type="submit" className="vp-boton" disabled={isSubmitting}>
              {isSubmitting && <Loader2 size={17} className="spin-icon" aria-hidden="true" />}
              {isSubmitting ? 'Enviando…' : 'Enviar documentación'}
            </button>
            <button type="button" className="vp-boton is-suave" onClick={() => { setShowForm(false); setFormError(''); }} disabled={isSubmitting}>Cancelar</button>
          </div>
        </form>
      )}

      {/* Apelación: solo tiene sentido sobre un rechazo */}
      {status === 'REJECTED' && !showAppeal && (
        <button type="button" className="vp-boton is-suave vd-guardar" onClick={() => setShowAppeal(true)}>Apelar el rechazo</button>
      )}

      {status === 'REJECTED' && showAppeal && (
        <form className="vd-formulario" onSubmit={handleAppeal}>
          <label className="vp-campo">
            <span>Explica por qué debería revisarse de nuevo</span>
            <textarea
              required
              rows={4}
              maxLength={1000}
              placeholder="Cuenta al equipo qué información adicional respalda tu solicitud…"
              value={appealText}
              onChange={(e) => setAppealText(e.target.value)}
            />
          </label>
          <div className="vp-ficha-acciones">
            <button type="submit" className="vp-boton" disabled={isAppealing || !appealText.trim()}>
              {isAppealing && <Loader2 size={17} className="spin-icon" aria-hidden="true" />}
              {isAppealing ? 'Enviando…' : 'Enviar apelación'}
            </button>
            <button type="button" className="vp-boton is-suave" onClick={() => setShowAppeal(false)} disabled={isAppealing}>Cancelar</button>
          </div>
        </form>
      )}

      {/* Contrato de adhesión: primero se abre para leerlo y recién ahí se puede aceptar. */}
      <div className="vd-contrato">
        <FileSignature size={22} aria-hidden="true" />
        <div>
          <strong>Contrato de adhesión</strong>
          <p>{adhesionAccepted ? 'Aceptado' : tiendaAprobada ? 'Pendiente de aceptación' : 'Se habilita cuando tu tienda esté aprobada'}</p>
        </div>
        {adhesionAccepted ? (
          <a className="vp-boton is-suave" href={resolveMediaUrl(verification?.adhesionContractDoc) || '#'} target="_blank" rel="noopener noreferrer">
            <Eye size={17} aria-hidden="true" /> Ver contrato firmado
          </a>
        ) : tiendaAprobada && (
          <button type="button" className="vp-boton is-suave" onClick={openAdhesionPreview} disabled={isLoadingAdhesion}>
            {isLoadingAdhesion ? <Loader2 size={17} className="spin-icon" aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
            {isLoadingAdhesion ? 'Abriendo…' : 'Leer y aceptar contrato'}
          </button>
        )}
      </div>
      {adhesionError && <Aviso tono="rojo" icono={AlertTriangle}>{adhesionError}</Aviso>}

      {/* Los documentos legales se aceptan en el registro: aquí se pueden releer. */}
      <div>
        <p className="vd-ayuda-texto">Documentos legales vigentes ({LEGAL_VERSION}):</p>
        <button type="button" className="vp-enlace" onClick={() => setLegalDoc('terms')}><ScrollText size={17} aria-hidden="true" /> Términos del vendedor</button>{' '}
        <button type="button" className="vp-enlace" onClick={() => setLegalDoc('privacy')}><ScrollText size={17} aria-hidden="true" /> Política de privacidad</button>
      </div>

      {adhesionPreviewUrl && (
        <HojaVista
          titulo="Contrato de adhesión"
          bajada="Léelo completo antes de aceptar. Es el mismo documento que quedará firmado."
          ancha
          fijo={isAcceptingAdhesion}
          onCerrar={closeAdhesionPreview}
          pie={(
            <>
              <button type="button" className="vp-boton is-suave" onClick={closeAdhesionPreview} disabled={isAcceptingAdhesion}>Cerrar</button>
              <button type="button" className="vp-boton" onClick={handleAcceptAdhesion} disabled={isAcceptingAdhesion}>
                {isAcceptingAdhesion && <Loader2 size={17} className="spin-icon" aria-hidden="true" />}
                {isAcceptingAdhesion ? 'Registrando…' : 'Acepto el contrato'}
              </button>
            </>
          )}
        >
          {formError && <Aviso tono="rojo" icono={AlertTriangle}>{formError}</Aviso>}
          <object className="vd-visor" data={adhesionPreviewUrl} type="application/pdf">
            {/* Sin visor de PDF en el navegador se ofrece abrirlo aparte, en vez de un recuadro en blanco. */}
            <p>Tu navegador no puede mostrar el PDF aquí. <a href={adhesionPreviewUrl} target="_blank" rel="noopener noreferrer">Ábrelo en una pestaña nueva</a>.</p>
          </object>
        </HojaVista>
      )}

      {legalDoc && (
        <HojaVista
          titulo={legalDoc === 'privacy' ? 'Política de privacidad' : 'Términos y condiciones del vendedor'}
          bajada={`Versión vigente: ${LEGAL_VERSION}`}
          ancha
          onCerrar={() => setLegalDoc(null)}
          pie={<button type="button" className="vp-boton is-suave" onClick={() => setLegalDoc(null)}>Cerrar</button>}
        >
          {(legalDoc === 'privacy' ? PRIVACIDAD_POLICY : VENDEDOR_TERMS).split('\n\n').map((paragraph, index) => <p key={index} className="vd-legal">{paragraph}</p>)}
        </HojaVista>
      )}
    </section>
  );
}
