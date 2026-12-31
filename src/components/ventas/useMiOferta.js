import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useGarageAbierto } from '../../hooks/usePermisosCuenta';
import { listarGarage } from '../../services/garageApi';
import { miOfertaDeVenta, ofertarPorVenta, retirarOfertaDeVenta } from '../../services/ventasApi';
import { useNormas, useRefrescarVentas } from './comun';

/** Mi oferta en el aviso de otro: hacerla, cambiarla o retirarla. Se puede sumar uno de mis autos. */
export default function useMiOferta(ventaId) {
  const refrescar = useRefrescarVentas();
  const { conNormas, hojaNormas } = useNormas();
  const [editando, setEditando] = useState(false);
  const [monto, setMonto] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [autoId, setAutoId] = useState(null);
  const [falta, setFalta] = useState(false);
  const [retirando, setRetirando] = useState(false);
  const { data: mia, isPending, isError, refetch } = useQuery({ queryKey: ['ventas', 'mi-oferta', ventaId], queryFn: () => miOfertaDeVenta(ventaId) });
  const tieneGarage = useGarageAbierto();
  const formulario = !isPending && !isError && (!mia || editando);
  const { data: autos = [] } = useQuery({ queryKey: ['ventas', 'garage'], queryFn: listarGarage, enabled: formulario && tieneGarage });
  const enviar = useMutation({ mutationFn: () => ofertarPorVenta(ventaId, Number(monto), mensaje.trim(), autoId), onSuccess: () => { setEditando(false); refrescar(); } });
  const retirar = useMutation({ mutationFn: () => retirarOfertaDeVenta(ventaId), onSuccess: () => { setRetirando(false); setEditando(false); setMonto(''); refrescar(); } });
  return {
    mia, isPending, isError, refetch, formulario, hojaNormas, setEditando, monto, mensaje, setMensaje, autoId, setAutoId, falta, retirando, setRetirando, enviar, retirar,
    autos: tieneGarage ? autos : [],
    decidida: mia?.estado === 'ACEPTADA' || mia?.estado === 'RECHAZADA',
    ponerMonto: (digitos) => { setMonto(digitos); setFalta(false); },
    editar: (conMonto) => { setMonto(conMonto ? String(Math.round(mia.monto)) : ''); setMensaje(conMonto ? mia.mensaje || '' : ''); setAutoId(mia.vehiculo?.garageVehiculoId ?? null); setEditando(true); },
    mandar: (e) => { e.preventDefault(); if (!(Number(monto) > 0)) { setFalta(true); return; } conNormas(() => enviar.mutate()); },
  };
}
