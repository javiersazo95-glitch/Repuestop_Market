import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Camera, Car, Info, Loader2, Plus, Trash2, X } from 'lucide-react';
import { addRecentPlate, getRecentPlates, isValidPlate, normalizePlate } from '../utils/vehicleLookup';
import AuctionManualVehicle from './AuctionManualVehicle';
import { PlateBenefitHint, RecommendedBadge } from './PlateRecommended';
import usePlateLookup, { maskPlate } from '../utils/usePlateLookup';
import { getAddressesApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import QuickAddressForm from './AuctionQuickAddressForm';
import { createAuction, updateAuction, uploadAuctionPhoto } from '../services/auctionApi';
import { resolveMediaUrl } from '../services/api';
import { MAX_PRICE, MAX_QUANTITY, onlyDigits } from '../utils/inputLimits';
import '../styles/auction-app-mobile.css';
import ConfirmDialog from './ConfirmDialog';
import { activeOffersCount, discardOffersMessage, editDiscardsOffers } from '../utils/auctionEditImpact';
import NotaGarage from './garage/NotaGarage';

// Mismas opciones que la app y el formulario de escritorio.
const PLAZO_OPTIONS = ['Mismo día / Inmediato', '24 horas', '48 horas', '3 a 5 días hábiles', 'A convenir'];
const TIPO_ENVIO_OPTIONS = ['Despacho a domicilio', 'Retiro en tienda'];
const MAX_PHOTOS = 5;
const MAX_ITEMS = 20;
let itemSeq = 0;
const NEW_ADDRESS = '__new__';
const sameLabel = (a, b) => String(a || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase() === String(b || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const newItem = (otroVehiculo = false) => ({ key: `item-${++itemSeq}`, nombre: '', cantidad: '1', descripcion: '', otroVehiculo, patente: '' });


function Field({ label, children }) {
  return (
    <label className="am-field">
      <span>{label}</span>
      {children}
    </label>
  );
}

/** Un pedido ya publicado vuelve a ser el formulario: cada repuesto conserva su nombre, categoría, detalle y patente. */
function itemsFromAuction(auction) {
  const list = (auction?.items || []).map((item) => ({
    ...newItem(),
    nombre: item.repuesto || '',
    cantidad: String(item.cantidad || 1),
    descripcion: item.descripcion || '',
    otroVehiculo: Boolean(item.vehiculoPropio),
    patente: item.patente || '',
  }));
  if (list.length) return list;
  return [{ ...newItem(), nombre: auction?.repuestoSolicitado || '', cantidad: String(auction?.cantidad || 1), descripcion: auction?.descripcion || '' }];
}

/** Patente de un repuesto para otro vehículo: se identifica sola y avisa el resultado al formulario. */
function ItemVehicle({ itemKey, patente, onChange, onVehicle }) {
  const { vehicle, error, looking } = usePlateLookup(patente, { subject: 'este repuesto' });
  useEffect(() => { onVehicle(itemKey, vehicle); }, [itemKey, vehicle, onVehicle]);
  return (
    <div className="am-item-vehicle">
      <Field label="Patente del otro vehículo *">
        <span className="am-input-wrap">
          <input type="text" value={patente} onChange={(event) => onChange(event.target.value.toUpperCase())} placeholder="Ej: AB-CD-12" maxLength={12} autoComplete="off" />
          {looking && <Loader2 size={18} className="am-spin" />}
        </span>
      </Field>
      {error && <p className="am-error" role="alert">{error}</p>}
      {vehicle && <p className="am-vehicle-found">{[vehicle.marca, vehicle.modelo, vehicle.anio].filter(Boolean).join(' ')}{vehicle.version ? ` · ${vehicle.version}` : ''}</p>}
    </div>
  );
}

/**
 * Formulario para publicar una búsqueda de repuestos en el celular: idéntico al de la app (tres tarjetas:
 * datos del vehículo con la patente que se autocompleta, qué repuesto se necesita con fotos, y plazos y
 * condiciones con listas desplegables) y un botón para volver. Solo crea; editar usa el formulario de escritorio.
 */
/** `template`: "Publicar de nuevo" una búsqueda vencida o cancelada (precarga sus datos y publica una nueva). */
export default function AuctionCreateMobile({ onClose, onSuccess, auction = null, template = null, prefill = null, initialPatente = '' }) {
  const isEditing = Boolean(auction);
  // Con ofertas ya vistas por el comprador, vehículo, repuestos y comuna quedan fijos (el servidor lo valida igual).
  const locked = isEditing && Boolean(auction?.motivoEdicionMayor);
  // `prefill`: lo que ya se le contó a Repuestín (repuestos, vehículo, fotos y entrega) para ajustarlo aquí.
  const source = auction || template || prefill;
  const [patente, setPatente] = useState(() => source?.patente || initialPatente);
  // Un encargo nuevo parte con el auto en uso del Garage cuando llega después de abrir (como en la app).
  useEffect(() => {
    if (!source && initialPatente) setPatente((actual) => actual || initialPatente);
    // Solo cuando llega la patente sugerida; lo que la persona escriba manda.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPatente]);
  const { vehicle: plateVehicle, error: plateError, looking } = usePlateLookup(patente);
  // Últimas patentes consultadas en este navegador: un toque y se completa la patente.
  const [recentPlates, setRecentPlates] = useState(() => getRecentPlates());
  useEffect(() => { if (plateVehicle?.patente) setRecentPlates(addRecentPlate(plateVehicle.patente)); }, [plateVehicle?.patente]);
  // Sin patente a mano: marca, modelo y año del catálogo (búsqueda manual).
  const [vehicleMode, setVehicleMode] = useState(() => (source && !source.patente && source.marca ? 'manual' : 'plate'));
  const [manualVehicle, setManualVehicle] = useState(() => (source && !source.patente && source.marca
    ? { marca: source.marca, modelo: source.modelo, anio: source.anio || undefined, version: source.version || undefined, motor: source.motor || undefined, chasis: source.chasis || undefined } : null));
  const vehicle = manualVehicle || plateVehicle;

  const [items, setItems] = useState(() => (source ? itemsFromAuction(source) : [newItem()]));
  const [itemVehicles, setItemVehicles] = useState({});
  const [askingNext, setAskingNext] = useState(false);
  const [fotos, setFotos] = useState(() => source?.fotos || []);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const [presupuesto, setPresupuesto] = useState(() => (source?.presupuestoMaximo ? String(Math.round(source.presupuestoMaximo)) : ''));
  const [plazo, setPlazo] = useState(() => source?.tiempoMaximoEnvio || '24 horas');
  const [tipoEnvio, setTipoEnvio] = useState(() => (/retiro/i.test(source?.tipoEnvio || '') ? 'Retiro en tienda' : 'Despacho a domicilio'));
  // Dirección de entrega: se elige de las guardadas o se agrega una nueva (como en la app). Con retiro en tienda no se pide.
  const { user } = useAuth();
  const userId = user?.userId ?? user?.id;
  const [addresses, setAddresses] = useState([]);
  const [addressesLoaded, setAddressesLoaded] = useState(false);
  const [addressChoice, setAddressChoice] = useState('');
  const knownAddressIds = useRef(new Set());
  const loadAddresses = useCallback(async () => {
    if (!userId) { setAddressesLoaded(true); return; }
    try {
      const data = await getAddressesApi(userId);
      const list = Array.isArray(data) ? data : [];
      const created = list.find((address) => !knownAddressIds.current.has(String(address.id)));
      const firstLoad = knownAddressIds.current.size === 0;
      knownAddressIds.current = new Set(list.map((address) => String(address.id)));
      setAddresses(list);
      setAddressChoice((current) => {
        if (!firstLoad && created) return String(created.id);
        if (current && current !== NEW_ADDRESS && list.some((address) => String(address.id) === current)) return current;
        const saved = auction?.direccionId != null ? list.find((address) => String(address.id) === String(auction.direccionId)) : null;
        if (saved) return String(saved.id);
        const sameComuna = auction?.comuna ? list.find((address) => sameLabel(address.comunaNombre, auction.comuna)) : null;
        if (sameComuna) return String(sameComuna.id);
        const main = list.find((address) => address.esPrincipal) || list[0];
        return main ? String(main.id) : NEW_ADDRESS;
      });
    } catch {
      setAddresses([]);
      setAddressChoice(NEW_ADDRESS);
    } finally {
      setAddressesLoaded(true);
    }
  }, [userId]);
  useEffect(() => { loadAddresses(); }, [loadAddresses]);
  const selectedAddress = addresses.find((address) => String(address.id) === addressChoice) || null;
  const esRetiro = /retiro/i.test(tipoEnvio);
  const ubicacion = selectedAddress || (esRetiro ? addresses.find((address) => address.esPrincipal) || addresses[0] || null : null);
  const pedirDireccion = !esRetiro || !ubicacion;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, []);

  const changeItem = (key, patch) => setItems((current) => current.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  const removeItem = (key) => setItems((current) => current.filter((item) => item.key !== key));
  const [removeKey, setRemoveKey] = useState(null);
  const offersAtStake = isEditing ? activeOffersCount(auction) : 0;
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const removeIndex = items.findIndex((item) => item.key === removeKey);
  const removeItemName = removeIndex >= 0 ? String(items[removeIndex].nombre || '').trim() : '';
  const confirmRemove = () => { if (removeKey !== null) removeItem(removeKey); setRemoveKey(null); };
  const registerVehicle = useCallback((key, found) => setItemVehicles((current) => (current[key] === found ? current : { ...current, [key]: found })), []);
  const addItem = (otroVehiculo) => {
    setItems((current) => (current.length >= MAX_ITEMS ? current : [...current, newItem(otroVehiculo)]));
    setAskingNext(false);
  };
  const vehicleText = (found, plate) => {
    const name = [found?.marca, found?.modelo, found?.anio].filter(Boolean).join(' ');
    return [name, maskPlate(plate)].filter(Boolean).join(' · ');
  };
  const vehicleLabelFor = (item) => {
    if (item.otroVehiculo) {
      const text = vehicleText(itemVehicles[item.key], item.patente);
      return text ? `Para: ${text}` : 'Para otro vehículo · ingresa su patente';
    }
    const text = vehicleText(vehicle, patente);
    return text ? `Para: ${text}` : 'Para el vehículo ingresado · completa los datos arriba';
  };
  const totalUnits = items.reduce((sum, item) => sum + (parseInt(item.cantidad, 10) || 0), 0);

  const handlePhotos = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    if (fotos.length + files.length > MAX_PHOTOS) { setError(`Puedes subir un máximo de ${MAX_PHOTOS} fotografías.`); return; }
    setUploading(true);
    setError('');
    try {
      for (const file of files) {
        if (file.size > 5 * 1024 * 1024) { setError('Cada fotografía no puede pesar más de 5 MB.'); continue; }
        const res = await uploadAuctionPhoto(file);
        if (res?.url) setFotos((current) => [...current, res.url]);
      }
    } catch {
      setError('No se pudo subir la fotografía. Inténtalo nuevamente.');
    } finally {
      setUploading(false);
    }
  };

  const submit = async (event, confirmedDiscard = false) => {
    event.preventDefault();
    if (!ubicacion) { setError('Registra una dirección para publicar tu encargo: la usamos para ubicarlo y para que las tiendas sepan si despachan a tu comuna.'); return; }
    if (!manualVehicle && !vehicle?.chasis) { setError('Ingresa la patente de tu vehículo o usa la búsqueda manual.'); return; }
    const blank = items.findIndex((item) => !item.nombre.trim());
    if (blank >= 0) { setError(`Indica el nombre del repuesto ${blank + 1}.`); return; }
    if (items.some((item) => item.otroVehiculo && !itemVehicles[item.key])) {
      setError('Hay repuestos para otro vehículo sin patente identificada. Ingresa su patente o cámbialo al mismo vehículo.');
      return;
    }
    const badQuantity = items.findIndex((item) => { const value = parseInt(item.cantidad, 10); return !(value >= 1 && value <= MAX_QUANTITY); });
    if (badQuantity >= 0) { setError(`La cantidad del repuesto ${badQuantity + 1} debe estar entre 1 y ${MAX_QUANTITY}.`); return; }
    if (presupuesto && parseInt(presupuesto, 10) > MAX_PRICE) { setError(`El presupuesto no puede superar $${MAX_PRICE.toLocaleString('es-CL')}.`); return; }
    if (isEditing && auction?.motivoEdicionMayor
      && editDiscardsOffers(auction, { items, patente: manualVehicle ? '' : patente, comuna: ubicacion?.comunaNombre })) {
      setError(auction.motivoEdicionMayor);
      return;
    }
    if (isEditing && !confirmedDiscard && offersAtStake > 0
      && editDiscardsOffers(auction, { items, patente: manualVehicle ? '' : patente, comuna: ubicacion?.comunaNombre })) {
      setConfirmDiscard(true);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const payload = {
        patente: manualVehicle ? undefined : normalizePlate(patente),
        marca: vehicle.marca || undefined,
        modelo: vehicle.modelo || undefined,
        anio: vehicle.anio || undefined,
        version: vehicle.version || undefined,
        motor: manualVehicle ? manualVehicle.motor || undefined : undefined,
        chasis: vehicle.chasis || undefined,
        repuestoSolicitado: items[0].nombre.trim(),
        cantidad: totalUnits || 1,
        items: items.map((item) => ({
          repuestoSolicitado: item.nombre.trim(),
          descripcion: item.descripcion.trim() || undefined,
          cantidad: parseInt(item.cantidad, 10) || 1,
          patente: item.otroVehiculo ? normalizePlate(item.patente) : undefined,
        })),
        tiempoVigenciaHoras: source?.tiempoVigenciaHoras || 48,
        tiempoMaximoEnvio: plazo,
        tipoEnvio,
        presupuestoMaximo: presupuesto ? parseFloat(presupuesto) : undefined,
        region: ubicacion?.regionNombre || undefined,
        comuna: ubicacion?.comunaNombre || undefined,
        direccionId: !esRetiro && selectedAddress ? Number(selectedAddress.id) : undefined,
        fotos,
      };
      const created = isEditing ? await updateAuction(auction.id, payload) : await createAuction(payload);
      if (onSuccess) onSuccess(created);
      onClose();
    } catch (err) {
      setError(err?.message || (isEditing ? 'No pudimos guardar los cambios de tu encargo.' : 'No se pudo publicar el encargo de repuestos.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="am-create" role="dialog" aria-modal="true" aria-label={isEditing ? 'Editar encargo' : 'Publicar encargo'}>
      <form className="am-page am-form" onSubmit={submit} noValidate>
        <button type="button" className="am-back" onClick={onClose}><ArrowLeft size={16} /> Volver</button>
        {(isEditing || template) && <h1 className="am-form-heading">{isEditing ? 'Editar encargo de repuestos' : 'Publicar de nuevo tu encargo'}</h1>}

        {isEditing && auction?.motivoEdicionMayor && <p className="am-warn-note"><Info size={16} /> {auction.motivoEdicionMayor}</p>}
        <section className="am-card">
          <h3 className="am-form-title">1. Datos del vehículo</h3>
          <fieldset className="am-lockset" disabled={locked}>
          {manualVehicle ? (
            <>
              <div className="am-two">
                <Field label="Marca"><input type="text" value={manualVehicle.marca || ''} readOnly /></Field>
                <Field label="Modelo"><input type="text" value={manualVehicle.modelo || ''} readOnly /></Field>
              </div>
              <Field label="Año"><input type="text" value={manualVehicle.anio || ''} readOnly /></Field>
              {manualVehicle.version ? <Field label="Versión"><input type="text" value={manualVehicle.version} readOnly /></Field> : null}
              {manualVehicle.motor ? <Field label="Motor"><input type="text" value={manualVehicle.motor} readOnly /></Field> : null}
              {manualVehicle.chasis ? <Field label="Chasis / VIN"><input type="text" value={manualVehicle.chasis} readOnly /></Field> : null}
              <button type="button" className="am-link" onClick={() => setManualVehicle(null)}>Cambiar vehículo</button>
            </>
          ) : (
            <>
              {!plateVehicle && <NotaGarage />}
              {!plateVehicle && (
                <div className="am-tabs" role="tablist" aria-label="Cómo indicar el vehículo">
                  <button type="button" role="tab" aria-selected={vehicleMode === 'plate'} className={vehicleMode === 'plate' ? 'is-active' : ''} onClick={() => setVehicleMode('plate')}>Por patente<RecommendedBadge /></button>
                  <button type="button" role="tab" aria-selected={vehicleMode === 'manual'} className={vehicleMode === 'manual' ? 'is-active' : ''} onClick={() => setVehicleMode('manual')}>Encargo manual</button>
                </div>
              )}
              {!plateVehicle && vehicleMode === 'plate' && <PlateBenefitHint />}
              {!plateVehicle && vehicleMode === 'manual' ? (
                <div className="ft-page"><AuctionManualVehicle onUse={setManualVehicle} initial={manualVehicle} /></div>
              ) : (
                <>
                  <Field label="Patente chilena *">
                    <span className="am-input-wrap">
                      <input
                        type="text"
                        value={patente}
                        onChange={(event) => setPatente(event.target.value.toUpperCase())}
                        placeholder="Ej: AB-CD-12"
                        maxLength={12}
                        autoCapitalize="characters"
                        autoComplete="off"
                      />
                      {looking && <Loader2 size={18} className="am-spin" />}
                    </span>
                  </Field>
                  {recentPlates.length > 0 && !isValidPlate(normalizePlate(patente)) && (
                    <div className="ft-page">
                      <div className="ft-recent-plates" aria-label="Tus últimas patentes">
                        <small>Tus últimas patentes:</small>
                        {recentPlates.slice(0, 4).map((recent) => (
                          <button key={recent} type="button" className="ft-chip is-toggle" onClick={() => setPatente(recent)}>{recent}</button>
                        ))}
                      </div>
                    </div>
                  )}
                  {plateError && <p className="am-error" role="alert">{plateError}</p>}
                  <div className="am-two">
                    <Field label="Marca"><input type="text" value={plateVehicle?.marca || ''} placeholder="Toyota" readOnly /></Field>
                    <Field label="Modelo"><input type="text" value={plateVehicle?.modelo || ''} placeholder="Yaris" readOnly /></Field>
                  </div>
                  <div className="am-two">
                    <Field label="Año"><input type="text" value={plateVehicle?.anio || ''} placeholder="2018" readOnly /></Field>
                    <Field label="Motor"><input type="text" value={plateVehicle?.motor || ''} placeholder="1.5L" readOnly /></Field>
                  </div>
                  <Field label="Versión"><input type="text" value={plateVehicle?.version || ''} placeholder="GLI" readOnly /></Field>
                  <Field label="Chasis / VIN"><input type="text" value={plateVehicle?.chasis || ''} placeholder="Se completa con la patente" readOnly /></Field>
                </>
              )}
            </>
          )}
          </fieldset>
        </section>

        <section className="am-card">
          <h3 className="am-form-title">2. ¿Qué repuesto necesitas?</h3>
          {items.map((item, index) => (
            <div key={item.key} className="am-item-card">
              <div className="am-item-card-head">
                <strong>Repuesto {index + 1}</strong>
                {items.length > 1 && !locked && (
                  <button type="button" onClick={() => setRemoveKey(item.key)} aria-label={`Quitar repuesto ${index + 1}`}><Trash2 size={16} /></button>
                )}
              </div>
              {/* Para qué vehículo es este repuesto: siempre visible, en una sola fila */}
              <p className="am-item-for" title={vehicleLabelFor(item)}><Car size={14} /><span>{vehicleLabelFor(item)}</span></p>
              <Field label="Repuesto solicitado *">
                <input type="text" value={item.nombre} onChange={(event) => changeItem(item.key, { nombre: event.target.value })} placeholder="Ej: Bomba de agua con empaquetadura" maxLength={180} disabled={locked} />
              </Field>
              <div className="am-two">
                <Field label="Cantidad *">
                  <input type="text" inputMode="numeric" maxLength={3} value={item.cantidad} onChange={(event) => changeItem(item.key, { cantidad: onlyDigits(event.target.value, 3) })} disabled={locked} />
                </Field>
              </div>
              <Field label="Descripción de la falla / requerimiento">
                <textarea value={item.descripcion} onChange={(event) => changeItem(item.key, { descripcion: event.target.value })} rows={2} maxLength={1000} placeholder="Detalla qué problema presenta o especificaciones particulares..." />
              </Field>
              {item.otroVehiculo && (
                <ItemVehicle itemKey={item.key} patente={item.patente} onChange={(value) => changeItem(item.key, { patente: value })} onVehicle={registerVehicle} />
              )}
            </div>
          ))}

          {!locked && items.length < MAX_ITEMS && (askingNext ? (
            <div className="am-ask" role="group" aria-label="¿Es para el mismo vehículo?">
              <strong>¿Es para el mismo vehículo?</strong>
              <div className="am-ask-actions">
                <button type="button" className="am-btn am-btn-sm" onClick={() => addItem(false)}>Sí, el mismo</button>
                <button type="button" className="am-btn am-btn-sm am-btn-outline" onClick={() => addItem(true)}>No, otro vehículo</button>
              </div>
              <button type="button" className="am-link" onClick={() => setAskingNext(false)}>Cancelar</button>
            </div>
          ) : (
            <div className="am-ask">
              <strong>¿Deseas agregar otro repuesto?</strong>
              <button type="button" className="am-btn am-btn-sm am-btn-outline" onClick={() => setAskingNext(true)}><Plus size={16} /> Agregar otro repuesto</button>
            </div>
          ))}
          <span className="am-field-label">Fotografías de muestra (hasta {MAX_PHOTOS})</span>
          <div className="am-photo-row">
            {fotos.map((url, index) => (
              <div key={url} className="am-photo-thumb">
                <img src={resolveMediaUrl(url)} alt={`Fotografía ${index + 1}`} />
                <button type="button" onClick={() => setFotos((current) => current.filter((_, i) => i !== index))} aria-label="Quitar fotografía"><X size={14} /></button>
              </div>
            ))}
            {fotos.length < MAX_PHOTOS && (
              <button type="button" className="am-photo-add" onClick={() => fileRef.current?.click()} disabled={uploading}>
                {uploading ? <Loader2 size={22} className="am-spin" /> : <><Camera size={22} /><span>Subir</span></>}
              </button>
            )}
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={handlePhotos} />
          </div>
        </section>

        <section className="am-card">
          <h3 className="am-form-title">3. Plazos y condiciones</h3>
          <Field label="Presupuesto sugerido (opcional)"><input type="text" inputMode="numeric" maxLength={9} value={presupuesto} onChange={(event) => setPresupuesto(onlyDigits(event.target.value, 9))} placeholder="Ej: 50000" /></Field>
          {totalUnits > 0 && <p className="am-muted">{items.length} {items.length === 1 ? 'repuesto' : 'repuestos'} · {totalUnits} {totalUnits === 1 ? 'unidad' : 'unidades'}</p>}
          <Field label="Plazo máximo de envío">
            <select value={plazo} onChange={(event) => setPlazo(event.target.value)}>
              {PLAZO_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </Field>
          <Field label="Tipo de envío">
            <select value={tipoEnvio} onChange={(event) => setTipoEnvio(event.target.value)}>
              {TIPO_ENVIO_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </Field>
          {pedirDireccion ? (
            <>
              <Field label="Dirección de entrega">
                <select value={addressChoice} disabled={!addressesLoaded || locked} onChange={(event) => setAddressChoice(event.target.value)}>
                  {!addressesLoaded && <option value="">Cargando tus direcciones…</option>}
                  {addresses.map((address) => (
                    <option key={address.id} value={String(address.id)}>
                      {address.calleYNumero} · {[address.comunaNombre, address.regionNombre].filter(Boolean).join(', ')}{address.esPrincipal ? ' (principal)' : ''}
                    </option>
                  ))}
                  <option value={NEW_ADDRESS}>+ Agregar una dirección nueva</option>
                </select>
              </Field>
              {addressChoice === NEW_ADDRESS && <QuickAddressForm userId={userId} onCreated={loadAddresses} />}
            </>
          ) : (
            <p className="am-muted">Retiras en la tienda: no necesitas indicar una dirección de entrega.</p>
          )}
        </section>

        {error && <p className="am-error am-error-box" role="alert">{error}</p>}
        <button type="submit" className="am-btn" disabled={loading}>
          {loading ? <Loader2 size={18} className="am-spin" /> : null} {isEditing ? 'Guardar cambios' : 'Publicar encargo de repuestos'}
        </button>
      </form>
      <ConfirmDialog
        isOpen={confirmDiscard}
        tone="warning"
        title="¿Guardar y dejar sin efecto las ofertas?"
        message={discardOffersMessage(offersAtStake)}
        confirmLabel="Sí, guardar cambios"
        cancelLabel="No, seguir editando"
        onConfirm={() => { setConfirmDiscard(false); submit({ preventDefault() {} }, true); }}
        onCancel={() => setConfirmDiscard(false)}
      />
      <ConfirmDialog
        isOpen={removeKey !== null}
        title={`¿Quitar el repuesto ${removeIndex + 1}?`}
        message={removeItemName ? `Se quitará "${removeItemName}" de tu encargo. Esta acción no se puede deshacer.` : 'Se quitará este repuesto de tu encargo. Esta acción no se puede deshacer.'}
        confirmLabel="Sí, quitar"
        cancelLabel="No, conservar"
        onConfirm={confirmRemove}
        onCancel={() => setRemoveKey(null)}
      />
    </div>
  );
}
