import React, { useState } from 'react';
import { AlertCircle, Landmark, Loader2, Save } from 'lucide-react';
import { updateSellerBankAccountApi } from '../../services/api';
import { findBankByCode, useBanks } from '../../data/banks';
import { formatRut, isValidRut } from '../../services/adapters';
import { Aviso, HojaVista } from '../vista';
import { ACCOUNT_TYPES, formatAccountNumber } from './formato';

/** Un campo del formulario con su error debajo. */
function Campo({ etiqueta, error, ayuda, children }) {
  return (
    <label className="vp-campo">
      <span>{etiqueta}</span>
      {children}
      {error ? <small className="is-mal" role="alert">{error}</small> : ayuda && <small>{ayuda}</small>}
    </label>
  );
}

/** La cuenta donde se depositan los retiros. Se abre desde «Retirar dinero» y desde Configuración. */
export function BankAccountModal({ sellerId, initialAccount, fallbackEmail, onClose, onSaved }) {
  // Bancos de la lista `BANCO` del mantenedor; sin bootstrap, los de siempre.
  const banks = useBanks();
  const [form, setForm] = useState(() => ({
    bankCode: initialAccount?.bankCode ? String(initialAccount.bankCode) : '',
    holderName: initialAccount?.bankAccountHolderName || '',
    rut: formatRut(initialAccount?.bankAccountRut || ''),
    accountType: initialAccount?.bankAccountType || '',
    accountNumber: formatAccountNumber(initialAccount?.bankAccountNumber || '').replace('No registrado', ''),
    notificationEmail: initialAccount?.bankAccountNotificationEmail || fallbackEmail || '',
    aliasType: initialAccount?.bankAccountRegistrationType === 'ALIAS' ? 'RUT' : '',
    aliasValue: initialAccount?.bankAccountAliasValue || '',
  }));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const selectedBank = findBankByCode(form.bankCode);
  // Un banco que el dueno oculto en el mantenedor sigue en la lista si es el de la cuenta guardada.
  const bankOptions = !form.bankCode || banks.some((bank) => String(bank.code) === String(form.bankCode))
    ? banks
    : [selectedBank, ...banks].filter(Boolean);

  const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    // H16: se limpian solo espacios, puntos y guiones. Antes `\D` borraba tambien las letras y
    // "12AB5678" se enviaba como "125678": otra cuenta. El backend valida lo mismo.
    const accountDigits = form.accountNumber.replace(/[\s.-]/g, '');
    const rutClean = form.rut.replace(/[^0-9kK]/g, '').toUpperCase();
    const nextErrors = {};
    if (!selectedBank) nextErrors.bankCode = 'Selecciona el banco de tu cuenta.';
    if (!form.holderName.trim()) nextErrors.holderName = 'Ingresa el nombre del titular.';
    if (!isValidRut(form.rut)) nextErrors.rut = 'Ingresa un RUT válido.';
    if (!form.accountType) nextErrors.accountType = 'Selecciona el tipo de cuenta.';
    if (!/^\d{6,20}$/.test(accountDigits)) nextErrors.accountNumber = 'El número de cuenta debe tener solo dígitos (6 a 20), sin letras.';
    if (form.notificationEmail && !/^\S+@\S+\.\S+$/.test(form.notificationEmail.trim())) nextErrors.notificationEmail = 'Ingresa un email válido.';
    if (selectedBank?.requiresAlias && (!form.aliasType || !form.aliasValue.trim())) nextErrors.aliasValue = `${selectedBank.label} requiere un alias registrado.`;
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length || !selectedBank) return;

    const payload = {
      bankName: selectedBank.label,
      bankCode: selectedBank.code,
      bankAccountHolderName: form.holderName.trim(),
      bankAccountRut: formatRut(form.rut),
      bankAccountRutNumero: rutClean.slice(0, -1),
      bankAccountRutDv: rutClean.slice(-1),
      bankAccountType: form.accountType,
      bankAccountNumber: accountDigits,
      bankAccountRegistrationType: selectedBank.requiresAlias ? 'ALIAS' : 'CUENTA_BANCARIA',
      bankAccountAliasValue: selectedBank.requiresAlias ? form.aliasValue.trim() : null,
      bankAccountNotificationEmail: form.notificationEmail.trim() || null,
    };
    setSaving(true);
    try {
      await updateSellerBankAccountApi(sellerId, payload);
      onSaved(payload);
    } catch (error) {
      setErrors({ submit: error.message || 'No se pudieron guardar los datos bancarios.' });
    } finally {
      setSaving(false);
    }
  };

  const campo = (field) => ({ value: form[field], onChange: (event) => update(field, event.target.value), 'aria-invalid': Boolean(errors[field]) });

  return (
    <HojaVista
      titulo="Datos bancarios"
      bajada="Estos datos se usan para procesar tus retiros de dinero."
      icono={<span className="vd-icono"><Landmark size={22} aria-hidden="true" /></span>}
      fijo={saving}
      onCerrar={onClose}
      pie={(
        <>
          <button type="button" className="vp-boton is-suave" onClick={onClose} disabled={saving}>Cancelar</button>
          <button type="submit" form="vd-cuenta" className="vp-boton" disabled={saving}>
            {saving ? <Loader2 size={17} className="spin-icon" aria-hidden="true" /> : <Save size={17} aria-hidden="true" />} {saving ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </>
      )}
    >
      <form id="vd-cuenta" className="vd-formulario" onSubmit={handleSubmit} noValidate>
        {errors.submit && <Aviso tono="rojo" icono={AlertCircle}>{errors.submit}</Aviso>}
        <Campo etiqueta="Banco" error={errors.bankCode}>
          <select {...campo('bankCode')}>
            <option value="">Selecciona tu banco</option>
            {bankOptions.map((bank) => <option key={bank.code} value={bank.code}>{bank.label}</option>)}
          </select>
        </Campo>
        <div className="vp-campos">
          <Campo etiqueta="Nombre del titular" error={errors.holderName}><input {...campo('holderName')} placeholder="Nombre del titular" autoComplete="off" /></Campo>
          <Campo etiqueta="RUT" error={errors.rut}><input {...campo('rut')} onChange={(event) => update('rut', formatRut(event.target.value))} placeholder="12.345.678-9" autoComplete="off" /></Campo>
          <Campo etiqueta="Tipo de cuenta" error={errors.accountType}>
            <select {...campo('accountType')}>
              <option value="">Selecciona el tipo</option>
              {ACCOUNT_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
            </select>
          </Campo>
          <Campo etiqueta="Número de cuenta" error={errors.accountNumber}>
            <input {...campo('accountNumber')} inputMode="numeric" onChange={(event) => update('accountNumber', formatAccountNumber(event.target.value).replace('No registrado', ''))} placeholder="1234567890" autoComplete="off" />
          </Campo>
          {selectedBank?.requiresAlias && (
            <>
              <Campo etiqueta="¿Cómo tienes inscrita tu cuenta?">
                <select {...campo('aliasType')}>
                  <option value="">Selecciona una opción</option>
                  <option value="RUT">RUT</option>
                  <option value="EMAIL">Email</option>
                  <option value="TELEFONO">Teléfono</option>
                </select>
              </Campo>
              <Campo etiqueta="El dato con que la inscribiste" error={errors.aliasValue}><input {...campo('aliasValue')} placeholder="RUT, email o teléfono registrado" /></Campo>
            </>
          )}
        </div>
        <Campo etiqueta="Correo para avisarte del pago (opcional)" error={errors.notificationEmail}><input type="email" {...campo('notificationEmail')} placeholder="correo@ejemplo.com" /></Campo>
      </form>
    </HojaVista>
  );
}
