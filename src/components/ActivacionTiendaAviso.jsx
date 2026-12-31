import React from 'react';
import { Link } from 'react-router-dom';
import { Store } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { getActivacionTiendaApi } from '../services/api';
import { ROUTES } from '../routes/paths';
import { fechaLarga } from '../utils/activacionTienda';
import '../styles/activar-tienda.css';

/** El aviso que le corresponde a la tienda: { titulo, texto, boton } o nulo si no tiene nada que hacer. */
function avisoDe(datos) {
  if (!datos) return null;
  if (datos.bajaEnCurso) return { titulo: 'Tu baja está en curso', texto: 'Tu catálogo está oculto. Termina lo pendiente o cancela la baja.', boton: 'Ver mi plan' };
  if (datos.estadoSuscripcion === 'IMPAGA') {
    return {
      titulo: 'Tienes una mensualidad pendiente',
      texto: datos.plazoHasta ? `Paga hasta el ${fechaLarga(datos.plazoHasta)}. Si no, tu tienda pasa al plan Gratis.` : 'Terminó tu plazo para pagar: tu tienda pasa al plan Gratis.',
      boton: 'Ponerme al día',
    };
  }
  if (datos.modelo === 'LEGADO') {
    return datos.finGratis && datos.ofertas?.length > 0 && {
      titulo: 'RepuesTop ahora tiene planes',
      texto: `Hasta el ${fechaLarga(datos.finGratis)} sigues con tus condiciones de hoy. Después tu tienda pasa sola al plan Gratis.`,
      boton: 'Ver los planes',
    };
  }
  return datos.pendienteActivacion && datos.aprobada && {
    titulo: 'Falta pagar tu plan', texto: 'Ya aprobamos tus documentos. Paga tu plan o parte en el Gratis para que tu tienda se vea.', boton: 'Elegir mi plan',
  };
}

/** Aviso en el resumen del perfil cuando la tienda tiene algo pendiente con su plan. */
export default function ActivacionTiendaAviso({ sellerId }) {
  const { data } = useQuery({
    queryKey: ['activacion-tienda', sellerId],
    queryFn: () => getActivacionTiendaApi(sellerId),
    enabled: Boolean(sellerId),
    staleTime: 60 * 1000,
  });
  const aviso = avisoDe(data);
  if (!aviso) return null;
  return (
    <div className="at-banner" role="status">
      <Store size={22} aria-hidden="true" />
      <div>
        <strong>{aviso.titulo}</strong>
        <p>{aviso.texto}</p>
      </div>
      <Link className="at-boton at-boton-principal" to={ROUTES.activateStore}>{aviso.boton}</Link>
    </div>
  );
}
