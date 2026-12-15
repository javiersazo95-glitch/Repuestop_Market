import React, { useEffect, useState } from 'react';
import { Store } from 'lucide-react';
import { getPlanTallerApi } from '../../services/workshopApi';
import '../../styles/activar-tienda.css';

/** Aviso del taller mientras no se ve: plan elegido en revisión, aprobado sin activar o mensualidad impaga. */
export default function PlanTallerAviso({ onOpenPlan }) {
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

  return (
    <div className="at-banner" role="status">
      <Store size={22} aria-hidden="true" />
      <div>
        <strong>{titulo}</strong>
        <p>{texto}</p>
      </div>
      <button type="button" className="at-boton at-boton-principal" onClick={onOpenPlan}>
        {impaga ? 'Ponerme al día' : datos.aprobado ? 'Activar mi plan' : 'Ver mi plan'}
      </button>
    </div>
  );
}
