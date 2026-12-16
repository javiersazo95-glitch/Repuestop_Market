import React, { useState } from 'react';
import { AlertTriangle, Camera, CheckCircle2, Loader2, Package, Star, Store, X } from 'lucide-react';
import { REVIEW_COMMENT_MAX, REVIEW_PHOTOS_MAX, uploadReviewPhotoApi } from '../../services/reviews';
import { rateOrderApi, resolveMediaUrl } from '../../services/api';
import { ROUTES } from '../../routes/paths';
import { FotoVista, Aviso, HojaVista } from '../vista';

const NOTAS = ['Muy mala', 'Mala', 'Regular', 'Buena', 'Muy buena'];

function Estrellas({ nota, onNota, que }) {
  return (
    <div className="vped-estrellas" role="group" aria-label={`Nota para ${que}`}>
      {NOTAS.map((texto, i) => (
        <button key={texto} type="button" className={i < nota ? 'is-puesta' : ''} aria-label={`${i + 1} de 5: ${texto}`} aria-pressed={nota === i + 1} onClick={() => onNota(i + 1)}>
          <Star size={30} fill={i < nota ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
      ))}
      <span>{nota ? NOTAS[nota - 1] : 'Toca una estrella'}</span>
    </div>
  );
}

function Comentario({ valor, onCambio, placeholder, donde, etiqueta }) {
  return (
    <div className="vp-campo">
      <textarea value={valor} onChange={(event) => onCambio(event.target.value)} maxLength={REVIEW_COMMENT_MAX} placeholder={placeholder} aria-label={etiqueta} />
      <small>{donde}{valor ? ` ${valor.length} de ${REVIEW_COMMENT_MAX}.` : ''}</small>
    </div>
  );
}

/**
 * La nota de una compra: una para la tienda y una por repuesto, con comentario y hasta 4 fotos opcionales. Las fotos se
 * suben al elegirlas; al enviar solo viajan sus claves. `items` son los repuestos vivos de esa tienda.
 */
export default function CalificarCompra({ order, usuarioId, tienda, items, onCalificado, onCerrar }) {
  const [notaTienda, setNotaTienda] = useState(0);
  const [comentarioTienda, setComentarioTienda] = useState('');
  const [notas, setNotas] = useState({});
  const [comentarios, setComentarios] = useState({});
  const [fotos, setFotos] = useState({});
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [listo, setListo] = useState(false);

  const todasLasFotos = Object.values(fotos).flat();
  // El backend exige la nota de todos los repuestos de la tienda.
  const completo = notaTienda > 0 && items.length > 0
    && items.every((item) => Number(notas[item.productoId || item.id]) > 0)
    && !todasLasFotos.some((foto) => foto.uploading || foto.error);

  const elegirFotos = async (productoId, lista) => {
    const archivos = Array.from(lista || []).filter((archivo) => archivo.type.startsWith('image/'));
    const quedan = REVIEW_PHOTOS_MAX - (fotos[productoId]?.length || 0);
    const nuevas = archivos.slice(0, Math.max(0, quedan)).map((file, i) => ({ id: `${Date.now()}-${i}`, previewUrl: URL.createObjectURL(file), file, uploading: true }));
    if (!nuevas.length) return;
    const cambiar = (id, cambio) => setFotos((antes) => ({ ...antes, [productoId]: (antes[productoId] || []).map((foto) => (foto.id === id ? { ...foto, ...cambio } : foto)) }));
    setFotos((antes) => ({ ...antes, [productoId]: [...(antes[productoId] || []), ...nuevas].slice(0, REVIEW_PHOTOS_MAX) }));
    await Promise.all(nuevas.map(async (foto) => {
      try {
        const subida = await uploadReviewPhotoApi(usuarioId, order.id, foto.file);
        cambiar(foto.id, { uploading: false, key: subida?.imageKey });
      } catch (err) {
        cambiar(foto.id, { uploading: false, error: err?.message || 'No se pudo subir la foto.' });
      }
    }));
  };
  const quitarFoto = (productoId, id) => setFotos((antes) => {
    const quitada = (antes[productoId] || []).find((foto) => foto.id === id);
    if (quitada?.previewUrl) URL.revokeObjectURL(quitada.previewUrl);
    return { ...antes, [productoId]: (antes[productoId] || []).filter((foto) => foto.id !== id) };
  });

  const enviar = async (event) => {
    event.preventDefault();
    if (ocupado || !completo) return;
    setOcupado(true);
    setError('');
    try {
      if (!usuarioId) throw new Error('No se pudo identificar tu cuenta de usuario.');
      const actualizado = await rateOrderApi(usuarioId, order.id, items.map((item) => {
        const id = item.productoId || item.id;
        return {
          productoId: Number(id) || 0,
          sellerRating: Number(notaTienda),
          productRating: Number(notas[id]),
          sellerComment: comentarioTienda.trim() || undefined,
          productComment: (comentarios[id] || '').trim() || undefined,
          productImageKeys: (fotos[id] || []).map((foto) => foto.key).filter(Boolean),
        };
      }));
      setListo(true);
      // El pedido en pantalla se queda con las notas recién puestas, para que no vuelva a ofrecer calificar.
      if (actualizado) onCalificado?.(actualizado);
      setTimeout(onCerrar, 1600);
    } catch (err) {
      setError(err?.message || 'No se pudo guardar la calificación.');
    } finally {
      setOcupado(false);
    }
  };

  if (listo) {
    return (
      <HojaVista titulo="Calificación guardada" onCerrar={onCerrar}>
        <div className="vped-gracias" role="status"><CheckCircle2 size={46} aria-hidden="true" /><strong>¡Gracias!</strong><p>Tu opinión ayuda a otras personas a comprar bien.</p></div>
      </HojaVista>
    );
  }

  return (
    <HojaVista titulo="¿Cómo te fue con tu compra?" bajada={tienda.name} ancha fijo={ocupado} onCerrar={onCerrar}
      pie={<>
        {/* El error va junto al botón: arriba quedaba fuera de vista en una ventana larga. */}
        {error && <Aviso tono="rojo">{error}</Aviso>}
        <button type="button" className="vp-boton is-suave" onClick={onCerrar} disabled={ocupado}>Ahora no</button>
        <button type="submit" form="vped-calificar" className="vp-boton" disabled={ocupado || !completo}>{ocupado ? <Loader2 size={17} className="spin-icon" aria-hidden="true" /> : <Star size={17} aria-hidden="true" />} Enviar mi opinión</button>
      </>}>
      <form id="vped-calificar" className="vped-formulario" onSubmit={enviar}>
        <Aviso tono="azul">Tu opinión es pública, con tu nombre abreviado y tu foto. No pongas teléfonos, correos, enlaces ni ofensas. <a href={ROUTES.terms} target="_blank" rel="noreferrer">Ver las normas</a></Aviso>
        <section className="vp-caja">
          <header className="vped-nota-cabeza"><span className="vp-ficha-foto"><FotoVista src={tienda.logo} icono={Store} /></span><div><small>La tienda</small><h3>{tienda.name}</h3></div></header>
          <Estrellas nota={notaTienda} onNota={setNotaTienda} que={tienda.name} />
          <Comentario valor={comentarioTienda} onCambio={setComentarioTienda} placeholder="¿Cómo fue la atención y la entrega? (opcional)" donde="Se verá en el perfil de la tienda." etiqueta={`Comentario sobre ${tienda.name}`} />
        </section>
        {items.map((item, i) => {
          const id = item.productoId || item.id || i;
          const nombre = item.nombre || item.productName || item.name || 'Repuesto';
          const foto = resolveMediaUrl(item.imagenUrl || item.imageUrl || item.imageUrls?.[0]);
          const suyas = fotos[id] || [];
          const malas = suyas.find((una) => una.error)?.error;
          return (
            <section key={id} className="vp-caja">
              <header className="vped-nota-cabeza"><span className="vp-ficha-foto"><FotoVista src={foto} icono={Package} /></span><div><small>El repuesto</small><h3>{nombre}</h3></div></header>
              <Estrellas nota={notas[id] || 0} onNota={(nota) => setNotas((antes) => ({ ...antes, [id]: nota }))} que={nombre} />
              <Comentario valor={comentarios[id] || ''} onCambio={(texto) => setComentarios((antes) => ({ ...antes, [id]: texto }))} placeholder="¿Qué te pareció el repuesto? (opcional)" donde="Se verá en la ficha del repuesto." etiqueta={`Comentario sobre ${nombre}`} />
              {suyas.length > 0 && (
                <div className="vped-fotos">
                  {suyas.map((una) => (
                    <div key={una.id} className={una.error ? 'is-mala' : ''}>
                      <img src={una.previewUrl} alt="" />
                      {(una.uploading || una.error) && <span>{una.uploading ? <Loader2 size={20} className="spin-icon" aria-hidden="true" /> : <AlertTriangle size={20} aria-hidden="true" />}</span>}
                      <button type="button" aria-label="Quitar foto" onClick={() => quitarFoto(id, una.id)}><X size={15} aria-hidden="true" /></button>
                    </div>
                  ))}
                </div>
              )}
              {malas && <Aviso tono="rojo">{malas} Quítala o elige otra.</Aviso>}
              {suyas.length < REVIEW_PHOTOS_MAX && (
                <label className="vp-boton is-suave vped-foto-agregar"><Camera size={18} aria-hidden="true" /> {suyas.length ? `Agregar más fotos (${suyas.length} de ${REVIEW_PHOTOS_MAX})` : `Agregar fotos (opcional, hasta ${REVIEW_PHOTOS_MAX})`}
                  <input type="file" accept="image/*" multiple onChange={(event) => { elegirFotos(id, event.target.files); event.target.value = ''; }} />
                </label>
              )}
            </section>
          );
        })}
      </form>
    </HojaVista>
  );
}
