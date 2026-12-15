import React from 'react';
import { ArrowRight } from 'lucide-react';
import { RepuestinAvatar } from '../assistant/AssistantBits';
import { ProgressRing } from '../assistant/visibility/VisibilityParts';

const COLORES = ['#ffd43b', '#ff6b6b', '#4dd4ac', '#74c0fc', '#ffffff'];

function Confeti() {
  return (
    <span className="te-confeti" aria-hidden="true">
      {Array.from({ length: 36 }, (_, i) => (
        <i key={i} style={{ left: `${(i * 37) % 100}%`, background: COLORES[i % COLORES.length], animationDelay: `${(i % 9) * 60}ms`, '--giro': `${(i % 2 ? 1 : -1) * (240 + i * 14)}deg`, '--lado': `${((i * 23) % 60) - 30}px` }} />
      ))}
    </span>
  );
}

/** Repuestín acompaña: dice qué conviene hacer ahora, y celebra cuando algo se publica (`fiesta` es { n, texto }). `textos`: bajo el anillo, en camino y al 100 %. */
export default function EstudioRepuestin({ avance, consejo, fiesta, ocupado, medida = 'Tienda lista', textos = ['de tu tienda lista', '¡Tienda lista!'], onAccion }) {
  const { texto, boton } = fiesta || consejo;
  return (
    <section className={`te-hero ${fiesta ? 'is-fiesta' : ''}`} aria-label="Repuestín te acompaña">
      {fiesta && <Confeti key={fiesta.n} />}
      {/* Con otra `key` la animación de saludo parte de nuevo en cada mensaje. */}
      <span className="te-hero-cara" key={`cara-${texto}`}><RepuestinAvatar size={104} /></span>
      <div className="te-globo" key={texto}>
        <small>Repuestín</small>
        <p role="status">{texto}</p>
        {boton && !fiesta && (
          <button type="button" onClick={() => onAccion(consejo)} disabled={ocupado}>{boton} <ArrowRight size={17} aria-hidden="true" /></button>
        )}
      </div>
      <div className="te-hero-avance">
        <ProgressRing value={avance} size={92} stroke={9} color={avance >= 100 ? '#4dd4ac' : '#ffd43b'} label={medida} />
        <span>{textos[avance >= 100 ? 1 : 0]}</span>
      </div>
    </section>
  );
}
