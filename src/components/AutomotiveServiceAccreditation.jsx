import React, { useEffect, useRef, useState } from 'react';
import { ShieldCheck, UploadCloud, Loader2, Check, AlertCircle, ImagePlus, Building2, CheckCircle2 } from 'lucide-react';
import {
  getPaisesApi, getRegionesApi, getComunasApi,
  getAutomotiveServiceAccreditationApi, submitAutomotiveServiceAccreditationApi,
  updateAutomotiveServiceLogoApi, updateAutomotiveServicePhoneApi, updateAutomotiveServiceHoursApi, resolveMediaUrl,
} from '../services/api';
import WorkshopHoursSection from './talleres/WorkshopHoursSection';
import { EMPTY_WORKSHOP_HOURS, hoursFromRecord, toWorkshopHoursPayload, workshopHoursMissing } from '../data/workshopHours';
import { getAgendaConfigs } from '../services/agendaConfigsStorage';
import { getAgendaSummaryText, PRINCIPAL_AGENDA_ID } from '../data/agendaConfig';
import { uploadTallerPhotos } from '../services/talleresStorage';
import AddressAutocompleteInput from './AddressAutocompleteInput';
import { normalizarNombreGeografico } from '../services/geoLookup';
import { formatRut, isValidRut } from '../services/adapters';
import { validateUpload, FILE_LIMITS } from '../utils/fileValidation';
import { LIMITES, limpiarCampo, problemasCampos } from '../data/accreditationFields';
import ElegirPlanPaso from './ElegirPlanPaso';
import PlanPopup from './PlanPopup';
import PlanElegidoTaller from './workshop/PlanElegidoTaller';
import { useParametro } from '../remoteConfig/hooks';

const EMPTY_FORM = {
  nombreNegocio: '', rutNegocio: '', giro: '', responsable: '',
  regionId: '', comunaId: '', direccion: '', telefono: '', referido: '',
};

const EMPTY_FILES = { identidad: null, inicioActividades: null, patenteMunicipal: null };

// Los tres documentos que exige la acreditación, en el mismo orden en que se piden.
const REQUIRED_DOCS = [
  { key: 'identidad', label: 'Identidad o RUT del responsable', recordField: 'documentoIdentidadNombre' },
  { key: 'inicioActividades', label: 'Inicio de actividades SII', recordField: 'inicioActividadesNombre' },
  { key: 'patenteMunicipal', label: 'Patente municipal vigente', recordField: 'patenteMunicipalNombre' },
];

/** Formulario precargado con el expediente; el referido no, porque es inmutable tras el primer envío. */
function formFromRecord(record, current) {
  const texto = (value) => (value == null ? '' : String(value));
  return {
    ...current,
    nombreNegocio: texto(record.nombreNegocio) || current.nombreNegocio,
    rutNegocio: record.rutNegocio ? formatRut(record.rutNegocio) : current.rutNegocio,
    giro: texto(record.giro) || current.giro,
    responsable: texto(record.responsable) || current.responsable,
    regionId: texto(record.regionId) || current.regionId,
    comunaId: texto(record.comunaId) || current.comunaId,
    direccion: texto(record.direccion) || current.direccion,
    telefono: normalizeChileanPhone(texto(record.telefono)) || current.telefono,
  };
}

// Estados en los que el expediente todavía se puede enviar o reenviar.
const EDITABLE_STATES = ['SIN_SOLICITUD', 'POR_CORREGIR', 'RECHAZADO'];

const ESTADO_LABEL = {
  SIN_SOLICITUD: 'Sin solicitud',
  PENDIENTE: 'En revisión',
  POR_CORREGIR: 'Por corregir',
  RECHAZADO: 'Rechazado',
  APROBADO: 'Aprobado',
};

// El backend recibe los nueve dígitos nacionales y normaliza el valor al
// formato `+56 123456789`. La interfaz deja el prefijo fijo para evitar que se
// duplique al pegar o escribir el número.
const normalizeChileanPhone = (value = '') => value
  .replace(/\D/g, '')
  .replace(/^56(?=\d{9}$)/, '')
  .slice(0, 9);

/**
 * Selector de logo de la empresa: círculo con la imagen actual (o un icono) y un
 * botón para reemplazarla. Sube el archivo por el mismo endpoint que las fotos de
 * anuncios y entrega la URL ya resuelta.
 */
function LogoPicker({ value, onPick, busy, error, caption }) {
  const inputRef = useRef(null);
  return (
    <div className="acc-logo-field">
      <span className="acc-logo-preview">
        {value
          ? <img src={value} alt="Logo de la empresa" />
          : <Building2 size={26} />}
        {busy && <span className="acc-logo-spinner"><Loader2 size={16} className="spin-icon" /></span>}
      </span>
      <div className="acc-logo-copy">
        <strong>Logo de tu empresa</strong>
        <span>{caption || 'Se muestra en tu tarjeta del buscador y en tu perfil. PNG o JPG, cuadrado se ve mejor.'}</span>
        <button
          type="button"
          className="btn-auth-secondary acc-logo-btn"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          <ImagePlus size={15} /> {value ? 'Cambiar logo' : 'Subir logo'}
        </button>
        {error && <span className="acc-logo-error"><AlertCircle size={13} /> {error}</span>}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) onPick(file);
        }}
      />
    </div>
  );
}

/** Aviso bajo el campo: qué falta (después de tocarlo) o que está correcto. */
function Aviso({ error, ok }) {
  if (error) return <small className="auth-field-error"><AlertCircle size={13} /> {error}</small>;
  if (ok) return <small className="auth-field-success"><Check size={13} /> {ok}</small>;
  return null;
}

/** Una línea legible para el modo consulta. */
function hoursSummary(record, hours) {
  const parts = [];
  if (record?.atiende24Horas) {
    const servicios = record.servicios24Horas?.length ? ` (${record.servicios24Horas.join(', ')})` : '';
    parts.push(`Urgencias 24/7${servicios}`);
  }
  if (!record?.atiende24Horas || record?.tieneHorarioNormal !== false) {
    parts.push(hours.horario ? getAgendaSummaryText(hours.horario) : 'Horario normal sin registrar');
  }
  return parts.join(' · ');
}

/**
 * Acreditación del servicio automotriz: expediente legal INDEPENDIENTE de los
 * documentos de la tienda. Aunque la cuenta ya sea vendedora y tenga su tienda
 * validada, para publicar servicios debe subir de nuevo estos tres documentos,
 * porque la revisión la hace otro equipo y sobre otro registro del backend
 * (`/automotive-services/me`).
 */
/** Documento del expediente: la misma pieza del logo de arriba, con el nombre del archivo elegido. */
function DocumentField({ label, file, received, onPick }) {
  const inputRef = useRef(null);
  const hasDocument = Boolean(file || received);
  return (
    <div className="acc-logo-field" style={{ marginBottom: '10px' }}>
      <span className="acc-logo-preview">{file ? <CheckCircle2 size={24} color="#059669" /> : <UploadCloud size={24} />}</span>
      <div className="acc-logo-copy">
        <strong>{label} *</strong>
        <span>
          {file
            ? file.name
            : received
              ? `Ya recibido: ${received}. Adjunta otro solo si te pidieron reemplazarlo.`
              : 'PDF o imagen, legible.'}
        </span>
        <button type="button" className="btn-auth-secondary acc-logo-btn" onClick={() => inputRef.current?.click()}>
          <UploadCloud size={15} /> {hasDocument ? 'Cambiar documento' : 'Subir documento'}
        </button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,image/*"
        hidden
        aria-label={label}
        onChange={(e) => { onPick(e.target.files?.[0] || null); e.target.value = ''; }}
      />
    </div>
  );
}

export default function AutomotiveServiceAccreditation({ user, embedded = false, onSaved }) {
  const conPlan = useParametro('taller.plan.activo', false);
  const [pasoPlan, setPasoPlan] = useState(null);
  const [record, setRecord] = useState(null);
  const [form, setForm] = useState({
    ...EMPTY_FORM,
    responsable: user?.userName || user?.nombre || '',
    telefono: normalizeChileanPhone(user?.phone || user?.telefono),
  });
  const [files, setFiles] = useState(EMPTY_FILES);
  const [regiones, setRegiones] = useState([]);
  const [comunas, setComunas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Logo de la empresa. Se puede cargar antes de enviar el expediente y también
  // cambiar cuando ya está APROBADO (ahí el formulario queda en modo consulta).
  const [logoUrl, setLogoUrl] = useState('');
  // Telefono publicado: editable aunque el expediente este aprobado (paridad con la app).
  const [phoneEditing, setPhoneEditing] = useState(false);
  const [phoneDraft, setPhoneDraft] = useState('');
  const [phoneSaving, setPhoneSaving] = useState(false);
  const [phoneError, setPhoneError] = useState('');
  const [logoBusy, setLogoBusy] = useState(false);
  const [logoError, setLogoError] = useState('');
  // Horario de atención y 24/7: viaja con el expediente y, ya enviado, se cambia
  // por separado (PATCH /me/horario), igual que el teléfono y el logo.
  const [hours, setHours] = useState(EMPTY_WORKSHOP_HOURS);
  const [hoursEditing, setHoursEditing] = useState(false);
  const [hoursSaving, setHoursSaving] = useState(false);
  const [hoursError, setHoursError] = useState('');

  useEffect(() => {
    // Sin expediente presentado el getter devuelve null, y el formulario se
    // abre en blanco.
    getAutomotiveServiceAccreditationApi()
      .then(async (data) => {
        setRecord(data || null);
        if (data?.logoUrl) setLogoUrl(resolveMediaUrl(data.logoUrl) || data.logoUrl);
        // Al corregir o reenviar se parte de lo ya enviado: antes el formulario
        // volvía en blanco y había que reescribir datos que estaban bien.
        if (data?.estado) setForm((current) => formFromRecord(data, current));
        if (data?.submittedAt) {
          const configs = await getAgendaConfigs().catch(() => []);
          setHours(hoursFromRecord(data, configs.find((config) => config.id === PRINCIPAL_AGENDA_ID) || null));
        }
      })
      .catch((err) => setError(err.message || 'No se pudo cargar tu acreditación.'))
      .finally(() => setLoading(false));

    getPaisesApi()
      .then((data) => {
        const lista = Array.isArray(data) ? data : [];
        const chile = lista.find((pais) => /chile/i.test(pais.nombre)) || lista[0];
        return chile ? getRegionesApi(chile.id) : [];
      })
      .then((data) => setRegiones(Array.isArray(data) ? data : []))
      .catch(() => setRegiones([]));
  }, []);

  useEffect(() => {
    if (!form.regionId) { setComunas([]); return; }
    getComunasApi(form.regionId)
      .then((data) => setComunas(Array.isArray(data) ? data : []))
      .catch(() => setComunas([]));
  }, [form.regionId]);

  const estado = record?.estado || 'SIN_SOLICITUD';
  const editable = EDITABLE_STATES.includes(estado);
  const isApproved = estado === 'APROBADO';

  const handleChange = (key, value) => setForm((current) => ({ ...current, [key]: limpiarCampo(key, value) }));

  const handleRegionChange = (regionId) => setForm((current) => ({ ...current, regionId, comunaId: '' }));

  // Al elegir una dirección sugerida se completan región y comuna. La comuna queda
  // pendiente hasta que cargue la lista de la región elegida.
  const pendingComunaRef = useRef('');
  const handleAddressLocation = ({ comuna, region }) => {
    const objetivo = normalizarNombreGeografico(region);
    const regionMatch = region
      ? regiones.find((r) => {
        const nombre = normalizarNombreGeografico(r.nombre);
        return nombre === objetivo || nombre.includes(objetivo) || objetivo.includes(nombre);
      })
      : null;
    if (comuna) pendingComunaRef.current = comuna;
    if (regionMatch && String(regionMatch.id) !== String(form.regionId)) handleRegionChange(String(regionMatch.id));
  };
  useEffect(() => {
    const pendiente = pendingComunaRef.current;
    if (!pendiente || comunas.length === 0) return;
    const objetivo = normalizarNombreGeografico(pendiente);
    const comunaMatch = comunas.find((c) => normalizarNombreGeografico(c.nombre) === objetivo)
      || comunas.find((c) => normalizarNombreGeografico(c.nombre).includes(objetivo));
    if (!comunaMatch) return;
    pendingComunaRef.current = '';
    setForm((current) => ({ ...current, comunaId: String(comunaMatch.id) }));
  }, [comunas]);

  // Validación reactiva, como en el registro: un campo vacío solo avisa después de tocarlo.
  const [tocados, setTocados] = useState({});
  const tocar = (campo) => () => setTocados((current) => ({ ...current, [campo]: true }));
  const problemas = problemasCampos(form, isValidRut(form.rutNegocio));
  const aviso = (campo) => (tocados[campo] || String(form[campo]).trim() ? problemas[campo] : null);
  const estadoCampo = (campo) => (aviso(campo) ? 'has-error' : problemas[campo] ? '' : 'has-success');
  const faltaDocumento = REQUIRED_DOCS.find((doc) => !files[doc.key] && !record?.[doc.recordField]);
  const falta = Object.values(problemas).find(Boolean)
    || (workshopHoursMissing(hours).length ? `Horario de atención: indica ${workshopHoursMissing(hours).join(', ')}.` : null)
    || (faltaDocumento ? `Adjunta: ${faltaDocumento.label}.` : null);

  const regionNombre = regiones.find((r) => String(r.id) === String(form.regionId))?.nombre;
  const comunaNombre = comunas.find((c) => String(c.id) === String(form.comunaId))?.nombre;

  // Acepta PDF o imagen, con tope de 10 MB. Antes no comprobaba nada y el archivo se
  // adjuntaba tal cual, de modo que el fallo por tamano aparecia recien al enviar todo
  // el expediente, con los demas documentos ya subidos.
  const handleFileChange = (key, file) => {
    const problema = validateUpload(file, {
      maxBytes: FILE_LIMITS.DOCUMENT, accept: 'image-or-pdf', label: 'El documento',
    });
    if (problema) {
      setError(problema);
      return;
    }
    setError('');
    setFiles((current) => ({ ...current, [key]: file }));
  };

  // Sube la imagen y deja la URL en estado. Cuando el expediente ya está
  // aprobado, además persiste el cambio de inmediato con el PATCH dedicado.
  const handleLogoPick = async (file) => {
    const problemaLogo = validateUpload(file, { maxBytes: FILE_LIMITS.IMAGE, accept: 'image', label: 'El logo' });
    if (problemaLogo) {
      setLogoError(problemaLogo);
      return;
    }
    setLogoBusy(true);
    setLogoError('');
    try {
      const [url] = await uploadTallerPhotos([file]);
      if (!url) throw new Error('No se pudo procesar la imagen.');
      setLogoUrl(url);
      if (!editable) {
        const saved = await updateAutomotiveServiceLogoApi(url);
        setRecord(saved || record);
        onSaved?.(saved || record);
      }
    } catch (err) {
      setLogoError(err.message || 'No se pudo subir el logo.');
    } finally {
      setLogoBusy(false);
    }
  };

  const cerrarPasoPlan = () => {
    onSaved?.(pasoPlan?.saved ?? null);
    setPasoPlan(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!isValidRut(form.rutNegocio)) {
      setError('El RUT del negocio no es válido.');
      return;
    }
    if (!form.giro.trim()) {
      setError('Indica el giro del negocio.');
      return;
    }
    if (!form.direccion.trim() || !/\d/.test(form.direccion)) {
      setError('Indica la dirección del taller con calle y número.');
      return;
    }
    if (form.telefono.length !== 9) {
      setError('Ingresa un teléfono chileno de 9 dígitos.');
      return;
    }
    const faltaHorario = workshopHoursMissing(hours);
    if (faltaHorario.length > 0) {
      setError(`Horario de atención: indica ${faltaHorario.join(', ')}.`);
      return;
    }
    // Un documento ya recibido cuenta como adjunto: al corregir solo se
    // reemplaza el observado y el backend conserva los demás.
    const faltante = REQUIRED_DOCS.find((doc) => !files[doc.key] && !record?.[doc.recordField]);
    if (faltante) {
      setError(`Adjunta el documento "${faltante.label}" antes de enviar.`);
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const saved = await submitAutomotiveServiceAccreditationApi({
        ...form,
        logoUrl: logoUrl || null,
        referido: form.referido.trim().toUpperCase(),
        rutNegocio: formatRut(form.rutNegocio),
        regionId: Number(form.regionId),
        comunaId: Number(form.comunaId),
        ...toWorkshopHoursPayload(hours),
      }, files);
      setRecord(saved || null);
      setFiles(EMPTY_FILES);
      setSuccess('Expediente enviado. Te avisaremos cuando sea revisado.');
      if (conPlan) setPasoPlan({ saved: saved || null });
      else onSaved?.(saved || null);
    } catch (err) {
      setError(err.message || 'No se pudo enviar la acreditación.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveHours = async () => {
    const faltaHorario = workshopHoursMissing(hours);
    if (faltaHorario.length > 0) {
      setHoursError(`Indica ${faltaHorario.join(', ')}.`);
      return;
    }
    setHoursSaving(true);
    setHoursError('');
    try {
      const saved = await updateAutomotiveServiceHoursApi(toWorkshopHoursPayload(hours));
      if (saved) setRecord(saved);
      setHoursEditing(false);
      setSuccess('Horario y urgencias actualizados.');
      onSaved?.(saved || record);
    } catch (err) {
      setHoursError(err.message || 'No se pudo guardar el horario.');
    } finally {
      setHoursSaving(false);
    }
  };

  if (loading) {
    const spinner = (
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#64748b' }}>
        <Loader2 size={18} className="spin-icon" /> Cargando acreditación...
      </div>
    );
    return embedded ? spinner : <div className="profile-panel">{spinner}</div>;
  }

  const Wrapper = embedded ? React.Fragment : 'div';
  const wrapperProps = embedded ? {} : { className: 'profile-panel' };

  return (
    <Wrapper {...wrapperProps}>
      {pasoPlan && (
        <PlanPopup titulo="Último paso: elige tu plan" ancho onCerrar={cerrarPasoPlan}>
          <ElegirPlanPaso perfil="TALLER" saltarSiElegido onListo={cerrarPasoPlan} />
        </PlanPopup>
      )}
      {!embedded && (
        <div className="profile-panel-header-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <ShieldCheck size={26} style={{ color: '#0066ff' }} />
            <div>
              <h3 className="profile-panel-title" style={{ margin: 0 }}>Acreditar servicio automotriz</h3>
              <p style={{ margin: '2px 0 0', fontSize: '0.85rem', color: '#64748b' }}>
                Nuestro equipo revisa tus documentos antes de publicar tu taller.
              </p>
            </div>
          </div>
        </div>
      )}

      {record && (
        <div style={{ margin: '18px 0', padding: '14px', borderRadius: '10px', background: '#eff6ff', border: '1px solid #cfe0fb' }}>
          <strong style={{ color: '#0052cc' }}>Estado: {ESTADO_LABEL[estado] || estado}</strong>
          {record.notasRevision && (
            <p style={{ margin: '6px 0 0', fontSize: '13px', color: '#334155' }}>{record.notasRevision}</p>
          )}
          {record.captadorAlias && (
            <p style={{ margin: '6px 0 0', fontSize: '12.5px', color: '#64748b' }}>Referido por @{record.captadorAlias}</p>
          )}
          {conPlan && !pasoPlan && (estado === 'PENDIENTE' || estado === 'POR_CORREGIR') && <PlanElegidoTaller />}
        </div>
      )}

      {error && <div className="auth-alert alert-error" style={{ margin: '12px 0' }}><AlertCircle size={16} /><span>{error}</span></div>}
      {success && <div className="auth-alert alert-success" style={{ margin: '12px 0' }}><Check size={16} /><span>{success}</span></div>}

      {isApproved && (
        <>
          <p style={{ marginTop: '16px', fontSize: '13.5px', fontWeight: 700, color: '#166534' }}>
            Tu servicio está aprobado: completa tu perfil para aparecer en el buscador de talleres.
          </p>
          <div className="form-group" style={{ marginTop: '14px' }}>
            <label>Teléfono publicado en tu perfil</label>
            {phoneEditing ? (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={phoneDraft}
                  onChange={(e) => { setPhoneDraft(normalizeChileanPhone(e.target.value)); setPhoneError(''); }}
                  placeholder="912345678"
                  maxLength={9}
                  style={{ maxWidth: '180px' }}
                />
                <button
                  type="button"
                  className="btn-auth-primary"
                  style={{ width: 'auto' }}
                  disabled={phoneSaving}
                  onClick={async () => {
                    if (phoneDraft.length !== 9) {
                      setPhoneError('Ingresa un celular de 9 dígitos (ej. 912345678).');
                      return;
                    }
                    setPhoneSaving(true);
                    setPhoneError('');
                    try {
                      const saved = await updateAutomotiveServicePhoneApi(phoneDraft);
                      if (saved) setRecord(saved);
                      setPhoneEditing(false);
                      setSuccess('Teléfono actualizado.');
                    } catch (err) {
                      setPhoneError(err.message || 'No se pudo guardar el teléfono.');
                    } finally {
                      setPhoneSaving(false);
                    }
                  }}
                >
                  {phoneSaving ? <Loader2 size={15} className="spin-icon" /> : <Check size={15} />} Guardar
                </button>
                <button type="button" className="btn-auth-secondary" style={{ width: 'auto' }} disabled={phoneSaving} onClick={() => { setPhoneEditing(false); setPhoneError(''); }}>
                  Cancelar
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                <strong>{record?.telefono || 'Sin teléfono'}</strong>
                <button
                  type="button"
                  className="btn-auth-secondary"
                  style={{ width: 'auto', padding: '6px 12px' }}
                  onClick={() => { setPhoneDraft(normalizeChileanPhone(record?.telefono || '')); setPhoneEditing(true); }}
                >
                  Cambiar
                </button>
              </div>
            )}
            {phoneError && <small className="field-error-text">{phoneError}</small>}
          </div>
          {/* El logo se puede cambiar aunque el expediente esté cerrado. */}
          <LogoPicker
            value={logoUrl}
            onPick={handleLogoPick}
            busy={logoBusy}
            error={logoError}
            caption="Este logo aparece en tu perfil de taller. Puedes cambiarlo cuando quieras."
          />
        </>
      )}

      {/* Horario y urgencias: editable con el expediente en revisión o aprobado. Sin `.form-group`: sus reglas de label deforman las casillas del editor. */}
      {!editable && record && (
        <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <strong style={{ fontSize: '12.5px', fontWeight: 700, color: '#334155' }}>Horario y urgencias</strong>
          {hoursEditing ? (
            <>
              <WorkshopHoursSection value={hours} onChange={setHours} disabled={hoursSaving} idPrefix="acc-hours-edit" />
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '12px' }}>
                <button type="button" className="btn-auth-primary" style={{ width: 'auto' }} disabled={hoursSaving} onClick={handleSaveHours}>
                  {hoursSaving ? <Loader2 size={15} className="spin-icon" /> : <Check size={15} />} Guardar horario
                </button>
                <button type="button" className="btn-auth-secondary" style={{ width: 'auto' }} disabled={hoursSaving} onClick={() => { setHoursEditing(false); setHoursError(''); }}>
                  Cancelar
                </button>
              </div>
            </>
          ) : (
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
              <strong style={{ fontSize: '13.5px' }}>{hoursSummary(record, hours)}</strong>
              <button
                type="button"
                className="btn-auth-secondary"
                style={{ width: 'auto', padding: '6px 12px' }}
                onClick={() => setHoursEditing(true)}
              >
                Cambiar
              </button>
            </div>
          )}
          {hoursError && <small className="field-error-text">{hoursError}</small>}
        </div>
      )}

      {editable && (
        <form onSubmit={handleSubmit} className="acc-form">
          <fieldset className="taller-reg-section">
          <div className="taller-reg-section-head">
            <span className="taller-reg-section-number">1</span>
            <div><h3>Datos del negocio</h3><small>Así te verán los conductores.</small></div>
          </div>
          {/* El logo va al inicio: es lo primero que verá el cliente en el buscador. */}
          <LogoPicker
            value={logoUrl}
            onPick={handleLogoPick}
            busy={logoBusy}
            error={logoError}
          />

          <div className="form-grid-2">
            <div className="form-group">
              <label>Nombre del negocio</label>
              <input
                type="text"
                value={form.nombreNegocio}
                onChange={(e) => handleChange('nombreNegocio', e.target.value)}
                onBlur={tocar('nombreNegocio')}
                className={estadoCampo('nombreNegocio')}
                maxLength={LIMITES.nombreNegocio}
                placeholder="Taller Los Robles"
                required
              />
              <Aviso error={aviso('nombreNegocio')} />
            </div>
            <div className="form-group">
              <label>RUT del negocio</label>
              <input
                type="text"
                value={form.rutNegocio}
                onChange={(e) => handleChange('rutNegocio', formatRut(e.target.value))}
                onBlur={tocar('rutNegocio')}
                className={estadoCampo('rutNegocio')}
                maxLength={12}
                placeholder="76.123.456-7"
                required
              />
              <Aviso error={aviso('rutNegocio')} ok={!problemas.rutNegocio && 'RUT válido'} />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label>Giro *</label>
              <input
                type="text"
                value={form.giro}
                onChange={(e) => handleChange('giro', e.target.value)}
                onBlur={tocar('giro')}
                className={estadoCampo('giro')}
                maxLength={LIMITES.giro}
                placeholder="Servicio técnico automotriz"
              />
              <Aviso error={aviso('giro')} />
            </div>
            <div className="form-group">
              <label>Responsable</label>
              <input
                type="text"
                value={form.responsable}
                onChange={(e) => handleChange('responsable', e.target.value)}
                onBlur={tocar('responsable')}
                className={estadoCampo('responsable')}
                maxLength={LIMITES.responsable}
                required
              />
              <Aviso error={aviso('responsable')} />
            </div>
          </div>

          </fieldset>

          <fieldset className="taller-reg-section">
          <div className="taller-reg-section-head">
            <span className="taller-reg-section-number">2</span>
            <div><h3>Ubicación y contacto</h3><small>Dónde atiendes y cómo te ubican.</small></div>
          </div>
          <div className="form-grid-2">
            <div className="form-group">
              <label>Región</label>
              <select value={form.regionId} onChange={(e) => handleRegionChange(e.target.value)} onBlur={tocar('regionId')} className={estadoCampo('regionId')} required>
                <option value="">Selecciona una región</option>
                {regiones.map((region) => <option key={region.id} value={region.id}>{region.nombre}</option>)}
              </select>
              <Aviso error={aviso('regionId')} />
            </div>
            <div className="form-group">
              <label>Comuna</label>
              <select
                value={form.comunaId}
                onChange={(e) => handleChange('comunaId', e.target.value)}
                onBlur={tocar('comunaId')}
                className={estadoCampo('comunaId')}
                disabled={!form.regionId}
                required
              >
                <option value="">Selecciona una comuna</option>
                {comunas.map((comuna) => <option key={comuna.id} value={comuna.id}>{comuna.nombre}</option>)}
              </select>
              <Aviso error={aviso('comunaId')} />
            </div>
          </div>

          <div className="form-group">
            <label>Dirección *</label>
            <div className={`taller-register-address ${estadoCampo('direccion')}`} onBlur={tocar('direccion')}>
              <AddressAutocompleteInput
                value={form.direccion}
                onChange={(valor) => handleChange('direccion', valor)}
                onSelectLocation={handleAddressLocation}
                comuna={comunaNombre}
                region={regionNombre}
                placeholder="Av. Italia 1234"
                maxLength={LIMITES.direccion}
              />
            </div>
            <Aviso error={aviso('direccion')} />
          </div>

          <div className="form-grid-2">
          <div className="form-group">
            <label htmlFor="automotive-service-phone">Teléfono de contacto</label>
            <div className="phone-field">
              <span className="phone-prefix" aria-label="Chile">🇨🇱 +56</span>
              <input
                id="automotive-service-phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                value={form.telefono}
                onChange={(e) => handleChange('telefono', normalizeChileanPhone(e.target.value))}
                onBlur={tocar('telefono')}
                className={estadoCampo('telefono')}
                placeholder="9 1234 5678"
                maxLength={9}
                required
              />
            </div>
            {aviso('telefono')
              ? <Aviso error={aviso('telefono')} />
              : <small>Ingresa los 9 dígitos, sin el prefijo +56.</small>}
          </div>

          <div className="form-group">
            <label>Código de referido (opcional)</label>
            <input
              type="text"
              value={form.referido}
              onChange={(e) => handleChange('referido', e.target.value.toUpperCase())}
              placeholder="Ej: RT-CAPTADOR-00001"
              maxLength={LIMITES.referido}
              autoComplete="off"
            />
          </div>
          </div>
          </fieldset>

          <fieldset className="taller-reg-section">
          <div className="taller-reg-section-head">
            <span className="taller-reg-section-number">3</span>
            <div><h3>Horario de atención</h3><small>Cuándo recibes a tus clientes.</small></div>
          </div>
          <WorkshopHoursSection value={hours} onChange={setHours} disabled={saving} idPrefix="acc-hours" />
          </fieldset>

          <fieldset className="taller-reg-section">
          <div className="taller-reg-section-head">
            <span className="taller-reg-section-number">4</span>
            <div><h3>Documentos</h3><small>PDF o imagen, legibles.</small></div>
          </div>
          {REQUIRED_DOCS.map((doc) => (
            <DocumentField
              key={doc.key}
              label={doc.label}
              file={files[doc.key]}
              received={record?.[doc.recordField]}
              onPick={(file) => handleFileChange(doc.key, file)}
            />
          ))}
          </fieldset>

          {falta && <div className="auth-validation-summary"><span><AlertCircle size={13} /> {falta}</span></div>}

          <div className="profile-data-form-actions" style={{ marginTop: '10px' }}>
            <button type="submit" className="btn-auth-primary" disabled={saving || Boolean(falta)} style={{ width: 'auto' }}>
              {saving ? <Loader2 size={16} className="spin-icon" /> : <ShieldCheck size={16} />}
              {saving ? 'Enviando...' : 'Enviar expediente a validación'}
            </button>
          </div>
        </form>
      )}
    </Wrapper>
  );
}
