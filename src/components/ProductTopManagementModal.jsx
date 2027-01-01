import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Loader2, Trophy } from 'lucide-react';
import { getSellerProductTopSummaryApi, updateSellerProductTopApi } from '../services/api';
import { fetchTokensBalance } from '../services/walletStorage';
import { usePermisosTienda } from '../hooks/usePermisosTienda';
import { yaSeAvisoDelPlan } from '../utils/limitePlan';
import { abrirCandado } from '../utils/permisosTienda';
import { getProductTopStatus, topExpiryDateLabel } from '../utils/productTop';
import { coinsToPesos } from '../services/workshopApi';
import ProductTopBadge from './ProductTopBadge';
import Contador from './planes/Contador';
import RepuestopCoin from './wallet/RepuestopCoin';
import { abrirTiendita } from './tiendita/Tiendita';
import { Aviso, HojaVista } from './vista';
import '../styles/vista-repuestos.css';

const DEFAULT_SUMMARY = {
  activos: 0,
  gratuitosDisponibles: 0,
  maximo: 10,
  cuposGratuitos: 0,
  costoMonedas: 160,
  duracionDias: 30,
  saldoMonedas: 0,
  incluidosMes: 0,
  incluidosDisponibles: 0,
};

export default function ProductTopManagementModal({ product, sellerId, onClose, onUpdated }) {
  const [summary, setSummary] = useState(DEFAULT_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const status = useMemo(() => getProductTopStatus(product), [product]);
  const active = status.state === 'active';
  const expired = status.state === 'expired';
  const fromPlan = Number(summary.incluidosDisponibles) > 0;
  const isFree = fromPlan || Number(summary.gratuitosDisponibles) > 0;
  const cost = isFree ? 0 : Number(summary.costoMonedas || 160);
  const missingCoins = Math.max(0, cost - Number(summary.saldoMonedas || 0));
  // Las Monedas se retiraron: solo las ve quien todavía tiene saldo. Al resto se le ofrece la Tiendita.
  const conMonedas = Number(summary.saldoMonedas || 0) > 0;
  const soloTiendita = !loading && missingCoins > 0 && !conMonedas;
  const atLimit = !active && Number(summary.activos || 0) >= Number(summary.maximo ?? 10);
  const conMas = usePermisosTienda().permiso('promocionados.max')?.abreEn?.length > 0;
  const verPlanes = !loading && atLimit && conMas;

  const loadSummary = async () => {
    if (!sellerId) return;
    setLoading(true);
    setError('');
    try {
      setSummary({ ...DEFAULT_SUMMARY, ...(await getSellerProductTopSummaryApi(sellerId)) });
    } catch (requestError) {
      setError(requestError?.message || 'No pudimos revisar tus promociones.');
      const balance = await fetchTokensBalance().catch(() => 0);
      setSummary((current) => ({ ...current, saldoMonedas: balance }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadSummary(); }, [sellerId]); // eslint-disable-line react-hooks/exhaustive-deps

  const activate = async () => {
    if (!sellerId || !product?.id || saving || loading || atLimit || missingCoins > 0) return;
    setSaving(true);
    setError('');
    try {
      const updated = await updateSellerProductTopApi(sellerId, product.id, true, active);
      const refreshed = await getSellerProductTopSummaryApi(sellerId).catch(() => null);
      if (refreshed) setSummary({ ...DEFAULT_SUMMARY, ...refreshed });
      await fetchTokensBalance().catch(() => null);
      onUpdated?.(updated, active ? 'Sumamos 30 días a tu repuesto destacado.' : 'Tu repuesto quedó destacado por 30 días.');
      onClose?.();
    } catch (requestError) {
      if (!yaSeAvisoDelPlan(requestError)) setError(requestError?.message || 'No pudimos destacar el repuesto.');
    } finally {
      setSaving(false);
    }
  };

  const precio = fromPlan ? 'incluido en tu plan' : isFree ? 'gratis' : `${cost.toLocaleString('es-CL')} monedas`;
  const actionLabel = atLimit
    ? `Ya tienes ${summary.activos} promocionados${conMas ? '. Ver planes con más' : ''}`
    : soloTiendita ? 'Promocionar en la Tiendita'
    : missingCoins > 0
      ? `Te faltan ${missingCoins.toLocaleString('es-CL')} monedas`
      : `${active ? `Sumar ${summary.duracionDias} días` : expired ? 'Promocionar otra vez' : 'Promocionar'} · ${precio}`;
  const vence = topExpiryDateLabel(status);
  const nombre = product?.nombrePublicado || product?.repuestoNombre || product?.nombre;

  // Las Monedas ya no se venden: el sello también se compra con pesos en la Tiendita.
  const irATiendita = () => { onClose?.(); abrirTiendita('repuesto'); };

  return (
    <HojaVista
      titulo={active ? 'Tu repuesto está promocionado' : status.state === 'sin-precio' ? 'Ponle precio para que salga primero' : expired ? 'Tu repuesto dejó de estar promocionado' : 'Promocionar este repuesto'}
      bajada={nombre}
      icono={<span className="vr-hoja-icono"><Trophy size={22} aria-hidden="true" /></span>}
      fijo={saving}
      onCerrar={onClose}
      pie={(
        <button type="button" className="vp-boton" disabled={!verPlanes && (saving || loading || atLimit || (missingCoins > 0 && !soloTiendita))} onClick={verPlanes ? () => { onClose?.(); abrirCandado('promocionados.max'); } : soloTiendita ? irATiendita : activate}>
          {saving || loading ? <Loader2 size={18} className="spin-icon" /> : <Trophy size={18} aria-hidden="true" />}
          {loading ? 'Revisando…' : saving ? 'Guardando…' : actionLabel}
        </button>
      )}
    >
      <div className="vr-destacar">
        <ProductTopBadge compact />
        <strong>{active ? (status.daysLeft ? `${status.daysLeft === 1 ? 'Queda 1 día' : `Quedan ${status.daysLeft} días`}` : 'Promocionado') : status.state === 'sin-precio' ? `Quedan ${status.daysLeft} días` : `${summary.duracionDias} días`}</strong>
        <span>{vence ? `${active || status.state === 'sin-precio' ? 'Hasta' : 'Terminó'} el ${vence}` : 'Sale primero en las búsquedas y con la etiqueta «Promocionado».'}</span>
      </div>
      {error && <Aviso tono="rojo" icono={AlertCircle}>{error}</Aviso>}
      {conMonedas && <div className="vr-saldo">
        <RepuestopCoin size={28} face="front" />
        <span>Tienes <b>{Number(summary.saldoMonedas || 0).toLocaleString('es-CL')} monedas</b></span>
        <button type="button" className={`vp-boton ${missingCoins > 0 && !loading ? '' : 'is-suave'}`} onClick={irATiendita}>Ir a la Tiendita</button>
      </div>}
      <Contador clave="promocionados.max" chico />
      <h4>{loading ? 'Cómo funciona' : `${summary.activos} de ${summary.maximo} repuestos promocionados activos`}</h4>
      <ul className="vr-reglas">
        {Number(summary.incluidosMes) > 0 && <li>Tu plan trae {summary.incluidosMes} al mes y te quedan {summary.incluidosDisponibles}. No se acumulan.</li>}
        {Number(summary.gratuitosDisponibles) > 0 && <li>Te {Number(summary.gratuitosDisponibles) === 1 ? 'queda 1' : `quedan ${summary.gratuitosDisponibles}`} de regalo. No vencen.</li>}
        <li>{conMonedas ? `Después, y cada vez que renuevas, cuesta ${summary.costoMonedas} monedas (${coinsToPesos(summary.costoMonedas)}).` : 'Después se lleva en la Tiendita: «Promociona en búsquedas», por 30 días.'}</li>
        <li>Dura {summary.duracionDias} días y termina solo. Si renuevas antes, los días se suman.</li>
      </ul>
    </HojaVista>
  );
}
