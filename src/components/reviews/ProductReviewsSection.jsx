import React, { forwardRef, useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { ChevronRight, MessageSquareText, Star } from 'lucide-react';
import ReviewCard from './ReviewCard';
import ReviewSummary from './ReviewSummary';
import ReviewsModal from './ReviewsModal';
import { qk } from '../../services/queryKeys';
import { EMPTY_REVIEWS, getReviewsApi, reviewCountLabel } from '../../services/reviews';
import '../../styles/reviews.css';

const PREVIEW_COUNT = 3;
/** En una pestaña propia: cuantas se muestran de entrada y cuantas suma cada «Ver más». */
const POR_TANDA = 5;

/**
 * Opiniones del producto en la ficha, bajo las preguntas: resumen y las primeras opiniones
 * (primero las que traen comentario o fotos); "Ver todas" abre el popup completo. La nota del
 * producto de arriba baja hasta aca.
 */
/** La seccion dentro de una pestaña: sin ventana, con un tope a la vista y «Ver más» en la misma pagina. */
export function OpinionesEnPagina({ kind, id, title, emptyText }) {
  const { data, isLoading, isError, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ['opiniones-en-pagina', kind, id],
    queryFn: ({ pageParam, signal }) => getReviewsApi(kind, id, { page: pageParam, size: POR_TANDA, signal }),
    initialPageParam: 0,
    getNextPageParam: (ultima) => (ultima.hasMore ? ultima.page + 1 : undefined),
    enabled: Boolean(id),
    staleTime: 60000,
  });
  const resumen = data?.pages[0] || EMPTY_REVIEWS;
  const opiniones = (data?.pages || []).flatMap((pagina) => pagina.items);

  return (
    <section className="rv-section" aria-label={title}>
      <div className="rv-section-head">
        <h2><Star size={18} /> {title}</h2>
        {resumen.total > 0 && <span>{reviewCountLabel(resumen.total)}</span>}
      </div>
      {isLoading ? (
        <p className="rv-muted">Cargando opiniones...</p>
      ) : isError && opiniones.length === 0 ? (
        <>
          <p className="rv-muted">No se pudieron cargar las opiniones.</p>
          <button type="button" className="rv-outline-btn" onClick={() => refetch()}>Reintentar</button>
        </>
      ) : resumen.total === 0 ? (
        <div className="rv-empty">
          <MessageSquareText size={22} />
          <span><strong>Aún no hay opiniones</strong><small>{emptyText}</small></span>
        </div>
      ) : (
        <>
          <ReviewSummary data={resumen} />
          <div className="rv-list">
            {opiniones.map((review) => <ReviewCard key={review.id} review={review} kind={kind} />)}
          </div>
          {hasNextPage && (
            <button type="button" className="rv-outline-btn" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
              {isFetchingNextPage ? 'Cargando...' : 'Ver más opiniones'}
            </button>
          )}
        </>
      )}
    </section>
  );
}

const ProductReviewsSection = forwardRef(function ProductReviewsSection({
  productId,
  productName,
  // `kind="workshop"`: la misma seccion en el perfil del taller (`productId` es el del taller).
  kind = 'product',
  title = 'Opiniones del producto',
  emptyText = 'Las dejan los compradores después de recibir este repuesto',
}, ref) {
  const [modalOpen, setModalOpen] = useState(false);
  const { data = EMPTY_REVIEWS, isLoading } = useQuery({
    queryKey: qk.reviews(kind, productId, PREVIEW_COUNT),
    queryFn: ({ signal }) => getReviewsApi(kind, productId, { size: PREVIEW_COUNT, signal }),
    enabled: Boolean(productId),
    staleTime: 60000,
  });

  return (
    <section className="rv-section" ref={ref} aria-labelledby="rv-section-title">
      <div className="rv-section-head">
        <h2 id="rv-section-title"><Star size={18} /> {title}</h2>
        {data.total > 0 && <span>{reviewCountLabel(data.total)}</span>}
      </div>
      {isLoading ? (
        <p className="rv-muted">Cargando opiniones...</p>
      ) : data.total === 0 ? (
        <div className="rv-empty">
          <MessageSquareText size={22} />
          <span><strong>Aún no hay opiniones</strong><small>{emptyText}</small></span>
        </div>
      ) : (
        <>
          <ReviewSummary data={data} />
          <div className="rv-list">
            {data.items.map((review) => <ReviewCard key={review.id} review={review} kind={kind} />)}
          </div>
          {data.total > data.items.length && (
            <button type="button" className="rv-outline-btn" onClick={() => setModalOpen(true)}>
              Ver las {data.total} opiniones <ChevronRight size={15} />
            </button>
          )}
        </>
      )}
      <ReviewsModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        kind={kind}
        id={productId}
        title={title}
        subtitle={productName}
      />
    </section>
  );
});

export default ProductReviewsSection;
