import React from 'react';
import { Link } from 'react-router-dom';
import { Store } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { getActivacionTiendaApi } from '../services/api';
import { ROUTES } from '../routes/paths';
import '../styles/activar-tienda.css';

/** Aviso en el resumen del perfil mientras la tienda no se ve: aprobada sin activar o con la mensualidad impaga. */
export default function ActivacionTiendaAviso({ sellerId }) {
  const { data } = useQuery({
    queryKey: ['activacion-tienda', sellerId],
    queryFn: () => getActivacionTiendaApi(sellerId),
    enabled: Boolean(sellerId),
    staleTime: 60 * 1000,
  });

  const impaga = data?.estadoSuscripcion === 'IMPAGA';
  const porActivar = Boolean(data?.pendienteActivacion && data.aprobada);
  const baja = Boolean(data?.bajaEnCurso);
  if (!impaga && !porActivar && !baja) return null;

  return (
    <div className="at-banner" role="status">
      <Store size={22} aria-hidden="true" />
      <div>
        <strong>{baja ? 'Tu baja está en curso' : impaga ? 'Tu tienda dejó de verse en RepuesTop' : 'Tu tienda aún no se ve en RepuesTop'}</strong>
        <p>{baja
          ? 'Tu catálogo está oculto. Termina lo pendiente o cancela la baja.'
          : impaga
          ? 'Tienes una mensualidad pendiente. Ponte al día para volver a vender.'
          : 'Ya aprobamos tus documentos. Actívala para publicar tus productos y vender.'}</p>
      </div>
      <Link className="at-boton at-boton-principal" to={ROUTES.activateStore}>{baja ? 'Ver mi plan' : impaga ? 'Ponerme al día' : 'Activar mi tienda'}</Link>
    </div>
  );
}
