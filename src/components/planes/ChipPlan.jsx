import React from 'react';
import { Crown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useResumenPlan } from '../../hooks/useResumenPlan';
import '../../styles/resumen-plan.css';

/**
 * El plan de la cuenta en su perfil, con los días que quedan; al tocarlo abre «Mi plan». `corona`: la tienda es Fundadora. Con los
 * planes apagados queda solo la corona, si la tiene.
 */
export default function ChipPlan({ corona = false, className = '' }) {
  const plan = useResumenPlan();
  const clase = `rp-chip ${className}`;
  if (!plan) return corona ? <span className={clase}><Crown size={14} aria-hidden="true" /> Fundador</span> : null;
  return (
    <Link className={clase} to={plan.ruta}>
      {corona && <Crown size={14} role="img" aria-label="Fundador." />}{plan.texto}
    </Link>
  );
}
