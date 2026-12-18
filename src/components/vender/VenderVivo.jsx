import React from 'react';
import { BadgeCheck, Check, FileText, IdCard, RotateCcw, Store, Tag } from 'lucide-react';
import PortadaVista from '../vivo/PortadaVista';
import CatalogoPlanes from '../planes/CatalogoPlanes';
import { PLANES_PERFIL } from '../../data/planes';
import { montoCLP } from '../../utils/activacionTienda';
import { standardRateLabel } from '../../utils/pricing';
import tiendasEscena from '../../assets/stores-directory-banner-desktop-art.webp';
import '../../styles/planes.css';
import '../../styles/vender-vivo.css';

/**
 * Piezas del registro de casas de repuestos (`/vender`) con el estilo de las vistas del market: la portada con la foto
 * de una tienda y Repuestín, los planes vigentes (los mismos de la página de Planes) y el panel lateral de cada fase.
 * La lógica del registro (datos, documentos, verificación) sigue en `FounderRegistration`.
 */
const TIENDAS = PLANES_PERFIL.tiendas;

/** Lo que conviene tener a mano: son los documentos que se piden en la fase 3. */
const TEN_A_MANO = {
  titulo: 'Para registrarte, ten a mano',
  items: [
    { icono: BadgeCheck, texto: 'El RUT y el giro de tu empresa' },
    { icono: IdCard, texto: 'La cédula del representante' },
    { icono: FileText, texto: 'Inicio de actividades y patente municipal' },
  ],
};

const DICHOS = [
  'Elige el plan según cuántos repuestos tienes con stock. Hoy no pagas: el plan se activa cuando aprobemos tu tienda.',
  'Con el RUT y la dirección de tu tienda te mostramos a los compradores de tu comuna y de todo Chile.',
  'Sube los documentos en PDF o foto. Si te falta uno, puedes volver después y continuar donde quedaste.',
  'Estamos revisando tu tienda. Te avisamos por correo apenas terminemos, normalmente en 24 a 48 horas.',
  'Cuando te aprobemos, activas tu plan desde tu perfil y cargas tu catálogo.',
];

export function VenderPortada({ fase, fases, verificando, alRetomar, children }) {
  const etapa = fases[fase];
  const repuestin = verificando ? 'Revisa tu correo: te enviamos un código de 6 dígitos para activar tu cuenta.' : DICHOS[fase];
  return (
    <PortadaVista
      tono="tiendas"
      id="vender-titulo"
      etiqueta="Casas de repuestos"
      icono={Store}
      compacta={fase > 0}
      titulo={fase > 0 ? 'Registro de tu tienda' : 'Vende tus repuestos'}
      fuerte={fase > 0 ? `Fase ${fase + 1}: ${etapa.title.toLowerCase()}` : 'donde los buscan por patente'}
      bajada="Elige tu plan, crea tu cuenta y sube tus documentos. El plan se paga recién cuando aprobemos tu tienda."
      escena={{ foto: tiendasEscena, punto: '40% 60%', consejos: TEN_A_MANO }}
      repuestin={repuestin}
      acciones={alRetomar && (
        <button type="button" className="hb-btn is-vidrio" onClick={alRetomar}>
          <RotateCcw size={18} aria-hidden="true" /> ¿Ya empezaste? Continúa donde quedaste
        </button>
      )}
    >
      {children}
    </PortadaVista>
  );
}

/** Las 5 fases en una fila, dentro de la portada. */
export function VenderFases({ fase, fases }) {
  return (
    <ol className="vv-fases" aria-label="Fases del registro">
      {fases.map((f, i) => {
        const estado = i < fase ? 'lista' : i === fase ? 'actual' : 'falta';
        return (
          <li key={f.title} className={`is-${estado}`} aria-current={estado === 'actual' ? 'step' : undefined}>
            <span className="vv-fase-marca" aria-hidden="true">{estado === 'lista' ? <Check size={16} strokeWidth={3} /> : f.icon}</span>
            <span className="vv-fase-texto"><small>Fase {i + 1}</small><strong>{f.title}</strong></span>
          </li>
        );
      })}
    </ol>
  );
}

/** Fase 1: los planes vigentes de tienda, con la calculadora, la comparación y la rebaja de lanzamiento. */
export function VenderPlanes({ onElegir, onSinPlan }) {
  const accionDe = (plan, servidor, fallo) => {
    if (fallo) return { texto: 'Continuar al registro', alTocar: onSinPlan };
    return servidor?.disponible ? { texto: `Elegir ${plan.nombre}`, alTocar: () => onElegir(plan.codigo) } : null;
  };
  return (
    <section className="pl vv-planes" aria-labelledby="vv-planes-titulo">
      <div className="vv-planes-cabeza">
        <h2 id="vv-planes-titulo">{TIENDAS.tituloPlanes}</h2>
        <p>Hoy solo eliges. Pagas cuando aprobemos tu tienda, desde «Mi plan». Comisión de {standardRateLabel()} + IVA por venta.</p>
      </div>
      <CatalogoPlanes perfil={TIENDAS} accionDe={accionDe} />
    </section>
  );
}

/** Panel lateral de las fases 2 a 5: el plan elegido, la rebaja de lanzamiento y qué tener a mano. */
export function VenderLado({ plan, puedeCambiar, onCambiar }) {
  const { lanzamiento } = TIENDAS;
  return (
    <aside className="vv-lado" aria-label="Tu registro">
      {plan && (
        <section className="vv-lado-plan">
          <small>Tu plan</small>
          <strong>{plan.nombre}</strong>
          <p><b>{montoCLP(plan.mensualidad)}</b> al mes, IVA incluido</p>
          {lanzamiento && <p className="vv-lado-cupon"><Tag size={15} aria-hidden="true" /> {lanzamiento.titulo} {lanzamiento.texto}. {lanzamiento.quienes}.</p>}
          <p className="vv-lado-nota">Se activa cuando aprobemos tu tienda. Hoy no pagas nada.</p>
          {puedeCambiar && <button type="button" className="vv-lado-cambiar" onClick={onCambiar}>Cambiar de plan</button>}
        </section>
      )}
      <section className="vv-lado-mano">
        <h3>{TEN_A_MANO.titulo}</h3>
        <ul>
          {TEN_A_MANO.items.map(({ icono: Icono, texto }) => <li key={texto}><i><Icono size={16} aria-hidden="true" /></i>{texto}</li>)}
        </ul>
      </section>
    </aside>
  );
}
