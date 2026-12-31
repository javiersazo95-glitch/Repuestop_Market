import React from 'react';
import { BadgeCheck, Check, FileText, IdCard, RotateCcw, Store } from 'lucide-react';
import PortadaVista from '../vivo/PortadaVista';
import CatalogoPlanes from '../planes/CatalogoPlanes';
import ComisionGrande from '../planes/ComisionGrande';
import { usePerfilPlanes } from '../../hooks/usePerfilPlanes';
import { montoCLP } from '../../utils/activacionTienda';
import { planRatesText } from '../../utils/pricing';
import tiendasEscena from '../../assets/stores-directory-banner-desktop-art.webp';
import '../../styles/planes.css';
import '../../styles/vender-vivo.css';

/**
 * Piezas del registro de casas de repuestos (`/vender`) con el estilo de las vistas del market: la portada con la foto
 * de una tienda y Repuestín, los planes vigentes (los mismos de la página de Planes) y el panel lateral de cada fase.
 * La lógica del registro (datos, documentos, verificación) sigue en `FounderRegistration`.
 */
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
  'Elige el plan según cuántos repuestos tienes con stock. Puedes partir gratis; un plan pagado se paga cuando aprobemos tu tienda.',
  'Con el RUT y la dirección de tu tienda te mostramos a los compradores de tu comuna y de todo Chile.',
  'Sube los documentos en PDF o foto. Si te falta uno, puedes volver después y continuar donde quedaste.',
  'Estamos revisando tu tienda. Te avisamos por correo apenas terminemos, normalmente en 24 a 48 horas.',
  'Cuando te aprobemos, cargas tu catálogo y empiezas a vender.',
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
      bajada="Crea tu cuenta y sube tus documentos. Hoy no pagas nada."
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

/** Fase 1: los planes vigentes de tienda, con la calculadora y la comparación. El Gratis parte sin pagar. */
export function VenderPlanes({ onElegir, onSinPlan }) {
  const perfil = usePerfilPlanes('tiendas');
  const accionDe = (plan, servidor, fallo) => {
    if (fallo) return { texto: 'Continuar al registro', alTocar: onSinPlan };
    return servidor?.disponible ? { texto: plan.precio ? `Elegir ${plan.nombre}` : 'Partir gratis', alTocar: () => onElegir(plan.codigo) } : null;
  };
  return (
    <section className="pl vv-planes" aria-labelledby="vv-planes-titulo">
      <div className="vv-planes-cabeza">
        <h2 id="vv-planes-titulo">{perfil.tituloPlanes}</h2>
        <p>Hoy no pagas nada: un plan pagado se paga cuando aprobemos tu tienda. Comisión por venta {planRatesText()}.</p>
      </div>
      <CatalogoPlanes perfil={perfil} accionDe={accionDe} />
    </section>
  );
}

/** Panel lateral de las fases 2 a 5: el plan elegido, su comisión, qué se paga después y qué tener a mano. */
export function VenderLado({ plan, puedeCambiar, onCambiar }) {
  const { planes, lanzamiento, notas } = usePerfilPlanes('tiendas');
  const pagado = Number(plan?.mensualidad) > 0;
  return (
    <aside className="vv-lado" aria-label="Tu registro">
      {plan && (
        <section className="vv-lado-plan">
          <small>Tu plan</small>
          <strong>{plan.nombre}</strong>
          <p><b>{montoCLP(plan.mensualidad)}</b> {pagado ? 'al mes, IVA incluido' : 'sin mensualidad'}</p>
          <ComisionGrande porcentaje={planes.find((p) => p.codigo === plan.codigo)?.comision} chica />
          <p className="vv-lado-nota">{pagado
            ? `${notas[0]?.[0] ?? ''} ${lanzamiento ? `${lanzamiento.titulo} de mensualidad. ` : ''}Pagas cuando aprobemos tu tienda. Montos con IVA.`
            : 'No pagas nada para partir. Puedes contratar un plan cuando quieras.'}</p>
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
