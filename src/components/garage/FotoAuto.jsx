import React, { useId, useState } from 'react';
import { resolveMediaUrl } from '../../services/api';
import { bodyKindFromCarroceria, paintColorFromName } from '../../utils/garage/garage';
import '../../styles/foto-auto.css';

const FORMAS = {
  sedan: 'M18 70 Q20 56 40 53 L66 50 Q84 31 106 30 L140 31 Q158 33 174 50 L206 54 Q222 57 222 72 L220 82 L20 82 Z',
  hatchback: 'M22 72 Q24 57 42 53 L64 49 Q82 30 104 29 L160 30 Q184 33 200 52 Q214 56 214 72 L212 82 L24 82 Z',
  suv: 'M18 68 Q20 51 40 48 L60 45 Q74 23 96 22 L176 23 Q196 25 206 46 Q222 50 222 68 L220 82 L20 82 Z',
  pickup: 'M16 70 Q18 54 38 51 L58 48 Q72 27 92 26 L128 27 L136 50 L220 50 L222 82 L18 82 Z',
  van: 'M18 80 L18 34 Q20 22 34 21 L158 21 Q178 22 194 46 L216 54 Q224 58 223 80 Z',
  moto: 'M70 62 L96 44 L132 44 L150 34 L166 34 L176 62 L150 68 L132 74 L104 74 Z',
};

/** La silueta del auto con su carrocería y su color, para cuando no hay foto. */
function Silueta({ carroceria, color }) {
  const forma = bodyKindFromCarroceria(carroceria);
  const id = useId();
  const pintura = paintColorFromName(color);
  const ruedas = forma === 'moto' ? [55, 185] : [62, 178];
  return (
    <svg viewBox="0 0 240 110" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".5" /><stop offset=".45" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#0b1736" stopOpacity=".4" /></linearGradient></defs>
      <ellipse cx="120" cy="99" rx="104" ry="5" fill="#0f172a" opacity=".16" />
      <path d={FORMAS[forma]} fill={pintura} stroke="#33415577" strokeWidth="1.5" strokeLinejoin="round" />
      <path d={FORMAS[forma]} fill={`url(#${id})`} />
      {forma !== 'moto' && <path d={forma === 'van' ? 'M150 30 L158 30 Q170 32 182 48 L150 48 Z' : 'M74 50 Q88 37 106 36 L118 36 L118 50 Z M124 36 L140 37 Q152 39 162 50 L124 50 Z'} fill="#1e2b3d" opacity=".85" />}
      {forma !== 'moto' && forma !== 'van' && <g fill="none" stroke="#0b1736" strokeOpacity=".28" strokeWidth="1.2"><path d="M121 51 V80" /><path d="M46 60 H206" stroke="#fff" strokeOpacity=".45" /><path d="M128 57 h9 M86 57 h9" strokeWidth="2" /></g>}
      {ruedas.map((x) => <g key={x}><circle cx={x} cy="84" r={forma === 'moto' ? 20 : 15} fill="#1f2937" /><circle cx={x} cy="84" r={forma === 'moto' ? 11 : 8} fill="#cbd5e1" /></g>)}
    </svg>
  );
}

/** La foto de un vehículo; si no tiene o no carga, su silueta. `auto`: { imagenUrl, carroceria, color }. */
export default function FotoAuto({ auto, alt = '', className = '', cubrir, perezosa = true }) {
  const [rota, setRota] = useState(null);
  const src = resolveMediaUrl(auto?.imagenUrl);
  return (
    <span className={`foto-auto ${cubrir ? 'is-cubrir' : ''} ${className}`}>
      {src && rota !== src
        ? <img src={src} alt={alt} loading={perezosa ? 'lazy' : undefined} referrerPolicy="no-referrer" onError={() => setRota(src)} />
        : <Silueta carroceria={auto?.carroceria} color={auto?.color} />}
    </span>
  );
}
