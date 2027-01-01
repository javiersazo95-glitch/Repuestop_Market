import React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useContador, usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { obtenerInformeExterno, obtenerMiInforme } from '../../services/garageApi';
import { frase } from '../../utils/datosInforme';
import { fechaInforme } from '../../utils/informes';
import { avisarGuardado } from '../../utils/permisosTienda';
import { K } from '../garage/comun';
import Candado from '../planes/Candado';
import Contador from '../planes/Contador';
import { Cargando } from '../vista';
import FilasInforme from './FilasInforme';

/** Lo que no está ya en los cuadros de los papeles. */
const SECCIONES = ['pasadas-sin-tag', 'revisiones', 'soap', 'remates'];
const deAqui = (lista) => lista.filter((x) => SECCIONES.includes(x.seccion));
const pendientes = (informe) => deAqui(informe.secciones).filter((s) => s.estado === 'PENDIENTE');

/**
 * Lo que el plan revisa del auto propio: pasadas sin TAG, revisiones, SOAP y remates. Pide solo lo que falta consultar. En el
 * plan que no lo trae cuenta con cuál lo tiene; si no hay quien lo entregue, no aparece.
 */
export default function TambienRevisamos({ id }) {
  const cache = useQueryClient();
  const { permitido, conCandado } = usePermisosCuenta();
  const cupo = useContador('informes.autos_mes');
  const clave = K.de(id, 'informe-externo');
  const { data: informe, isFetching } = useQuery({
    queryKey: clave,
    staleTime: 10 * 60_000,
    retry: false,
    queryFn: async () => {
      const primero = await obtenerMiInforme(id);
      const faltan = pendientes(primero);
      if (!faltan.length) return primero;
      // Lo que ya se sabe se muestra mientras responde el resto, que puede tardar.
      cache.setQueryData(clave, primero);
      await Promise.allSettled(faltan.map((s) => obtenerInformeExterno(id, s.seccion)));
      // Un auto nuevo usa un cupo del mes; el contador se lee otra vez.
      avisarGuardado();
      return obtenerMiInforme(id).catch(() => primero);
    },
  });
  if (!informe) return null;
  const mias = deAqui(informe.secciones);
  if (mias.length && mias.every((s) => s.estado === 'BLOQUEADO')) {
    if (permitido('avisos.multas_robo')) return null;
    return (
      <div className="vp inf">
        <section className="vp-caja">
          <h3>También podemos revisar</h3>
          <p className="inf-nota">{frase(mias.map((s) => s.seccion))}.</p>
          <button type="button" className="vp-boton is-suave" onClick={conCandado('avisos.multas_robo').onClick}>Ver los planes <Candado clave="avisos.multas_robo" /></button>
        </section>
      </div>
    );
  }
  const consultando = isFetching && pendientes(informe).length > 0;
  const filas = deAqui(informe.filas);
  const contador = cupo && <><Contador clave="informes.autos_mes" chico /><p className="inf-nota">Revisar de nuevo un auto que ya revisamos no descuenta.</p></>;
  // Sin cupo para un auto nuevo no llega ningún dato: el contador lleno dice por qué.
  if (!consultando && filas.every((f) => f.tono === 'SIN_DATO')) return cupo?.lleno && mias.length ? <div className="vp inf"><section className="vp-caja"><h3>También revisamos</h3>{contador}</section></div> : null;
  const fecha = filas.map((f) => f.consultadoAt || '').sort().at(-1);
  return (
    <div className="vp inf">
      <section className="vp-caja">
        <h3>También revisamos</h3>
        {contador}
        {filas.length > 0 && <FilasInforme filas={filas} />}
        {consultando && <Cargando filas={1} texto="Consultando…" />}
        {mias.some((s) => s.simulado) && <p className="inf-ejemplo">Datos de ejemplo: no son de tu vehículo.</p>}
        {fecha && <p className="inf-nota">Revisado el {fechaInforme(fecha)}. TAG cada 15 días; lo demás, cada 6 meses.</p>}
      </section>
    </div>
  );
}
