import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Clock, CreditCard, MapPin, MessageCircleMore, Share2, ShieldCheck, Star, Truck } from 'lucide-react';
import { qk } from '../services/queryKeys';
import { EMPTY_REVIEWS, formatRating, getReviewsApi } from '../services/reviews';
import { resumenDespacho } from '../utils/despachoTienda';
import ReviewStars from './reviews/ReviewStars';
import '../styles/reviews.css';
import '../styles/tienda-perfil.css';

/** Una fila de la columna de datos. */
export function Dato({ Icono, titulo, children }) {
  return (
    <section className="tp-dato">
      <Icono size={26} strokeWidth={1.8} aria-hidden="true" />
      <div>
        <h2>{titulo}</h2>
        {children}
      </div>
    </section>
  );
}

const porcentaje = (cantidad, total) => {
  const valor = (cantidad / total) * 100;
  return valor > 0 && valor < 1 ? '<1 %' : `${Math.round(valor)} %`;
};

/** La nota y cuantas opiniones hay de cada una. `kind`: 'store' o 'workshop'. */
export function Calificacion({ kind = 'store', id, titulo = 'Calificación de la tienda', vacio = 'Las escriben los compradores al recibir su pedido.', onOpiniones }) {
  const { data = EMPTY_REVIEWS } = useQuery({
    queryKey: qk.reviews(kind, id, 1),
    queryFn: ({ signal }) => getReviewsApi(kind, id, { size: 1, signal }),
    enabled: Boolean(id),
    staleTime: 60000,
  });

  return (
    <section className="tp-tarjeta tp-calificacion" aria-label={titulo}>
      <h2><Star size={22} aria-hidden="true" /> {titulo}</h2>
      {data.total === 0 ? <p>Aún no hay opiniones. {vacio}</p> : (
        <div>
          <button type="button" onClick={onOpiniones} title="Ver las opiniones">
            <ReviewStars value={data.average} size={18} />
            <strong>{formatRating(data.average)}<small>/5</small></strong>
            <span>{data.total.toLocaleString('es-CL')} {data.total === 1 ? 'opinión' : 'opiniones'}</span>
          </button>
          <ul>
            {[5, 4, 3, 2, 1].map((nota) => {
              const cantidad = Number(data.distribution[nota] || 0);
              return (
                <li key={nota} aria-label={`${nota} estrellas: ${porcentaje(cantidad, data.total)}`}>
                  <span>{nota} <Star size={14} aria-hidden="true" /></span>
                  <i><b style={{ width: `${(cantidad / data.total) * 100}%` }} /></i>
                  <em>{porcentaje(cantidad, data.total)}</em>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

/** La columna de la derecha: ayuda, horario, ubicacion, envios, pago, garantia y calificacion. */
export default function TiendaLateral({ tienda, sobre, vistas, patente, redes, reportar }) {
  const despacho = resumenDespacho(tienda.metodosEnvio);
  const conUbicacion = tienda.ciudad && tienda.ciudad !== 'Chile';

  return (
    <aside className="tp-lateral" aria-label="Datos de la tienda">
      <div className="tp-tarjeta tp-datos">
        <section className="tp-ayuda">
          <MessageCircleMore size={50} strokeWidth={1.6} aria-hidden="true" />
          <div>
            <h2>¿Necesitas ayuda?</h2>
            <p>Consulta a la tienda por el repuesto que buscas</p>
          </div>
          <button type="button" onClick={() => vistas.abrir('preguntas')}>Escríbenos por RepuesTop <ChevronRight size={18} aria-hidden="true" /></button>
        </section>

        <section className="tp-patente" aria-label="Busca por patente">
          <h2>¿Le sirve a tu vehículo?</h2>
          {patente}
        </section>

        {sobre?.horario && (
          <Dato Icono={Clock} titulo="Horario de atención">
            {sobre.horario.split(';').map((tramo) => tramo.trim()).filter(Boolean).map((tramo) => <p key={tramo}>{tramo}</p>)}
          </Dato>
        )}
        {conUbicacion && (
          <Dato Icono={MapPin} titulo="Ubicación">
            <p>{tienda.ciudad}</p>
            {/* Solo la comuna: la direccion exacta puede ser el domicilio del dueño. */}
            <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${tienda.ciudad}, Chile`)}`} target="_blank" rel="noopener noreferrer">
              Ver en el mapa <ChevronRight size={15} aria-hidden="true" />
            </a>
          </Dato>
        )}
        <Dato Icono={Truck} titulo="Envíos">
          <p>{despacho.titulo}</p>
          <p>{despacho.detalle}</p>
        </Dato>
        <Dato Icono={CreditCard} titulo="Medios de pago">
          <ul className="tp-pagos"><li>Flow</li><li>Webpay</li><li>Crédito y débito</li></ul>
        </Dato>
        <Dato Icono={ShieldCheck} titulo="Garantía y devoluciones">
          <p>Compra segura y respaldo en tus repuestos.</p>
          <button type="button" onClick={() => vistas.abrir('politicas')}>Ver políticas <ChevronRight size={15} aria-hidden="true" /></button>
        </Dato>
        {redes && <Dato Icono={Share2} titulo="Redes sociales">{redes}</Dato>}
      </div>
      <Calificacion id={tienda.id} onOpiniones={() => vistas.abrir('opiniones')} />
      {reportar}
    </aside>
  );
}
