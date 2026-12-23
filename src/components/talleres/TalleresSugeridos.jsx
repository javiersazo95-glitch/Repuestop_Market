import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Loader2, Star, Store, Wrench } from 'lucide-react';
import { useTalleresSugeridos } from '../../hooks/useTalleresSugeridos';
import { useAuth } from '../../context/AuthContext';
import { canBookTaller } from '../../utils/tallerBooking';
import { formatDistanceKm } from '../../utils/geoDistance';
import { guardarContextoCompra, itemsDeCompra, itemsVigentes } from '../../utils/talleresSugeridos';
import { ROUTES, tallerPath } from '../../routes/paths';
import '../../styles/talleres-sugeridos.css';

const MAXIMO = 8;

/** Detalle de una compra (comprador): dónde instalar lo comprado, igual que en la app. */
export default function TalleresSugeridos({ pedido, codigo, usuarioId }) {
  // Un taller no reserva en otros talleres: a su cuenta no se le sugieren (igual que en la app).
  const { role } = useAuth();
  const esTaller = role === 'WORKSHOP';
  const hayItems = !esTaller && itemsVigentes(itemsDeCompra(pedido)).length > 0;
  const lista = useTalleresSugeridos(pedido, { usuarioId, activo: hayItems });
  if (!hayItems) return null;

  return (
    <section className="ts-sugeridos" data-testid="talleres-sugeridos" aria-label="Talleres mecánicos sugeridos">
      <header className="ts-cabeza">
        <i aria-hidden="true"><Wrench size={20} /></i>
        <div><h3>Talleres mecánicos sugeridos</h3><small>Instala tu compra</small></div>
      </header>
      {lista === null ? (
        <p className="ts-cargando"><Loader2 size={16} className="spin" aria-hidden="true" /> Buscando talleres…</p>
      ) : lista.length === 0 ? (
        <p className="ts-vacio">Todavía no tenemos un taller que calce con esta compra.</p>
      ) : (
        <ul className="ts-fila">
          {lista.slice(0, MAXIMO).map((sugerido) => {
            const { taller, servicio, marca, distanciaKm } = sugerido;
            const ruta = `${tallerPath(taller)}?compra=${encodeURIComponent(codigo)}`;
            return (
              <li key={taller.id}>
                <Link to={ruta} onClick={() => guardarContextoCompra(sugerido, codigo)} className="ts-tarjeta"
                  aria-label={`${canBookTaller(taller) ? 'Agendar con' : 'Ver perfil de'} ${taller.name}`}>
                  {taller.logo ? <img src={taller.logo} alt="" loading="lazy" /> : <span className="ts-logo" aria-hidden="true"><Store size={22} /></span>}
                  <strong>{taller.name}</strong>
                  {taller.suggestedOnPurchase && <small className="ts-destacado">Promocionado</small>}
                  {taller.reviewsCount > 0 && (
                    <small className="ts-nota"><Star size={12} aria-hidden="true" /> {Number(taller.rating).toFixed(1).replace('.', ',')} ({taller.reviewsCount})</small>
                  )}
                  <small>{[taller.commune, distanciaKm != null ? formatDistanceKm(distanciaKm) : null].filter(Boolean).join(' · ')}</small>
                  <em>{marca ? `Especialista en ${marca}` : servicio}</em>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {lista !== null && <Link to={ROUTES.talleres} className="ts-todos">Ver todos los talleres <ArrowRight size={16} aria-hidden="true" /></Link>}
    </section>
  );
}
