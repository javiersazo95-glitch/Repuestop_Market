import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, Edit3, Loader2, MessageCircleQuestion, Package, PackageX, Pause, Play, Share2, Trash2, TriangleAlert, Trophy } from 'lucide-react';
import { resolveMediaUrl } from '../services/api';
import { productPath } from '../routes/paths';
import { getProductTopStatus, topExpiryDateLabel } from '../utils/productTop';
import { plural } from '../utils/consejosPerfil';
import { situacionRepuesto } from '../utils/situacionRepuesto';
import { shareLink } from '../utils/shareLink';
import ProductTopBadge from './ProductTopBadge';
import Candado from './planes/Candado';
import { Estado, Ficha } from './vista';

const pesos = (valor) => `$${Number(valor || 0).toLocaleString('es-CL')}`;

const ESTADOS = {
  paused: { tono: 'gris', icono: Pause, texto: () => 'En pausa' },
  out: { tono: 'rojo', icono: PackageX, texto: () => 'Se agotó' },
  low: { tono: 'ambar', icono: TriangleAlert, texto: (n) => (n === 1 ? 'Queda 1' : `Quedan ${n}`) },
  active: { tono: 'verde', icono: CheckCircle2, texto: (n) => `${n.toLocaleString('es-CL')} disponibles` },
};

/** Un repuesto de «Mis repuestos». Tocarlo abre su formulario. */
export default function CatalogCard({
  product, onSelectProduct, questionCount, onOpenQuestions, onToggleTop, isUpdatingTop = false, onTogglePause, isUpdatingPause = false, onDelete, isDeleting = false,
}) {
  const [abierta, setAbierta] = useState(false);
  const [aviso, setAviso] = useState('');
  if (!product) return null;

  const titulo = product.nombrePublicado || product.repuestoNombre || product.nombre || 'Repuesto sin título';
  const codigo = product.skuProveedor || product.sku || product.codigoSKU || product.repuestoSku;
  const marca = product.marcaRepuesto || product.marca || product.productBrand;
  const categoria = product.categoria || product.categoriaNombre || product.category;
  const precio = Number(product.precio || 0);
  const antes = Number(product.precioAnterior || 0);
  const oferta = Number(product.precioOferta || 0);
  const unidades = Number(product.stock ?? 0);
  const preguntas = Number(questionCount ?? 0);
  const foto = resolveMediaUrl(product.imageUrls?.[0] || product.imagenUrl || product.photoUri || product.imagenes?.[0]?.url);
  const top = getProductTopStatus(product);
  const esTop = top.state === 'active';
  const situacion = situacionRepuesto(product);
  const pausado = situacion === 'paused';
  const falta = situacion === 'out' || situacion === 'low';
  const { tono, icono, texto } = ESTADOS[situacion];
  const pideCotizar = product.pricingMode === 'QUOTE_ONLY';

  const compartir = async () => {
    // El id del inventario es el mismo de la ficha pública.
    const resultado = await shareLink({ url: productPath({ id: product.id, titulo }), title: titulo, text: `${titulo} en RepuesTop` });
    setAviso(resultado === 'copied' ? 'Enlace copiado' : resultado === 'failed' ? 'No se pudo compartir' : '');
  };

  return (
    <Ficha
      className={`vr-repuesto ${pausado ? 'is-pausa' : ''}`}
      foto={foto ? <FotoRepuesto src={foto} /> : undefined}
      icono={Package}
      arriba={[categoria, marca].filter(Boolean).join(' · ')}
      titulo={titulo}
      datos={codigo && `Código ${codigo}`}
      estado={<Estado tono={tono} icono={icono}>{texto(unidades)}</Estado>}
      precio={pideCotizar || precio <= 0 ? <span className="vr-sin-precio">Te piden el precio</span> : pesos(precio)}
      precioNota={oferta > 0 && oferta < precio ? `En promoción a ${pesos(oferta)}` : antes > precio && precio > 0 ? <>Antes <s>{pesos(antes)}</s></> : null}
      onAbrir={() => onSelectProduct?.(product)}
      acciones={(
        <>
          {pausado && onTogglePause ? (
            <button type="button" className="vp-boton is-verde" disabled={isUpdatingPause} onClick={() => onTogglePause(product, false)}>
              {isUpdatingPause ? <Loader2 size={16} className="spin-icon" /> : <Play size={16} aria-hidden="true" />} Volver a vender
            </button>
          ) : (
            <button type="button" className="vp-boton" onClick={() => onSelectProduct?.(falta ? { ...product, pasoInicial: 'venta' } : product)}>
              <Edit3 size={16} aria-hidden="true" /> {falta ? 'Cambiar cuántos tienes' : 'Editar'}
            </button>
          )}
          <button type="button" className="vp-enlace vr-mas" aria-expanded={abierta} onClick={() => { setAbierta((v) => !v); setAviso(''); }}>
            Más opciones{preguntas > 0 && <b>{preguntas}</b>} <ChevronDown size={16} aria-hidden="true" />
          </button>
        </>
      )}
    >
      {top.state !== 'none' && (
        <p className="vr-top">
          {esTop ? <ProductTopBadge compact /> : <Trophy size={17} aria-hidden="true" />}
          {esTop ? `Promocionado${top.daysLeft ? ` · ${top.daysLeft === 1 ? 'queda 1 día' : `quedan ${top.daysLeft} días`}` : ''}` : top.state === 'sin-precio' ? 'Sin precio no sale primero. Ponle precio y sigue promocionado' : `Dejó de estar promocionado${topExpiryDateLabel(top) ? ` el ${topExpiryDateLabel(top)}` : ''}`}
        </p>
      )}
      {abierta && (
        <div className="vr-opciones">
          {(falta || pausado) && <button type="button" className="vp-enlace" onClick={() => onSelectProduct?.(product)}><Edit3 size={16} aria-hidden="true" /> Editar todo</button>}
          <button type="button" className="vp-enlace" disabled={isUpdatingTop || pausado} onClick={() => onToggleTop?.(product)} title={pausado ? 'Vuelve a venderlo para poder promocionarlo' : undefined}>
            {isUpdatingTop ? <Loader2 size={16} className="spin-icon" /> : <Trophy size={16} aria-hidden="true" />} {esTop ? 'Sumar días promocionado' : top.state === 'expired' ? 'Promocionar otra vez' : 'Promocionar'} {!esTop && <Candado clave="promocionados.max" />}
          </button>
          {onTogglePause && !pausado && (
            <button type="button" className="vp-enlace" disabled={isUpdatingPause} onClick={() => onTogglePause(product, true)}>
              {isUpdatingPause ? <Loader2 size={16} className="spin-icon" /> : <Pause size={16} aria-hidden="true" />} Pausar
            </button>
          )}
          <button type="button" className="vp-enlace" onClick={() => onOpenQuestions?.(product)}>
            <MessageCircleQuestion size={16} aria-hidden="true" /> {preguntas ? plural(preguntas, 'pregunta', 'preguntas') : 'Preguntas'}
          </button>
          {product.id != null && <button type="button" className="vp-enlace" onClick={compartir}><Share2 size={16} aria-hidden="true" /> <span aria-live="polite">{aviso || 'Compartir'}</span></button>}
          {onDelete && (
            <button type="button" className="vp-enlace is-peligro" disabled={isDeleting} onClick={() => onDelete(product)}>
              {isDeleting ? <Loader2 size={16} className="spin-icon" /> : <Trash2 size={16} aria-hidden="true" />} Eliminar
            </button>
          )}
        </div>
      )}
    </Ficha>
  );
}

/** La foto; si el archivo ya no existe, el dibujo de siempre. */
export function FotoRepuesto({ src, icono: Icono = Package, alt = '' }) {
  const [falla, setFalla] = useState(false);
  if (!src || falla) return <Icono size={26} aria-hidden="true" />;
  return <img src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={() => setFalla(true)} />;
}
