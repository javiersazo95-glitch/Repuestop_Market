import React from 'react';
import { useContador, usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { textoSaldo } from '../../utils/informes';
import Contador from '../planes/Contador';

/**
 * Cuántos informes le quedan, arriba de donde se piden. Con un plan rigiendo es el contador de siempre; a quien solo tiene
 * comprados (o no le rige ninguno) se le dice cuántos puede usar.
 */
export default function ContadorInformes({ saldo }) {
  const { permitido, porAprobar } = usePermisosCuenta();
  const cupo = useContador('informes.mes');
  if (cupo || (!permitido('informes.mes') && !saldo?.comprados && !porAprobar)) return <Contador clave="informes.mes" />;
  const texto = saldo ? textoSaldo(saldo) : '';
  return texto ? <p className="inf-saldo">{texto}</p> : null;
}
