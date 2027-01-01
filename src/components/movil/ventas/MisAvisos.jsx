import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { usePermisoVender } from '../../../hooks/usePermisosCuenta';
import { misVentas } from '../../../services/ventasApi';
import { useAccionesAviso } from '../../ventas/acciones';
import Candado from '../../planes/Candado';
import Contador from '../../planes/Contador';
import { Boton, Cargando, Fallo, Vacio } from '../ui';
import TarjetaVenta from './TarjetaVenta';
import { Pregunta } from './piezas';

/** Los avisos propios, con en qué está cada uno y cómo editarlo, pausarlo o reactivarlo. Sin `onVender` (tienda o taller) no invita a publicar. */
export default function MisAvisos({ onVender, onEditar }) {
  const permiso = usePermisoVender();
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['ventas', 'mias'], queryFn: misVentas });
  const { hacer, ocupado, dialogo } = useAccionesAviso({ Pregunta });
  if (isPending) return <Cargando filas={2} alto={260} />;
  if (isError) return <Fallo titulo="No pudimos cargar tus avisos" onReintentar={refetch} />;
  const cupo = onVender && <Contador clave={permiso} />;
  if (!data.length) return <>{cupo}<Vacio icono="car-sport-outline" titulo="No tienes avisos publicados" accion={onVender && <Boton onClick={onVender}>Vender mi vehículo <Candado clave={permiso} /></Boton>}>Publica desde tu Garage: Repuestín ya tiene los datos de tu auto.</Vacio></>;
  return <div className="av-lista">{dialogo}{cupo}{data.map((v) => <TarjetaVenta key={v.id} venta={v} mio={{ ocupado: ocupado === v.id, onEditar: () => onEditar(v.id), onEstado: (estado) => hacer(v.id, estado) }} />)}</div>;
}
