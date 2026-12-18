import React from 'react';
import { Check } from 'lucide-react';
import { RepuestinAvatar } from '../assistant/AssistantBits';
import { CifraViva } from '../vista/Vivo';
import '../../styles/home-sections.css';
import '../../styles/home-comunidad.css';
import '../../styles/vivo-market.css';

/**
 * Repuestín con lo que dice, como en el inicio («Las mejores ofertas»): el sello que flota y su globo blanco.
 * `claro` pinta el globo sobre un fondo de color; sin él va sobre blanco, con borde.
 */
export function RepuestinDice({ texto, tamano = 76, claro = true, className = '', children }) {
  if (!texto && !children) return null;
  return (
    <div className={`vm-dice ${claro ? '' : 'is-sobre-blanco'} ${className}`}>
      <span className="hc-sello"><RepuestinAvatar size={tamano} /></span>
      <p key={typeof texto === 'string' ? texto : undefined} aria-live="polite">
        <small>Repuestín dice</small>
        {texto}
        {children}
      </p>
    </div>
  );
}

/** Celular: Repuestín en una línea bajo la cabecera de la vista, sin quitarle espacio a la lista. */
export function RepuestinTip({ texto, className = '' }) {
  if (!texto) return null;
  return (
    <p className={`vm-tip ${className}`} aria-live="polite">
      <span className="vm-tip-sello" aria-hidden="true"><RepuestinAvatar size={34} /></span>
      <span key={texto}>{texto}</span>
    </p>
  );
}

/** Cifras que suben al aparecer, en fichas translúcidas sobre la portada. `valor` null muestra «—». */
export function CifrasVivas({ cifras }) {
  const visibles = (cifras || []).filter(Boolean);
  if (!visibles.length) return null;
  return (
    <ul className="vm-cifras">
      {visibles.map(({ icono: Icono, valor, etiqueta, formato }) => (
        <li key={etiqueta}>
          {Icono && <i aria-hidden="true"><Icono size={20} /></i>}
          <span>
            <b>{valor == null || Number.isNaN(Number(valor)) ? '—' : <CifraViva valor={valor} formato={formato} />}</b>
            <small>{etiqueta}</small>
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Portada de las vistas del market, con el bloque de color de su sección en el inicio: Catálogo azul, Encargar azul
 * noche, Tiendas naranja, Talleres verde, Fallas rojo y Carrito marino. Título en dos tonos, lo que se gana, la acción
 * principal, Repuestín guiando y las cifras del momento. `children` va debajo, a todo el ancho (el buscador).
 */
export default function PortadaVista({
  tono = 'catalogo', etiqueta, icono: Icono, titulo, fuerte, bajada, puntos = [], acciones, repuestin, cifras, children,
  compacta = false, id, escena,
}) {
  const tituloId = id || `vm-portada-${tono}`;
  if (escena) {
    return (
      <PortadaEscena
        tono={tono} tituloId={tituloId} etiqueta={etiqueta} Icono={Icono} titulo={titulo} fuerte={fuerte} bajada={bajada}
        acciones={acciones} repuestin={repuestin} cifras={cifras} compacta={compacta} escena={escena}
      >
        {children}
      </PortadaEscena>
    );
  }
  return (
    <section className={`vm-portada is-${tono} ${compacta ? 'es-compacta' : ''}`} aria-labelledby={tituloId}>
      <div className="vm-portada-fila">
        <div className="vm-portada-copy">
          {etiqueta && (
            <span className="vm-etiqueta">{Icono && <Icono size={15} aria-hidden="true" />}{etiqueta}</span>
          )}
          <h1 id={tituloId}>{titulo}{fuerte && <em>{fuerte}</em>}</h1>
          {bajada && <p className="vm-bajada">{bajada}</p>}
          {puntos.length > 0 && (
            <ul className="vm-puntos">{puntos.map((p) => <li key={p}><Check size={17} aria-hidden="true" />{p}</li>)}</ul>
          )}
          {acciones && <div className="vm-acciones">{acciones}</div>}
        </div>
        {(repuestin || cifras) && (
          <div className="vm-portada-lado">
            {repuestin && <RepuestinDice texto={repuestin} />}
            <CifrasVivas cifras={cifras} />
          </div>
        )}
      </div>
      {children && <div className="vm-portada-pie">{children}</div>}
    </section>
  );
}

const REPUESTIN_FOTO = '/planes/repuestin-saluda.webp';

/**
 * Portada con escena: una foto real de la sección a todo el ancho, con un velo oscuro parejo para leer el texto,
 * y Repuestín de cuerpo presente a la derecha, asomado sobre el buscador, con lo que dice y consejos de esa vista.
 * `escena`: { foto, punto?, consejos?: { titulo, items: [{ icono, texto }] } }.
 */
function PortadaEscena({
  tono, tituloId, etiqueta, Icono, titulo, fuerte, bajada, acciones, repuestin, cifras, compacta, escena, children,
}) {
  const { foto, punto, consejos } = escena;
  const items = compacta ? [] : (consejos?.items || []);
  return (
    <section
      className={`vm-portada es-escena is-${tono} ${compacta ? 'es-compacta' : ''}`}
      style={{ '--foto': `url(${foto})`, ...(punto ? { '--punto': punto } : {}) }}
      aria-labelledby={tituloId}
    >
      <div className="vm-escena-fila">
        <div className="vm-portada-copy">
          {etiqueta && (
            <span className="vm-etiqueta">{Icono && <Icono size={15} aria-hidden="true" />}{etiqueta}</span>
          )}
          <h1 id={tituloId}>{titulo}{fuerte && <em>{fuerte}</em>}</h1>
          {bajada && <p className="vm-bajada">{bajada}</p>}
          {acciones && <div className="vm-acciones">{acciones}</div>}
          <CifrasVivas cifras={cifras} />
        </div>
        <div className="vm-escena-lado">
          {(repuestin || items.length > 0) && (
            <div className="vm-escena-globo" aria-live="polite">
              <small>Repuestín dice</small>
              {repuestin && <p key={typeof repuestin === 'string' ? repuestin : undefined}>{repuestin}</p>}
              {items.length > 0 && (
                <>
                  {consejos.titulo && <strong>{consejos.titulo}</strong>}
                  <ul>
                    {items.map(({ icono: IconoConsejo, texto }, i) => (
                      <li key={texto} style={{ '--i': i }}>
                        <i aria-hidden="true">{IconoConsejo ? <IconoConsejo size={16} /> : <Check size={16} />}</i>
                        <span>{texto}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
          <img className="vm-escena-repuestin" src={REPUESTIN_FOTO} alt="" width="658" height="693" decoding="async" />
        </div>
      </div>
      {children && <div className="vm-portada-pie">{children}</div>}
    </section>
  );
}
