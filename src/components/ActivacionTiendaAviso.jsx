import React from 'react';
import { Link } from 'react-router-dom';
import { Store } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { getActivacionTiendaApi } from '../services/api';
import { ROUTES } from '../routes/paths';
import { fechaLarga } from '../utils/activacionTienda';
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
  const esActual = data?.modelo === 'LEGADO';
  const porActivar = Boolean(data?.pendienteActivacion && data.aprobada && !esActual);
  const baja = Boolean(data?.bajaEnCurso);
  const plazo = impaga ? data.plazoHasta : null;
  // Tienda actual (D23): año sin mensualidad por terminar, plazo para inscribir la tarjeta o tienda oculta.
  const actual = esActual && Boolean(data.finGratis) && !data.estadoSuscripcion;
  const actualOculta = actual && Boolean(data.pendienteActivacion);
  const actualPlazo = actual && !actualOculta && Boolean(data.plazoSinTarjetaHasta);
  const actualPorTerminar = actual && !actualOculta && !actualPlazo && Boolean(data.inscripcionAbierta);
  if (!impaga && !porActivar && !baja && !actualOculta && !actualPlazo && !actualPorTerminar) return null;
  if (actualOculta || actualPlazo || actualPorTerminar) {
    return (
      <div className="at-banner" role="status">
        <Store size={22} aria-hidden="true" />
        <div>
          <strong>{actualOculta ? 'Tu tienda dejó de verse en RepuesTop'
            : actualPlazo ? 'Inscribe tu tarjeta para seguir' : 'Tu año sin mensualidad está por terminar'}</strong>
          <p>{actualOculta ? 'Inscribe tu tarjeta para volver a vender. Los pedidos ya pagados siguen en curso.'
            : actualPlazo ? `Tienes hasta el ${fechaLarga(data.plazoSinTarjetaHasta)} para inscribirla; después tu tienda se oculta.`
              : `Termina el ${fechaLarga(data.finGratis)}. No pagas implementación.`}</p>
        </div>
        <Link className="at-boton at-boton-principal" to={ROUTES.activateStore}>Inscribir mi tarjeta</Link>
      </div>
    );
  }

  return (
    <div className="at-banner" role="status">
      <Store size={22} aria-hidden="true" />
      <div>
        <strong>{baja ? 'Tu baja está en curso' : plazo ? 'Tienes una mensualidad pendiente' : impaga ? 'Tu tienda dejó de verse en RepuesTop' : 'Tu tienda aún no se ve en RepuesTop'}</strong>
        <p>{baja
          ? 'Tu catálogo está oculto. Termina lo pendiente o cancela la baja.'
          : plazo
          ? `Paga hasta el ${fechaLarga(plazo)} para que tu tienda no se oculte.`
          : impaga
          ? 'Tienes una mensualidad pendiente. Ponte al día para volver a vender.'
          : 'Ya aprobamos tus documentos. Actívala para publicar tus productos y vender.'}</p>
      </div>
      <Link className="at-boton at-boton-principal" to={ROUTES.activateStore}>{baja ? 'Ver mi plan' : impaga ? 'Ponerme al día' : 'Activar mi tienda'}</Link>
    </div>
  );
}
