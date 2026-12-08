import React, { useCallback, useEffect, useState } from 'react';
import { getPlanTallerApi } from '../../services/workshopApi';
import ElegirPlanPaso from '../ElegirPlanPaso';
import PlanPopup from '../PlanPopup';
import { usePlanesTaller } from './planesRegistro';

/** Mientras se revisan los documentos: el plan que quedó elegido, con la opción de cambiarlo. */
export default function PlanElegidoTaller() {
  const planes = usePlanesTaller();
  const [codigo, setCodigo] = useState(undefined);
  const [abierto, setAbierto] = useState(false);

  const cargar = useCallback(() => {
    getPlanTallerApi().then((d) => setCodigo(d?.planCodigo || null)).catch(() => {});
  }, []);
  useEffect(cargar, [cargar]);

  if (codigo === undefined || !planes.length) return null;
  const nombre = planes.find((p) => p.codigo === codigo)?.nombre;
  const cerrar = (elegido) => {
    setAbierto(false);
    if (elegido) setCodigo(elegido);
  };

  return (
    <>
      <p style={{ margin: '6px 0 0', fontSize: '13px', color: '#334155' }}>
        {nombre ? <>Plan elegido: <strong>{nombre}</strong>. Se activa al aprobarte.</> : 'Todavía no eliges tu plan.'}{' '}
        <button type="button" className="link-btn" onClick={() => setAbierto(true)}>{nombre ? 'Cambiar' : 'Elegir plan'}</button>
      </p>
      {abierto && (
        <PlanPopup titulo="Elige tu plan" ancho onCerrar={() => cerrar()}>
          <ElegirPlanPaso perfil="TALLER" actualCodigo={codigo} onListo={cerrar} />
        </PlanPopup>
      )}
    </>
  );
}
