import React, { useEffect, useState } from 'react';
import {
  Bike, Car, ChevronDown, ChevronRight, CircleDot, ClipboardCheck, Home, KeyRound, LayoutGrid, PaintBucket, PlugZap, Settings, Siren,
  Snowflake, Sparkles, Star, Tag, Truck, Wrench,
} from 'lucide-react';
import { SERVICE_CATEGORIES } from '../../data/talleresData';
import { registrarVisitaTaller } from '../../services/visitasTaller';
import VehicleBrandLogo from '../VehicleBrandLogo';
import '../../styles/tienda-perfil.css';
import '../../styles/taller-perfil.css';

const EN_INICIO = 8;

const ICONOS = {
  mecanica: Wrench,
  'electricidad-electronica': PlugZap,
  neumaticos: CircleDot,
  'asistencia-vehicular': Siren,
  'carroceria-pintura': PaintBucket,
  'estetica-automotriz': Sparkles,
  climatizacion: Snowflake,
  'cerrajeria-seguridad': KeyRound,
  'servicios-inspeccion': ClipboardCheck,
  motos: Bike,
  'camiones-maquinaria': Truck,
  'compra-venta-arriendo': Car,
  'servicios-domicilio': Home,
};
function IconoArea({ area, size = 24 }) {
  const Icono = ICONOS[area] || Settings;
  return <i className="tf-icono"><Icono size={size} strokeWidth={1.8} aria-hidden="true" /></i>;
}
const nombreDe = (categoria) => SERVICE_CATEGORIES.find(({ id }) => id === categoria)?.label || '';

/** Las áreas en que trabaja el taller. Elegir una abre sus servicios. */
export function TallerCategorias({ categorias, servicios, onElegir, onVerTodos }) {
  // Con una o dos, los servicios de arriba ya lo dicen.
  if (categorias.length < 3) return null;
  return (
    <section className="tp-tarjeta" aria-label="Áreas del taller">
      <header className="tp-titulo">
        <h2><LayoutGrid size={22} aria-hidden="true" /> En qué trabajamos</h2>
        <button type="button" onClick={onVerTodos}>Ver todos los servicios <ChevronRight size={16} aria-hidden="true" /></button>
      </header>
      <div className="tf-areas">
        {categorias.map((id) => {
          const cuantos = servicios.filter((s) => s.category === id).length;
          return (
            <button key={id} type="button" onClick={() => onElegir(id)}>
              <IconoArea area={id} size={28} />
              <strong>{nombreDe(id) || 'Otros servicios'}</strong>
              <small>{cuantos} {cuantos === 1 ? 'servicio' : 'servicios'}</small>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function Precio({ servicio }) {
  return (
    <span className="tf-precio">
      {servicio.priceFrom != null && <small>desde</small>}
      {servicio.priceFrom != null ? `$${servicio.priceFrom.toLocaleString('es-CL')}` : 'A cotizar'}
    </span>
  );
}

/** Los servicios en «Inicio»: los destacados por el taller van primero. */
export function TallerServiciosInicio({ servicios, onElegir, onVerTodos }) {
  return (
    <section className="tp-tarjeta" aria-label="Servicios del taller">
      <header className="tp-titulo">
        <h2><Wrench size={22} aria-hidden="true" /> Servicios y precios</h2>
        {servicios.length > 0 && <button type="button" onClick={onVerTodos}>Ver {servicios.length > EN_INICIO ? `los ${servicios.length}` : 'todos'} <ChevronRight size={16} aria-hidden="true" /></button>}
      </header>
      {servicios.length === 0 ? <p>Este taller aún no publica su lista de servicios.</p> : (
        <ul className="tf-servicios">
          {servicios.slice(0, EN_INICIO).map((servicio) => (
            <li key={servicio.id || servicio.name}>
              <button type="button" onClick={() => onElegir(servicio)}>
                {servicio.featured && <em className="tp-etiqueta">Destacado</em>}
                <IconoArea area={servicio.category} />
                <strong>{servicio.name}</strong>
                <small>{servicio.includes.length > 0 ? `Incluye ${servicio.includes.slice(0, 2).join(', ').toLowerCase()}` : nombreDe(servicio.category)}</small>
                <Precio servicio={servicio} />
                <span className="tp-enlace">Ver detalle</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Todos los servicios, por área, con lo que incluye cada uno. Es informativo: la cita se pide para el taller, no desde un servicio. */
export function TallerServicios({ tallerId, servicios, categorias, categoria, onCategoria, abierto }) {
  const [abiertos, setAbiertos] = useState(abierto ? [abierto] : []);
  const visibles = categoria ? servicios.filter((s) => s.category === categoria) : servicios;

  // El que llega elegido desde «Inicio» también cuenta como visto.
  useEffect(() => { if (abierto) registrarVisitaTaller(tallerId, abierto); }, [tallerId, abierto]);

  const tocar = (id) => {
    if (!abiertos.includes(id)) registrarVisitaTaller(tallerId, id);
    setAbiertos((antes) => (antes.includes(id) ? antes.filter((x) => x !== id) : [...antes, id]));
  };

  return (
    <section className="tp-tarjeta" aria-label="Servicios y precios">
      <header className="tp-titulo"><h2><Wrench size={22} aria-hidden="true" /> Servicios y precios</h2></header>
      <p className="tf-nota">
        <Tag size={18} aria-hidden="true" />
        <span><strong>Agendar es gratis.</strong> Los valores son referenciales («desde»): el taller confirma el final según tu vehículo y el trabajo que necesite.</span>
      </p>
      {categorias.length > 1 && (
        <div className="tf-filtros" role="group" aria-label="Filtrar por área">
          <button type="button" aria-pressed={!categoria} onClick={() => onCategoria(null)}>Todos</button>
          {categorias.map((id) => (
            <button key={id} type="button" aria-pressed={categoria === id} onClick={() => onCategoria(id)}>{nombreDe(id) || 'Otros'}</button>
          ))}
        </div>
      )}
      {visibles.length === 0 ? <p>Este taller aún no publica su lista de servicios.</p> : (
        <ul className="tf-lista">
          {visibles.map((servicio) => {
            const visto = abiertos.includes(servicio.id);
            return (
              <li key={servicio.id || servicio.name}>
                <button type="button" aria-expanded={visto} onClick={() => tocar(servicio.id)}>
                  <IconoArea area={servicio.category} />
                  <span>
                    <strong>{servicio.name}{servicio.featured && <em><Star size={12} fill="currentColor" aria-hidden="true" /> Destacado</em>}</strong>
                    <small>{nombreDe(servicio.category)}</small>
                  </span>
                  <Precio servicio={servicio} />
                  <ChevronDown size={18} aria-hidden="true" />
                </button>
                {visto && (
                  <div>
                    {servicio.description && <p>{servicio.description}</p>}
                    {servicio.includes.length > 0 && <><b>Incluye</b><ul>{servicio.includes.map((item) => <li key={item}>{item}</li>)}</ul></>}
                    {servicio.brands.length > 0 && <p><b>Especialista en:</b> {servicio.brands.join(', ')}</p>}
                    {!servicio.description && servicio.includes.length === 0 && <p>El taller confirma el detalle al revisar tu vehículo.</p>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function TallerMarcas({ marcas }) {
  if (!marcas.length) return null;
  return (
    <section className="tp-tarjeta" aria-label="Marcas en que se especializa">
      <header className="tp-titulo"><h2>Especialistas en</h2></header>
      <ul className="tf-marcas">
        {marcas.map((marca) => <li key={marca}><VehicleBrandLogo brand={marca} /> {marca}</li>)}
      </ul>
    </section>
  );
}
