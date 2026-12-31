import React, { useEffect, useState } from 'react';
import { Store } from 'lucide-react';
import { Link } from 'react-router-dom';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { pagarPlanTallerPath, profilePath } from '../../routes/paths';
import { getPlanTallerApi } from '../../services/workshopApi';
import { Aviso } from '../vista';

/** Aviso del taller sin plan: el que dejó elegido, en revisión o por activar, que está en el Gratis, o su mensualidad impaga. */
export default function PlanTallerAviso() {
  const [datos, setDatos] = useState(null);
  const { permitido } = usePermisosCuenta();

  useEffect(() => {
    let vivo = true;
    getPlanTallerApi().then((d) => { if (vivo) setDatos(d); }).catch(() => {});
    return () => { vivo = false; };
  }, []);

  if (!datos?.planActivo) return null;
  const impaga = datos.estadoSuscripcion === 'IMPAGA';
  if (datos.estadoSuscripcion && datos.estadoSuscripcion !== 'PENDIENTE' && !impaga) return null;
  const plan = (datos.planes || []).find((p) => p.codigo === datos.planCodigo);
  // Sin nada elegido, solo si su plan de hoy no recibe citas: quien sigue con lo de antes no tiene nada que hacer.
  if (!impaga && !plan && !(datos.aprobado && !permitido('citas.max_mes'))) return null;

  const titulo = impaga ? 'Tienes una mensualidad pendiente'
    : plan ? `Elegiste el plan ${plan.nombre}` : 'Con el plan Gratis no recibes citas en línea';
  const texto = impaga ? 'Ponte al día para seguir recibiendo citas.'
    : !plan ? 'Tu taller aparece en el buscador con cualquier plan. Con uno pagado recibes citas en línea.'
      : datos.aprobado ? 'Ya aprobamos tus documentos. Actívalo para recibir citas.' : 'Lo activas cuando aprobemos tus documentos. Hoy no pagas nada.';

  // Con el plan ya elegido va directo a pagarlo; sin elegir, «Mi plan» lleva a los planes.
  const destino = plan && datos.aprobado && !impaga ? pagarPlanTallerPath(plan.codigo) : profilePath('diagnostico');

  // Va también sobre «Mi taller», que no es un `.vp`: aquí se trae el suyo.
  return (
    <div className="vp" role="status">
      <Aviso tono={impaga ? 'ambar' : 'azul'} icono={Store} titulo={titulo}
        accion={<Link className="vp-boton" to={destino}>{impaga ? 'Ponerme al día' : plan && datos.aprobado ? 'Activar mi plan' : 'Ver los planes'}</Link>}>
        {texto}
      </Aviso>
    </div>
  );
}
