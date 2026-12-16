import React from 'react';
import { ArrowRight, BarChart3, Check, ChevronDown, Crown, Layers } from 'lucide-react';
import { tipoDe } from '../../data/vistasPlanes';
import { montoCLP } from '../../utils/activacionTienda';
import { lanzamientoDe } from '../../utils/planBeneficios';
import { RepuestinAvatar } from '../assistant/AssistantBits';

const ICONOS = { BASICO: Layers, MEDIO: BarChart3, AVANZADO: Crown };

const unidades = (n, uno, varios) => (n === 1 ? `1 ${uno}` : `${n} ${varios}`);

function redesDelPlan(b) {
  const publicaciones = Number(b['marketing.publicaciones_mes']) || 0;
  const reels = Number(b['marketing.reels_mes']) || 0;
  return [
    publicaciones && unidades(publicaciones, 'publicación', 'publicaciones'),
    reels && unidades(reels, 'reel', 'reels'),
  ].filter(Boolean).join(' y ');
}

/** Lo que trae el plan. Si conserva todo lo del anterior, se lista solo lo que cambia. */
function loPropio(plan, anterior, vista) {
  const filas = vista.incluye(plan.beneficios).map((valor, i) => ({ valor, texto: typeof valor === 'string' ? valor : vista.filas[i] }));
  const antes = anterior ? vista.incluye(anterior.beneficios) : null;
  const conservaTodo = Boolean(antes) && antes.every((valor, i) => valor === null || filas[i].valor !== null);
  return {
    conservaTodo,
    lista: filas.filter(({ valor }, i) => valor !== null && !(conservaTodo && valor === antes[i])).map((f) => f.texto),
    completa: filas.filter(({ valor }) => valor !== null).map((f) => f.texto),
  };
}

function Precio({ plan, lanzamiento }) {
  if (!lanzamiento) {
    return <div className="pl-precio"><strong>{montoCLP(plan.mensualidad)}</strong><span>al mes, IVA incluido</span></div>;
  }
  const { descuento, meses } = lanzamiento;
  return (
    <div className="pl-precio">
      <span className="pl-antes">Antes <s>{montoCLP(plan.mensualidad)}</s><em>−{montoCLP(descuento)}</em></span>
      <strong>{montoCLP(plan.mensualidad - descuento)}</strong>
      <span>{meses > 1 ? `al mes los primeros ${meses} meses` : 'el primer mes'}, IVA incluido</span>
      <b>Desde el mes {meses + 1}: {montoCLP(plan.mensualidad)} al mes</b>
    </div>
  );
}

/**
 * Tarjeta de un plan. `destacada`: Repuestín se asoma con su cinta (`cinta`), sobre el recomendado o el que le calza.
 * `propio`: la cuenta ya es de este perfil, así que el botón lleva a «Mi plan»; `actual`, si además es el plan que tiene.
 */
export default function PlanesTarjeta({ plan, anterior, planes, vista, destacada, elegida, cinta, propio, actual, onMirar, onElegir }) {
  const tipo = tipoDe(plan);
  const Icono = ICONOS[tipo] || Layers;
  const redes = redesDelPlan(plan.beneficios);
  const { conservaTodo, lista, completa } = loPropio(plan, anterior, vista);
  const boton = propio ? (actual ? 'Ver mi plan' : 'Cambiar en Mi plan') : plan.disponible ? `Elegir ${plan.nombre}` : 'Pronto';
  return (
    <article className={`pl-plan is-${tipo.toLowerCase()} ${destacada ? 'is-destacada' : ''} ${elegida ? 'is-elegida' : ''}`} id={`plan-${tipo.toLowerCase()}`}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') onMirar(plan.codigo); }} onFocus={() => onMirar(plan.codigo)}>
      {destacada && <p className="pl-cinta"><RepuestinAvatar size={74} /><span>{cinta}</span></p>}
      <header>
        <i><Icono size={26} aria-hidden="true" /></i>
        <div>
          <h3>{plan.nombre}</h3>
          <small>{vista.lemas[tipo]?.lema}</small>
        </div>
        {actual && <em>Tu plan</em>}
      </header>
      <Precio plan={plan} lanzamiento={lanzamientoDe(plan, planes)} />
      <ul className="pl-datos">
        <li><b>{vista.catalogo(plan.beneficios)}</b> {vista.datoPie}</li>
        {redes && <li><b>{redes}</b> cada mes en nuestras redes</li>}
      </ul>
      <div className="pl-incluye">
        <h4>{conservaTodo ? `Todo lo del ${anterior.nombre}, y además:` : 'Incluye:'}</h4>
        <ul>{lista.map((texto) => <li key={texto}><Check size={17} strokeWidth={3} aria-hidden="true" />{texto}</li>)}</ul>
        {/* En el teléfono reemplaza a la tabla comparativa. */}
        {conservaTodo && (
          <details>
            <summary>Ver todo lo que trae <ChevronDown size={16} aria-hidden="true" /></summary>
            <ul>{completa.map((texto) => <li key={texto}><Check size={17} strokeWidth={3} aria-hidden="true" />{texto}</li>)}</ul>
          </details>
        )}
      </div>
      <button type="button" className="pl-boton" disabled={!propio && !plan.disponible} onClick={() => onElegir(plan.codigo)}>
        {boton} {(propio || plan.disponible) && <ArrowRight size={18} aria-hidden="true" />}
      </button>
    </article>
  );
}
