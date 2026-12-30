import React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { usePlanGarage } from '../../hooks/usePlanGarage';
import { profilePath } from '../../routes/paths';
import { obtenerInformeExterno, obtenerMiInforme } from '../../services/garageApi';
import { frase } from '../../utils/datosInforme';
import { fechaInforme } from '../../utils/informes';
import { K } from '../garage/comun';
import { Cargando } from '../vista';
import FilasInforme from './FilasInforme';

/** Lo que no está ya en los cuadros de los papeles. */
const SECCIONES = ['pasadas-sin-tag', 'revisiones', 'soap', 'remates'];
const deAqui = (lista) => lista.filter((x) => SECCIONES.includes(x.seccion));
const pendientes = (informe) => deAqui(informe.secciones).filter((s) => s.estado === 'PENDIENTE');

/**
 * Lo que el plan revisa del auto propio: pasadas sin TAG, revisiones, SOAP y remates. Pide solo lo que falta consultar. En el
 * plan gratis cuenta qué trae el Medio; si no hay quien lo entregue, no aparece.
 */
export default function TambienRevisamos({ id }) {
  const ir = useNavigate();
  const cache = useQueryClient();
  const { plan } = usePlanGarage();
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
      return obtenerMiInforme(id).catch(() => primero);
    },
  });
  if (!informe) return null;
  const mias = deAqui(informe.secciones);
  if (mias.length && mias.every((s) => s.estado === 'BLOQUEADO')) {
    if (!plan?.conLimites) return null;
    return (
      <div className="vp inf">
        <section className="vp-caja">
          <h3>También podemos revisar</h3>
          <p className="inf-nota">{frase(mias.map((s) => s.seccion))}. Incluido desde el plan Medio.</p>
          <button type="button" className="vp-boton is-suave" onClick={() => ir(profilePath('planes'))}>Ver los planes</button>
        </section>
      </div>
    );
  }
  const consultando = isFetching && pendientes(informe).length > 0;
  const filas = deAqui(informe.filas);
  if (!consultando && filas.every((f) => f.tono === 'SIN_DATO')) return null;
  const fecha = filas.map((f) => f.consultadoAt || '').sort().at(-1);
  return (
    <div className="vp inf">
      <section className="vp-caja">
        <h3>También revisamos</h3>
        {filas.length > 0 && <FilasInforme filas={filas} />}
        {consultando && <Cargando filas={1} texto="Consultando…" />}
        {mias.some((s) => s.simulado) && <p className="inf-ejemplo">Datos de ejemplo: no son de tu vehículo.</p>}
        {fecha && <p className="inf-nota">Revisado el {fechaInforme(fecha)}. TAG cada 15 días; lo demás, cada 6 meses.</p>}
      </section>
    </div>
  );
}
