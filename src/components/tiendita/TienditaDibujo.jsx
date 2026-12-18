import React from 'react';

/**
 * La tiendita dibujada: toldo a rayas, letrero, vitrina con lo que vende y Repuestín en la puerta saludando.
 * Se usa en «Planes y precios» y en la cabecera de la Tiendita. `className` le da el tamaño.
 */
export default function TienditaDibujo({ className = '' }) {
  return (
    <div className={`tt-dibujo ${className}`} aria-hidden="true">
      <svg viewBox="0 0 320 260" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="ttd-muro" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#e6eefc" /></linearGradient>
          <linearGradient id="ttd-vidrio" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#bfe0ff" /><stop offset="1" stopColor="#7fb7ff" /></linearGradient>
          <linearGradient id="ttd-letrero" x1="0" x2="1"><stop offset="0" stopColor="#06307A" /><stop offset="1" stopColor="#0F4EC2" /></linearGradient>
          <pattern id="ttd-rayas" width="40" height="60" patternUnits="userSpaceOnUse"><rect width="20" height="60" fill="#ffd43b" /><rect x="20" width="20" height="60" fill="#0F4EC2" /></pattern>
        </defs>
        {/* sombra y vereda */}
        <ellipse cx="160" cy="246" rx="150" ry="10" fill="#0b1736" opacity=".18" />
        {/* muro */}
        <rect x="30" y="70" width="260" height="172" rx="10" fill="url(#ttd-muro)" stroke="#c9d8f2" strokeWidth="2" />
        {/* letrero */}
        <rect x="70" y="14" width="180" height="40" rx="12" fill="url(#ttd-letrero)" />
        <text x="160" y="40" textAnchor="middle" fontFamily="Plus Jakarta Sans, system-ui, sans-serif" fontWeight="800" fontSize="19" fill="#fff">Tiendita <tspan fill="#ffd43b">Top</tspan></text>
        <circle className="tt-dibujo-luz" cx="78" cy="22" r="3" fill="#ffd43b" />
        <circle className="tt-dibujo-luz is-2" cx="242" cy="22" r="3" fill="#ffd43b" />
        {/* toldo */}
        <path d="M18 58h284l-10 38H28z" fill="url(#ttd-rayas)" />
        <path d="M28 96q10 14 20 0q10 14 20 0q10 14 20 0q10 14 20 0q10 14 20 0q10 14 20 0q10 14 20 0q10 14 20 0q10 14 20 0q10 14 20 0q10 14 20 0q10 14 20 0q10 14 20 0" fill="#ffd43b" stroke="#e0b200" strokeWidth="1" />
        {/* vitrina izquierda */}
        <rect x="46" y="120" width="120" height="92" rx="8" fill="url(#ttd-vidrio)" stroke="#06307A" strokeWidth="3" />
        <path d="M54 128l30 0l-22 40z" fill="#fff" opacity=".35" />
        {/* estrella (destacados) */}
        <path className="tt-dibujo-salta" d="M78 150l5 10 11 1.6-8 7.8 2 11-10-5.3-10 5.3 2-11-8-7.8 11-1.6z" fill="#ffd43b" stroke="#b88600" strokeWidth="1.5" />
        {/* play (reels) */}
        <g className="tt-dibujo-salta is-2"><rect x="104" y="146" width="44" height="34" rx="8" fill="#e11d74" /><path d="M120 155v16l13-8z" fill="#fff" /></g>
        {/* etiqueta de precio */}
        <g className="tt-dibujo-cuelga"><path d="M96 186h40l8 9-8 9H96z" fill="#0e8a52" /><text x="116" y="199" textAnchor="middle" fontFamily="Plus Jakarta Sans, system-ui, sans-serif" fontWeight="800" fontSize="11" fill="#fff">EXTRA</text></g>
        {/* puerta */}
        <rect x="186" y="120" width="86" height="122" rx="8" fill="#06307A" />
        <rect x="194" y="128" width="70" height="70" rx="6" fill="url(#ttd-vidrio)" />
        <rect x="200" y="148" width="58" height="22" rx="4" fill="#fff" />
        <text x="229" y="163" textAnchor="middle" fontFamily="Plus Jakarta Sans, system-ui, sans-serif" fontWeight="800" fontSize="10" fill="#0e8a52">ABIERTO</text>
        <circle cx="262" cy="214" r="4" fill="#ffd43b" />
      </svg>
      <img className="tt-dibujo-repuestin" src="/planes/repuestin-saluda.webp" alt="" />
      <span className="tt-dibujo-brillo" /><span className="tt-dibujo-brillo is-2" /><span className="tt-dibujo-brillo is-3" />
    </div>
  );
}
