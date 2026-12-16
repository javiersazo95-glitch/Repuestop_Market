import React, { useEffect, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { elegirPlanTiendaApi, getPlanesPublicosApi } from '../services/api';
import { PlanesTienda } from './MiPlanPartes';
import { Aviso } from './vista';

/**
 * Antes de pagar, la tienda ve todos los planes y aún puede cambiar el que contrata: el elegido marcado, los
 * que se venden con su botón y los demás como «Pronto».
 */
export default function ElegirPlanActivacion({ datos, sellerId, onCambio, onCambiando, deshabilitado }) {
  const [planes, setPlanes] = useState([]);
  const [ocupado, setOcupado] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let vivo = true;
    getPlanesPublicosApi()
      .then((r) => { if (vivo) setPlanes((Array.isArray(r) ? r : []).filter((p) => p.perfil === 'TIENDA')); })
      .catch(() => {});
    return () => { vivo = false; };
  }, []);

  if (!planes.length) return null;

  const elegir = async (codigo) => {
    // La tarjeta se marca ya; si el servidor no acepta, vuelve sola al plan que había.
    setOcupado(codigo);
    onCambiando?.(true);
    setError('');
    try {
      await elegirPlanTiendaApi(sellerId, codigo);
      await onCambio?.();
    } catch (e) {
      setError(e?.message || 'No pudimos cambiar el plan. Intenta nuevamente.');
    } finally {
      setOcupado('');
      onCambiando?.(false);
    }
  };

  const elegido = ocupado || datos.plan.codigo;
  return (
    <>
      <PlanesTienda
        planes={planes}
        actual={elegido}
        marcaDe={(p) => p.codigo === elegido && <>{ocupado && <Loader2 size={16} className="spin-icon" aria-hidden="true" />} Plan elegido</>}
        onElegir={(p) => elegir(p.codigo)}
        deshabilitado={Boolean(ocupado) || deshabilitado}
      />
      {error && <Aviso tono="rojo" icono={AlertCircle}>{error}</Aviso>}
    </>
  );
}
