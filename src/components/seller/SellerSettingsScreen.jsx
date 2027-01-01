import React, { useCallback, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle, Bell, Building2, CarFront, CheckCircle2, Copy, CreditCard, ExternalLink, FolderOpen, Landmark, Link2,
  Loader2, Lock, Mail, MapPin, MessageCircle, MessagesSquare, PencilLine, Plus, Send, Share2, Trash2, Truck,
} from 'lucide-react';
import SocialIcon, { SOCIAL_COLORS } from '../SocialIcon';
import ShippingMethodsPicker from '../ShippingMethodsPicker';
import SpecialistBrandsManager from '../SpecialistBrandsManager';
import SellerVerificationCard from '../SellerVerificationCard';
import StoreDocumentsList, { SellerVerificationSummary } from './StoreDocumentsList';
import CertificadoCumplimientoCard from '../CertificadoCumplimientoCard';
import ChangePasswordCard from '../ChangePasswordCard';
import ConfirmDialog from '../ConfirmDialog';
import Candado from '../planes/Candado';
import BuyerAddressBook from '../BuyerAddressBook';
import NotificationPreferencesPanel from '../NotificationPreferencesPanel';
import { BankAccountModal } from '../retiros/CuentaBancaria';
import { formatAccountType, isCompleteBankAccount } from '../retiros/formato';
import { Aviso, Cargando, HojaVista, VistaPerfil } from '../vista';
import {
  getSellerBankAccountApi, updateSellerShippingMethodsApi, updateStoreSocialLinksApi,
} from '../../services/api';
import { qk } from '../../services/queryKeys';
import { SOCIAL_NETWORKS, socialLinksFromVerification, socialLinksPayload, validateSocialLinks } from '../../utils/socialLinks';
import { absoluteUrl, shareLink } from '../../utils/shareLink';
import { storePath } from '../../routes/paths';
import { buildShippingMethodsString, getShippingMethodDefs, parseShippingSelections } from '../../data/shippingMethods';
import { minimoVigente } from '../../utils/minimoDespacho';
import { useMinimoDespachoField } from '../../hooks/useMinimoDespachoField';
import { MinimoDespachoSlot, MinimoEncargoSlot } from '../MinimoDespacho';
import { yaSeAvisoDelPlan } from '../../utils/limitePlan';
import { usePermisosTienda } from '../../hooks/usePermisosTienda';
import { useMinimoEncargoField } from '../../hooks/useMinimoEncargoField';
import { SELLER_SETTINGS } from '../../data/sellerSettings';
// Los ajustes de direcciones, avisos y clave (ec-) son los mismos de «Mis datos y perfil».
import '../../styles/estudio-cuenta.css';
import '../../styles/vista-dinero.css';

/**
 * Pantallas de «Configuración» del vendedor, una por acceso del menú Más, igual que la app
 * (`app/(seller)/tienda-redes.tsx`, `tienda-documentos`, `tienda-envios`, `tienda-bancarios`, `tienda-marcas` y
 * `change-password`): título, bajada y solo lo de esa sección, que se guarda ahí mismo.
 */

function Notice({ notice }) {
  if (!notice) return null;
  const listo = notice.type === 'success';
  return <div role="status"><Aviso tono={listo ? 'verde' : 'rojo'} icono={listo ? CheckCircle2 : AlertCircle}>{notice.message}</Aviso></div>;
}

const SHARE_CHANNELS = [
  { key: 'whatsapp', label: 'WhatsApp', color: '#25D366', icon: MessageCircle, url: (_link, message) => `https://wa.me/?text=${encodeURIComponent(message)}` },
  { key: 'facebook', label: 'Facebook', color: '#1877F2', network: 'facebookUrl', url: (link) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}` },
  { key: 'messenger', label: 'Messenger', color: '#0084FF', icon: MessagesSquare, url: (link) => `fb-messenger://share?link=${encodeURIComponent(link)}` },
  { key: 'telegram', label: 'Telegram', color: '#26A5E4', icon: Send, url: (link, message) => `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(message)}` },
  { key: 'email', label: 'Correo', color: '#EA4335', icon: Mail, url: (_link, message) => `mailto:?subject=${encodeURIComponent('Mi tienda en RepuesTop')}&body=${encodeURIComponent(message)}` },
];

/** Igual que `SocialLinksManager.tsx` de la app: compartir el enlace de la tienda y sus redes, editadas en una ventana. */
function SocialSection({ sellerId, storeInfo, onSaved }) {
  const [links, setLinks] = useState(() => socialLinksFromVerification(storeInfo));
  const [draft, setDraft] = useState(links);
  const [modalOpen, setModalOpen] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => { setLinks(socialLinksFromVerification(storeInfo)); }, [storeInfo]);

  const storeName = storeInfo?.storeName || '';
  const storeUrl = sellerId ? absoluteUrl(storePath({ id: sellerId, nombre: storeName })) : '';
  const shareMessage = `Mira mi tienda${storeName ? ` ${storeName}` : ''} en RepuesTop: ${storeUrl}`.trim();
  const registered = SOCIAL_NETWORKS.filter((network) => links[network.key]);

  const copyLink = async () => {
    if (!storeUrl) return;
    try { await navigator.clipboard.writeText(storeUrl); } catch { /* sin portapapeles: el enlace queda a la vista */ }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };
  const share = async () => {
    const result = await shareLink({ url: storeUrl, title: storeName || 'Mi tienda en RepuesTop', text: shareMessage });
    if (result === 'copied') { setCopied(true); setTimeout(() => setCopied(false), 2500); }
  };
  const { conCandado } = usePermisosTienda();
  const abrir = () => { setDraft({ ...links }); setErrors({}); setFormError(''); setModalOpen(true); };
  // Agregar y cambiar es editar el perfil y lo decide el plan; quitar las que ya tiene se puede siempre.
  const { candado, onClick: openModal } = conCandado('perfil.editar', abrir);
  const [porQuitar, setPorQuitar] = useState(null);
  const guardarRedes = async (nuevas) => {
    const payload = socialLinksPayload(nuevas);
    await updateStoreSocialLinksApi(sellerId, payload);
    setLinks({ ...payload, enabled: Object.values(payload).some(Boolean) });
    onSaved();
  };
  const quitar = async () => {
    setSaving(true);
    setFormError('');
    try {
      await guardarRedes({ ...links, [porQuitar.key]: '' });
    } catch (err) {
      setFormError(err?.message || 'No pudimos quitar el enlace.');
    }
    setPorQuitar(null);
    setSaving(false);
  };
  const save = async () => {
    const nextErrors = validateSocialLinks(draft);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    setSaving(true);
    setFormError('');
    try {
      await guardarRedes(draft);
      setModalOpen(false);
    } catch (err) {
      if (!yaSeAvisoDelPlan(err)) setFormError(err?.message || 'No se pudieron guardar tus redes sociales.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <section className="vd-compartir">
        <div><h3>Comparte tu tienda</h3><p>Este es el enlace público de tu perfil en RepuesTop.</p></div>
        <p className="vd-enlace-tienda"><Link2 size={18} aria-hidden="true" /><span>{storeUrl ? storeUrl.replace(/^https?:\/\//, '') : 'Tu enlace aparecerá al completar tu registro'}</span></p>
        <div className="vp-ficha-acciones">
          <button type="button" className="vp-boton" onClick={share} disabled={!storeUrl} aria-label="Compartir mi tienda"><Send size={17} aria-hidden="true" /> Compartir</button>
          <button type="button" className="vp-boton is-suave" onClick={copyLink} disabled={!storeUrl} aria-label="Copiar enlace de mi tienda"><Copy size={17} aria-hidden="true" /> {copied ? 'Copiado' : 'Copiar'}</button>
        </div>
        <div className="vd-canales" role="group" aria-label="Compartir en redes sociales">
          {SHARE_CHANNELS.map((channel) => {
            const Icon = channel.icon;
            return (
              <a key={channel.key} href={storeUrl ? channel.url(storeUrl, shareMessage) : undefined} target="_blank" rel="noopener noreferrer" aria-label={`Compartir en ${channel.label}`} className={storeUrl ? '' : 'is-apagado'}>
                <i style={{ background: channel.color }}>{channel.network ? <SocialIcon network={channel.network} size={24} colored={false} /> : <Icon size={24} aria-hidden="true" />}</i>
                {channel.label}
              </a>
            );
          })}
        </div>
      </section>

      <section className="vd-bloque">
        <div className="vp-subtitulo">
          <h3>Redes de tu tienda</h3>
          <button type="button" className="vp-boton is-suave" onClick={openModal}><PencilLine size={17} aria-hidden="true" /> {registered.length > 0 ? 'Editar mis redes' : 'Agregar mis redes'} <Candado clave="perfil.editar" /></button>
        </div>
        <ul className="vd-filas">
          {SOCIAL_NETWORKS.map((network) => {
            const url = links[network.key] ? String(links[network.key]) : '';
            return (
              <li key={network.key}>
                <button type="button" onClick={openModal} aria-label={url ? `${network.label}: ${url}. Editar` : `Agregar ${network.label}`}>
                  <i style={{ background: SOCIAL_COLORS[network.key] }}><SocialIcon network={network.key} size={22} colored={false} /></i>
                  <span><strong>{network.label}</strong><small>{url ? url.replace(/^https?:\/\//, '') : 'Sin enlace'}</small></span>
                  {candado ? <Candado clave="perfil.editar" /> : !url && <em><Plus size={16} aria-hidden="true" /> Agregar</em>}
                </button>
                {candado && url && <button type="button" className="vd-quitar-red" onClick={() => setPorQuitar(network)} aria-label={`Quitar ${network.label}`}><Trash2 size={18} aria-hidden="true" /></button>}
                {url && <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Abrir ${network.label}`}><ExternalLink size={18} /></a>}
              </li>
            );
          })}
        </ul>
      </section>

      {!modalOpen && formError && <Aviso tono="rojo" icono={AlertCircle}>{formError}</Aviso>}
      <ConfirmDialog isOpen={Boolean(porQuitar)} title={`Quitar ${porQuitar?.label}`} message="Deja de mostrarse en tu tienda. Para volver a ponerla necesitas un plan que lo incluya."
        confirmLabel="Sí, quitar" cancelLabel="Cancelar" isBusy={saving} onConfirm={quitar} onCancel={() => setPorQuitar(null)} />

      {modalOpen && (
        <HojaVista
          titulo="Redes sociales"
          bajada="Se muestran como iconos en el perfil de tu tienda."
          fijo={saving}
          onCerrar={() => setModalOpen(false)}
          pie={(
            <>
              <button type="button" className="vp-boton is-suave" onClick={() => setModalOpen(false)} disabled={saving}>Cancelar</button>
              <button type="button" className="vp-boton" disabled={saving} onClick={save}>{saving && <Loader2 size={17} className="spin-icon" aria-hidden="true" />} Guardar</button>
            </>
          )}
        >
          <label className="vd-interruptor">
            <span>Mostrar mis redes en mi perfil</span>
            <input type="checkbox" role="switch" checked={Boolean(draft.enabled)} onChange={(event) => { setDraft((current) => ({ ...current, enabled: event.target.checked })); setErrors({}); }} />
          </label>
          {draft.enabled ? SOCIAL_NETWORKS.map((network) => (
            <label key={network.key} className="vp-campo">
              <span>{network.label}</span>
              <input value={draft[network.key] || ''} placeholder={network.placeholder} inputMode="url" autoCapitalize="none" aria-invalid={Boolean(errors[network.key])} onChange={(event) => { const value = event.target.value; setDraft((current) => ({ ...current, [network.key]: value })); setErrors((current) => ({ ...current, [network.key]: undefined })); }} />
              {errors[network.key] && <small className="is-mal" role="alert">{errors[network.key]}</small>}
            </label>
          )) : (
            <p>Activa el interruptor para mostrar tus redes en el perfil de tu tienda. Apagado, se quitan las que tengas.</p>
          )}
          {formError && <Aviso tono="rojo" icono={AlertCircle}>{formError}</Aviso>}
        </HojaVista>
      )}
    </>
  );
}

function ShippingSection({ sellerId, storeInfo, onSaved }) {
  const [selections, setSelections] = useState(() => parseShippingSelections(storeInfo?.shippingMethods));
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const minimoGuardado = minimoVigente(storeInfo?.minimoDespacho);
  const minimo = useMinimoDespachoField(buildShippingMethodsString(selections), minimoGuardado);
  const { reset: resetMinimo } = minimo;
  const encargoGuardado = minimoVigente(storeInfo?.minimoEncargo);
  const encargo = useMinimoEncargoField(encargoGuardado);
  const { reset: resetEncargo } = encargo;
  useEffect(() => { setSelections(parseShippingSelections(storeInfo?.shippingMethods)); }, [storeInfo?.shippingMethods]);
  useEffect(() => { resetMinimo(minimoGuardado); }, [minimoGuardado, resetMinimo]);
  useEffect(() => { resetEncargo(encargoGuardado); }, [encargoGuardado, resetEncargo]);

  const save = async () => {
    if (!getShippingMethodDefs().some((def) => selections[def.id]?.enabled)) {
      setNotice({ type: 'error', message: 'Selecciona al menos un método de envío.' });
      return;
    }
    if (minimo.incompleto) {
      setNotice({ type: 'error', message: minimo.incompleto });
      return;
    }
    if (encargo.incompleto) {
      setNotice({ type: 'error', message: encargo.incompleto });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      await updateSellerShippingMethodsApi(sellerId, buildShippingMethodsString(selections), minimo.valor, encargo.valor);
      setNotice({ type: 'success', message: 'Tus métodos de envío se guardaron.' });
      onSaved();
    } catch (err) {
      if (!yaSeAvisoDelPlan(err)) setNotice({ type: 'error', message: err?.message || 'No pudimos guardar tus métodos de envío.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {!storeInfo?.shippingMethods?.trim() && (
        <Aviso tono="ambar" icono={AlertCircle}>Registra al menos un método de envío para poder publicar repuestos.</Aviso>
      )}
      <p className="vd-ayuda-texto">Elige los métodos que ofrece tu tienda. Deja el precio en blanco si es gratuito.</p>
      <ShippingMethodsPicker selections={selections} onChange={setSelections} />
      <MinimoDespachoSlot field={minimo} />
      <MinimoEncargoSlot field={encargo} />
      <Notice notice={notice} />
      <button type="button" className="vp-boton vd-guardar" disabled={saving} onClick={save}>{saving && <Loader2 size={17} className="spin-icon" aria-hidden="true" />} Guardar envíos</button>
    </>
  );
}

function BankSection({ sellerId, email }) {
  const queryClient = useQueryClient();
  const [account, setAccount] = useState(undefined);
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState(null);
  useEffect(() => {
    let active = true;
    getSellerBankAccountApi(sellerId).then((value) => { if (active) setAccount(value || null); }).catch(() => { if (active) setAccount(null); });
    return () => { active = false; };
  }, [sellerId]);

  if (account === undefined) return <Cargando filas={1} texto="Cargando tu cuenta…" />;
  const complete = isCompleteBankAccount(account);
  const rows = [
    ['Titular', account?.bankAccountHolderName],
    ['RUT del titular', account?.bankAccountRut],
    ['Banco', account?.bankName],
    ['Tipo de cuenta', account?.bankAccountType && formatAccountType(account.bankAccountType)],
    ['Número de cuenta', account?.bankAccountNumber],
  ];

  return (
    <>
      <Aviso tono={complete ? 'verde' : 'ambar'} icono={complete ? CheckCircle2 : AlertCircle} titulo={complete ? 'Cuenta registrada' : 'Falta registrar tu cuenta'}>
        {complete ? 'Aquí depositamos el dinero de tus ventas.' : 'Sin cuenta no podemos depositarte el dinero de tus ventas.'}
      </Aviso>
      <dl className="vp-caja vp-datos">
        {rows.map(([titulo, valor]) => <div key={titulo}><dt>{titulo}</dt><dd>{valor?.toString().trim() ? valor : 'No registrado'}</dd></div>)}
      </dl>
      <Notice notice={notice} />
      <button type="button" className="vp-boton vd-guardar" onClick={() => setOpen(true)}><Landmark size={17} aria-hidden="true" /> {complete ? 'Cambiar cuenta bancaria' : 'Registrar cuenta bancaria'}</button>
      {open && (
        <BankAccountModal
          sellerId={sellerId}
          fallbackEmail={email}
          initialAccount={account}
          onClose={() => setOpen(false)}
          onSaved={(saved) => {
            setAccount(saved);
            queryClient.invalidateQueries({ queryKey: qk.sellerBankAccount(sellerId) });
            setOpen(false);
            setNotice({ type: 'success', message: 'Tus datos bancarios se guardaron correctamente.' });
          }}
        />
      )}
    </>
  );
}

// El mismo icono de cada acceso del menú Más (cabecera de `SellerSectionScreen.tsx` de la app).
const SECTION_ICONS = { mis_direcciones: MapPin, notificaciones: Bell, tienda_redes: Share2, tienda_documentos: FolderOpen, tienda_envios: Truck, tienda_bancarios: CreditCard, tienda_marcas: CarFront, cambiar_clave: Lock };

/** Igual que `app/(seller)/tienda-documentos.tsx`: verificación, documentos cargados con vista previa y certificado del SII. */
function DocumentsSection({ sellerId }) {
  const [status, setStatus] = useState('');
  const onStatus = useCallback((value) => setStatus(value), []);
  // Para corregir o apelar se necesita el formulario completo de la verificación (en la app se hace desde Ayuda).
  const needsAction = status === 'NEEDS_CORRECTION' || status === 'REJECTED';
  return (
    <>
      {/* La tarjeta de abajo ya dice el mismo estado y qué hacer: no se repite. */}
      <div hidden={needsAction}><SellerVerificationSummary sellerId={sellerId} onStatus={onStatus} /></div>
      {needsAction && <SellerVerificationCard sellerId={sellerId} />}
      <section className="vd-bloque">
        <div><h3>Documentos cargados</h3><p>En el orden en que se piden. Toca «Ver» para abrir cada uno.</p></div>
        <StoreDocumentsList sellerId={sellerId} />
      </section>
      <CertificadoCumplimientoCard sellerId={sellerId} />
    </>
  );
}

/** `sinCabecera`: dentro de «Configuración», que ya pone el título, el panel y a Repuestín. */
export default function SellerSettingsScreen({ section, user, storeInfo, sellerId, sinCabecera = false }) {
  const queryClient = useQueryClient();
  const meta = SELLER_SETTINGS[section];
  if (!meta) return null;
  const refreshStore = () => queryClient.invalidateQueries({ queryKey: qk.sellerStore(sellerId) });
  const contenido = (
    <>
      {section === 'tienda_redes' && <SocialSection sellerId={sellerId} storeInfo={storeInfo} onSaved={refreshStore} />}
      {section === 'tienda_envios' && <ShippingSection sellerId={sellerId} storeInfo={storeInfo} onSaved={refreshStore} />}
      {section === 'tienda_bancarios' && <BankSection sellerId={sellerId} email={user?.email} />}
      {section === 'tienda_marcas' && <SpecialistBrandsManager sellerId={sellerId} initialBrands={storeInfo?.marcasEspecialistas || []} onBrandsChange={refreshStore} />}
      {section === 'tienda_documentos' && <DocumentsSection sellerId={sellerId} />}
      {section === 'cambiar_clave' && <div className="ec-clave"><ChangePasswordCard user={{ ...user, taxId: storeInfo?.taxId || user?.taxId }} isSeller={Boolean(user?.sellerId)} /></div>}
      {section === 'mis_direcciones' && <div className="ec-direcciones"><BuyerAddressBook usuarioId={user?.userId} /></div>}
      {section === 'notificaciones' && <NotificationPreferencesPanel />}
    </>
  );

  if (sinCabecera) return <div className="vp vd-ajustes ec">{contenido}</div>;
  return (
    <VistaPerfil vista={section} icono={SECTION_ICONS[section] || Building2} titulo={meta.title} bajada={meta.subtitle} consejo={{ texto: meta.consejo }} className="vd-ajustes ec">
      <section className="vp-caja">{contenido}</section>
    </VistaPerfil>
  );
}
