import React from 'react';

const ETIQUETA = { display: 'h1', h1: 'h1', h2: 'h2', h3: 'h3' };

/**
 * Todo el texto de las vistas de celular, con la escala de la app: `v` es display, h1, h2, h3, body, strong, caption, label, overline,
 * button o price; `c`, el color (muted, subtle, inverse, primary, success, warning, error); `w`, otro peso; `l`, las líneas como máximo.
 */
export default function Txt({ v = 'body', c, w, l, as, centro, className = '', style, children, ...resto }) {
  const Etiqueta = as || ETIQUETA[v] || 'span';
  return (
    <Etiqueta className={`ap-t is-${v}${c ? ` es-${c}` : ''}${l ? (l === 1 ? ' una-linea' : ' con-tope') : ''}${centro ? ' al-centro' : ''} ${className}`} style={w || l ? { fontWeight: w, '--l': l > 1 ? l : undefined, ...style } : style} {...resto}>{children}</Etiqueta>
  );
}
