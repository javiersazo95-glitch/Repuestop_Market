import React, { useEffect, useState } from 'react';
import {
  AlertCircle, Bell, Building2, Check, FileText, Mail, Pencil, Phone, Save, Truck, X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BuyerAddressBook from './BuyerAddressBook';
import ChangePasswordCard from './ChangePasswordCard';
import NotificationPreferencesPanel from './NotificationPreferencesPanel';
import { formatRut, isValidRut, isValidClPhone } from '../services/adapters';
import ConfirmDialog from './ConfirmDialog';

/** Deja pasar solo dígitos y, si estaba al inicio, un único "+" (prefijo de país). */
function sanitizePhoneInput(rawValue) {
  const value = String(rawValue || '');
  const hasLeadingPlus = value.trimStart().startsWith('+');
  const digits = value.replace(/\D/g, '');
  return (hasLeadingPlus ? '+' : '') + digits;
}

/** «Mis Datos y Perfil» del comprador en escritorio. La tienda usa `MiTiendaPersonalizar` y el taller, `MiTallerEstudio`. */
export default function ProfileAccountDataPanel({ user }) {
  const { updateProfile } = useAuth();

  const [isEditing, setIsEditing] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);
  const [formErrors, setFormErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const [nameDraft, setNameDraft] = useState(user?.userName || user?.nombre || '');
  const [phoneDraft, setPhoneDraft] = useState(user?.phone || user?.telefono || '');
  const [taxIdDraft, setTaxIdDraft] = useState(user?.facturaRut || user?.taxId || '');
  const [facturaRazonSocialDraft, setFacturaRazonSocialDraft] = useState(user?.facturaRazonSocial || '');
  const [facturaGiroDraft, setFacturaGiroDraft] = useState(user?.facturaGiro || '');

  const startEditing = () => {
    setIsEditing(true);
    setSaveStatus(null);
    setFormErrors({});
    setNameDraft(user?.userName || user?.nombre || '');
    setPhoneDraft(user?.phone || user?.telefono || '');
    setTaxIdDraft(user?.facturaRut || user?.taxId || '');
    setFacturaRazonSocialDraft(user?.facturaRazonSocial || '');
    setFacturaGiroDraft(user?.facturaGiro || '');
  };

  useEffect(() => {
    if (!isEditing) {
      setNameDraft(user?.userName || user?.nombre || '');
      setPhoneDraft(user?.phone || user?.telefono || '');
      setTaxIdDraft(user?.facturaRut || user?.taxId || '');
      setFacturaRazonSocialDraft(user?.facturaRazonSocial || '');
      setFacturaGiroDraft(user?.facturaGiro || '');
    }
  }, [user, isEditing]);

  // Validación reactiva en vivo para feedback inmediato
  const cleanRut = String(taxIdDraft || '').replace(/[^0-9kK]/g, '').toUpperCase();
  const isRutEmpty = cleanRut.length === 0;
  const isRutValid = isRutEmpty || isValidRut(taxIdDraft);
  const isRutInvalid = !isRutEmpty && !isValidRut(taxIdDraft);

  const isNameValid = nameDraft.trim().length >= 2;
  const isPhoneValid = !phoneDraft.trim() || isValidClPhone(phoneDraft);
  const isProfileFormValid = isNameValid && isPhoneValid && isRutValid;

  // Mismas reglas que ya existen en el resto de la app: el chequeo de dígito
  // verificador del RUT es el que usa Retirar dinero (src/services/adapters.js),
  // y el celular sigue el formato chileno estándar (9 + 8 dígitos).
  const validateProfileForm = () => {
    const errors = {};

    if (!isNameValid) {
      errors.name = 'Ingresa un nombre válido.';
    }

    if (!isPhoneValid) {
      errors.phone = 'Ingresa un celular chileno válido, ej: +56 9 1234 5678.';
    }

    if (isRutInvalid) {
      errors.taxId = cleanRut.length < 8
        ? 'RUT incompleto (ingresa al menos 8 caracteres con dígito verificador).'
        : 'El RUT ingresado no es válido (revisa el dígito verificador).';
    }

    return errors;
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();

    const validationErrors = validateProfileForm();
    setFormErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      setSaveStatus({ type: 'error', message: 'Revisa los campos marcados antes de guardar.' });
      return;
    }

    setIsSaving(true);
    setSaveStatus(null);

    const payload = {
      userName: nameDraft.trim(),
      phone: phoneDraft.trim(),
    };

    const cleanRut = taxIdDraft.trim();
    payload.facturaRut = cleanRut;
    payload.taxId = cleanRut;
    payload.facturaRazonSocial = facturaRazonSocialDraft.trim();
    payload.facturaGiro = facturaGiroDraft.trim();

    const result = await updateProfile(payload);
    setIsSaving(false);

    if (result.success) {
      setSaveStatus({ type: 'success', message: 'Tus datos se actualizaron correctamente.' });
      setIsEditing(false);
    } else {
      setSaveStatus({ type: 'error', message: result.error || 'No se pudo actualizar la información.' });
    }
  };

  const baseTaxId = (user?.facturaRut || user?.taxId || '');
  const hasUnsavedChanges = isEditing && (
    nameDraft !== (user?.userName || user?.nombre || '')
    || phoneDraft !== (user?.phone || user?.telefono || '')
    || taxIdDraft !== baseTaxId
    || facturaRazonSocialDraft !== (user?.facturaRazonSocial || '')
    || facturaGiroDraft !== (user?.facturaGiro || '')
  );
  const discardChanges = () => {
    setIsEditing(false);
    setFormErrors({});
    setNameDraft(user?.userName || user?.nombre || '');
    setPhoneDraft(user?.phone || user?.telefono || '');
    setTaxIdDraft(baseTaxId);
    setFacturaRazonSocialDraft(user?.facturaRazonSocial || '');
    setFacturaGiroDraft(user?.facturaGiro || '');
  };

  return (
    <>
      <div className="profile-panel">
        <div className="profile-panel-header-row">
          <h2 className="profile-panel-title">
            Mis Datos y Perfil
          </h2>
          {!isEditing && (
            <button
              className="btn-edit-profile"
              onClick={startEditing}
            >
              <Pencil size={14} /> Editar Información
            </button>
          )}
        </div>

        {saveStatus && (
          <div className={`auth-alert ${saveStatus.type === 'success' ? 'alert-success' : 'alert-error'}`} style={{ margin: '0 0 16px' }}>
            {saveStatus.type === 'success' ? <Check size={16} /> : <X size={16} />}
            <span>{saveStatus.message}</span>
          </div>
        )}

        {isEditing ? (
          <form className="profile-data-form unified-profile-form" onSubmit={handleSaveProfile}>
            <div className="form-section-title">Datos Personales y de Contacto</div>
            <div className="form-grid-2">
              <div className="form-group">
                <label>
                  Nombre Completo
                  <span className="char-counter">{nameDraft.length}/80</span>
                </label>
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => {
                    setNameDraft(e.target.value);
                    if (formErrors.name) {
                      setFormErrors((prev) => {
                        const { name, ...rest } = prev;
                        return rest;
                      });
                    }
                  }}
                  maxLength={80}
                  required
                  className={
                    formErrors.name || (nameDraft.trim().length > 0 && !isNameValid)
                      ? 'input-invalid has-error'
                      : (nameDraft.trim().length >= 2)
                      ? 'has-success'
                      : ''
                  }
                />
                {nameDraft.trim().length > 0 && !isNameValid && (
                  <small className="auth-field-error">
                    <AlertCircle size={13} /> Ingresa un nombre válido (mínimo 2 caracteres).
                  </small>
                )}
                {formErrors.name && !nameDraft.trim() && (
                  <small className="auth-field-error">
                    <AlertCircle size={13} /> {formErrors.name}
                  </small>
                )}
              </div>
              <div className="form-group">
                <label>
                  Teléfono Móvil
                  <span className="char-counter">{phoneDraft.length}/20</span>
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  value={phoneDraft}
                  onChange={(e) => {
                    setPhoneDraft(sanitizePhoneInput(e.target.value));
                    if (formErrors.phone) {
                      setFormErrors((prev) => {
                        const { phone, ...rest } = prev;
                        return rest;
                      });
                    }
                  }}
                  placeholder="+56 9 1234 5678"
                  maxLength={20}
                  className={
                    formErrors.phone || (phoneDraft.trim() && !isPhoneValid)
                      ? 'input-invalid has-error'
                      : (phoneDraft.trim() && isPhoneValid)
                      ? 'has-success'
                      : ''
                  }
                />
                {phoneDraft.trim() && !isPhoneValid && (
                  <small className="auth-field-error">
                    <AlertCircle size={13} /> Ingresa un celular chileno válido (ej: +56 9 1234 5678).
                  </small>
                )}
                {phoneDraft.trim() && isPhoneValid && (
                  <small className="auth-field-success">
                    <Check size={13} /> Celular válido
                  </small>
                )}
                {!phoneDraft.trim() && (
                  <small className="form-helper-text">Solo números y, al inicio, el signo + (código de país).</small>
                )}
                {formErrors.phone && !phoneDraft.trim() && (
                  <small className="auth-field-error">
                    <AlertCircle size={13} /> {formErrors.phone}
                  </small>
                )}
              </div>
            </div>
            <div className="form-section-title" style={{ marginTop: '20px' }}>Datos para Facturación (Opcional)</div>
            <small className="form-helper-text" style={{ marginBottom: '12px', display: 'block' }}>
              Guarda estos datos para no tener que escribirlos cada vez que elijas &ldquo;Factura&rdquo; al pagar.
            </small>
            <div className="form-group">
              <label>
                RUT para Facturación
                <span className="char-counter">{taxIdDraft.length}/12</span>
              </label>
              <input
                type="text"
                value={taxIdDraft}
                onChange={(e) => {
                  setTaxIdDraft(formatRut(e.target.value));
                  if (formErrors.taxId) {
                    setFormErrors((prev) => {
                      const { taxId, ...rest } = prev;
                      return rest;
                    });
                  }
                }}
                placeholder="12.345.678-K"
                maxLength={12}
                className={
                  (formErrors.taxId || isRutInvalid)
                    ? 'input-invalid has-error'
                    : (cleanRut.length >= 8 && isValidRut(taxIdDraft))
                    ? 'has-success'
                    : ''
                }
              />
              {isRutEmpty && (
                <small className="form-helper-text">Opcional. Si lo completas, se validará el dígito verificador.</small>
              )}
              {cleanRut.length > 0 && cleanRut.length < 8 && (
                <small className="auth-field-error">
                  <AlertCircle size={13} /> RUT incompleto (ingresa al menos 8 caracteres con dígito verificador).
                </small>
              )}
              {cleanRut.length >= 8 && !isValidRut(taxIdDraft) && (
                <small className="auth-field-error">
                  <AlertCircle size={13} /> El RUT ingresado no es válido (revisa el dígito verificador).
                </small>
              )}
              {cleanRut.length >= 8 && isValidRut(taxIdDraft) && (
                <small className="auth-field-success">
                  <Check size={13} /> RUT válido
                </small>
              )}
              {formErrors.taxId && isRutEmpty && (
                <small className="auth-field-error">
                  <AlertCircle size={13} /> {formErrors.taxId}
                </small>
              )}
            </div>
            <div className="form-grid-2">
              <div className="form-group">
                <label>
                  Razón Social
                  <span className="char-counter">{facturaRazonSocialDraft.length}/180</span>
                </label>
                <input
                  type="text"
                  value={facturaRazonSocialDraft}
                  onChange={(e) => setFacturaRazonSocialDraft(e.target.value)}
                  placeholder="Ej. Comercial Repuestos SpA"
                  maxLength={180}
                />
              </div>
              <div className="form-group">
                <label>
                  Giro Comercial
                  <span className="char-counter">{facturaGiroDraft.length}/150</span>
                </label>
                <input
                  type="text"
                  value={facturaGiroDraft}
                  onChange={(e) => setFacturaGiroDraft(e.target.value)}
                  placeholder="Ej. Venta de repuestos automotrices"
                  maxLength={150}
                />
              </div>
            </div>

            {/* La libreta de direcciones se gestiona solo en la vista principal
                ("Ubicación y Logística de Despacho"): se guarda sola con sus
                propios botones, no con "Guardar Información" de este formulario,
                así que repetirla acá adentro era el mismo widget dos veces. */}

            <div className="profile-data-form-actions" style={{ marginTop: '20px' }}>
              <button
                type="button"
                className="btn-auth-secondary"
                onClick={() => {
                  // Igual que la app: si hay cambios sin guardar pregunta antes de descartarlos.
                  if (hasUnsavedChanges) { setConfirmDiscard(true); return; }
                  discardChanges();
                }}
              >
                Cancelar
              </button>
              <ConfirmDialog
                isOpen={confirmDiscard}
                title="Descartar cambios"
                message="Tienes cambios sin guardar. ¿Quieres salir igualmente?"
                confirmLabel="Descartar"
                cancelLabel="Seguir editando"
                onConfirm={() => { setConfirmDiscard(false); discardChanges(); }}
                onCancel={() => setConfirmDiscard(false)}
              />
              <button
                type="submit"
                className="btn-auth-primary"
                disabled={isSaving || !isProfileFormValid}
                style={{ width: 'auto' }}
              >
                <Save size={16} /> {isSaving ? 'Guardando...' : 'Guardar Información'}
              </button>
            </div>
          </form>
        ) : (
          <div className="store-unified-container">
            {/* La identidad (nombre, estado de verificación, tag de fundador) ya
                se muestra en el hero de portada de arriba; repetirla aquí en un
                segundo banner era información duplicada. */}

            {/* Modular Grid of Cards */}
            <div className="store-profile-unified-grid">
              {/* Card: Identidad y Contacto (fusiona los datos comerciales del
                  representante con sus datos de contacto personal) */}
              <div className="details-card-block store-section-card">
                <div className="details-card-header-row">
                  <h3 className="section-subtitle">
                    <span className="section-subtitle-icon"><Building2 size={16} /></span>
                    <span>Mis Datos</span>
                  </h3>
                </div>
                {/* Grid de 2-3 columnas en vez de una fila por dato: la tarjeta
                    ahora ocupa el ancho completo del panel, así que el espacio
                    extra se usa para mostrar los campos en pares en vez de dejar
                    un hueco en blanco al costado de una lista angosta. */}
                <div className="details-info-grid">
                  <div className="details-info-row">
                    <span className="info-label">RUT (Facturación)</span>
                    <strong className="info-value">{user?.facturaRut || user?.taxId || '—'}</strong>
                  </div>
                  <div className="details-info-row">
                    <span className="info-label">Tipo de Cuenta</span>
                    <strong className="info-value">Comprador Verificado</strong>
                  </div>
                  <div className="details-info-row">
                    <span className="info-label">Nombre Completo</span>
                    <strong className="info-value">{user?.userName || user?.nombre || '—'}</strong>
                  </div>
                  <div className="details-info-row">
                    <span className="info-label"><Mail size={13} /> Correo Electrónico</span>
                    <strong className="info-value">{user?.email || '—'}</strong>
                  </div>
                  <div className="details-info-row">
                    <span className="info-label"><Phone size={13} /> Teléfono Móvil</span>
                    <strong className="info-value">{user?.phone || user?.telefono || '—'}</strong>
                  </div>
                  <div className="details-info-row">
                    <span className="info-label"><FileText size={13} /> Razón Social (Facturación)</span>
                    <strong className="info-value">{user?.facturaRazonSocial || '—'}</strong>
                  </div>
                  <div className="details-info-row">
                    <span className="info-label"><FileText size={13} /> Giro Comercial (Facturación)</span>
                    <strong className="info-value">{user?.facturaGiro || '—'}</strong>
                  </div>
                </div>
              </div>

              <div className="details-card-block store-section-card">
                <h3 className="section-subtitle">
                  <span className="section-subtitle-icon icon-amber"><Truck size={16} /></span>
                  <span>Ubicación y Direcciones de Entrega</span>
                </h3>

                <BuyerAddressBook usuarioId={user?.userId} />
                <ChangePasswordCard user={user} isSeller={false} />
                <div className="notif-prefs-card">
                  <div className="form-section-title" style={{ marginTop: '20px' }}>
                    <Bell size={15} /> Notificaciones
                  </div>
                  <p className="notif-prefs-intro">
                    Elige cuántos avisos quieres recibir. Se guarda en tu cuenta y vale también en la app.
                  </p>
                  <NotificationPreferencesPanel />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

    </>
  );
}
