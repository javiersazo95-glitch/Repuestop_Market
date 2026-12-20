import React, { useEffect, useState } from 'react';
import { Store } from 'lucide-react';
import { Link } from 'react-router-dom';
import { pagarPlanTallerPath, profilePath } from '../../routes/paths';
import { getPlanTallerApi } from '../../services/workshopApi';
import { Aviso } from '../vista';

/** Aviso del taller mientras no se ve: plan elegido en revisión, aprobado sin activar o mensualidad impaga. */
export default function PlanTallerAviso() {
  const [datos, setDatos] = useState(null);

  useEffect(() => {
    let vivo = true;
    getPlanTallerApi().then((d) => { if (vivo) setDatos(d); }).catch(() => {});
    return () => { vivo = false; };
  }, []);

  if (!datos?.planActivo) return null;
  const impaga = datos.estadoSuscripcion === 'IMPAGA';
  if (datos.estadoSuscripcion && datos.estadoSuscripcion !== 'PENDIENTE' && !impaga) return null;
  const plan = (datos.planes || []).find((p) => p.codigo === datos.planCodigo);
  if (!impaga && !datos.aprobado && !plan) return null;

  const titulo = impaga ? 'Tienes una mensualidad pendiente'
    : datos.aprobado ? 'Tu taller aún no aparece en el buscador' : `Elegiste el plan ${plan.nombre}`;
  const texto = impaga ? 'Ponte al día para seguir recibiendo citas.'
    : datos.aprobado ? `Ya aprobamos tus documentos. Activa tu plan${plan ? ` ${plan.nombre}` : ''} para recibir citas.`
      : 'Lo activas cuando aprobemos tus documentos. Hoy no pagas nada.';

  // Con el plan ya elegido va directo a pagarlo; sin elegir, «Mi plan» lleva a los planes.
  const destino = plan && datos.aprobado && !impaga ? pagarPlanTallerPath(plan.codigo) : profilePath('diagnostico');

  // Va también sobre «Mi taller», que no es un `.vp`: aquí se trae el suyo.
  return (
    <div className="vp" role="status">
      <Aviso tono={impaga ? 'ambar' : 'azul'} icono={Store} titulo={titulo}
        accion={<Link className="vp-boton" to={destino}>{impaga ? 'Ponerme al día' : datos.aprobado ? 'Activar mi plan' : 'Ver los planes'}</Link>}>
        {texto}
      </Aviso>
    </div>
  );
}
