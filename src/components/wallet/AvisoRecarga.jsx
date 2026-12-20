import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTokensBalance } from '../../hooks/useTokensBalance';
import { Aviso } from '../vista';

/**
 * Al volver de Flow tras cargar monedas, la página puente deja a la persona en `/perfil/resumen?recarga=…`: aquí se le dice
 * cómo quedó y se la lleva a donde las iba a usar. Solo para la tienda: el taller no usa monedas. Sin ese parámetro no muestra nada.
 */
export default function AvisoRecarga({ boton, onSeguir }) {
  const location = useLocation();
  const navigate = useNavigate();
  const vuelta = new URLSearchParams(location.search).get('recarga');
  const [estado] = useState(vuelta);
  const saldo = useTokensBalance(estado === 'exitosa');

  // La dirección se limpia para que recargar la página no repita el aviso.
  useEffect(() => {
    if (!vuelta) return;
    const p = new URLSearchParams(location.search);
    p.delete('recarga');
    navigate({ pathname: location.pathname, search: p.toString() ? `?${p}` : '' }, { replace: true });
  }, [vuelta]); // eslint-disable-line react-hooks/exhaustive-deps

  const accion = (texto) => <button type="button" className="vp-boton" onClick={onSeguir}>{texto}</button>;
  if (estado === 'exitosa') return <Aviso tono="verde" icono={CheckCircle2} titulo="Tus monedas ya están cargadas" accion={accion(boton)}>{`Ahora tienes ${saldo.toLocaleString('es-CL')} monedas.`}</Aviso>;
  if (estado === 'rechazada') return <Aviso tono="rojo" icono={XCircle} titulo="Tu pago fue rechazado" accion={accion('Intentar de nuevo')}>No se te cobró nada. Prueba con otro medio de pago.</Aviso>;
  if (estado === 'pendiente') return <Aviso tono="ambar" icono={Clock} titulo="Estamos confirmando tu pago">No vuelvas a pagar: en unos minutos verás tus monedas cargadas.</Aviso>;
  return null;
}
