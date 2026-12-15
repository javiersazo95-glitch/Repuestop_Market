import React, { useEffect, useState } from 'react';
import {
  BarChart3, CalendarCheck, Crown, Layers, MapPin, RectangleEllipsis, ShieldCheck, Store, Wrench,
} from 'lucide-react';
import {
  FILAS_PLAN, INCLUIDO_EN_TODOS, LEMAS_TIENDA, catalogoTienda, incluyeTienda,
} from '../../data/planesTienda';
import {
  FILAS_PLAN_TALLER, INCLUIDO_EN_TODOS_TALLER, LEMAS_TALLER, catalogoTaller, incluyeTaller,
} from '../../data/planesTaller';
import { getPlanesPublicosApi } from '../../services/api';
import { montoCLP } from '../../utils/activacionTienda';
import { lanzamientoDe } from '../../utils/planBeneficios';

const ICONOS = { BASICO: Layers, MEDIO: BarChart3, AVANZADO: Crown };

const Pronto = () => <em className="bp-pronto">Pronto</em>;

/** Lo que cambia entre casas de repuestos y talleres; la estructura de la vista es la misma. */
const VISTAS = {
  tiendas: {
    foto: '/about-assets/planes-vendedor.jpg',
    fotoAlt: 'Vendedor de repuestos en su local',
    ventajasTitulo: 'Todo lo que necesitas para vender más',
    ventajas: [
      { Icono: Store, titulo: 'Tu tienda online', texto: 'Publica tu catálogo y compártelo con un enlace o un QR.' },
      { Icono: RectangleEllipsis, titulo: 'Te buscan por patente', texto: 'El comprador ve solo lo compatible con su vehículo.' },
      { Icono: ShieldCheck, titulo: 'Pagos con respaldo', texto: 'Pago con Flow, retiro por transferencia y mediación.' },
    ],
    planesTitulo: 'Elige el plan para tu negocio',
    piezas: ['/about-assets/planes-frenos.jpg', '/about-assets/planes-filtros.jpg'],
    perfil: 'TIENDA',
    lemas: LEMAS_TIENDA,
    filas: FILAS_PLAN,
    incluye: incluyeTienda,
    catalogo: catalogoTienda,
    datoPie: 'en tu catálogo',
    quienes: (cupo) => `Para las primeras ${cupo} tiendas de cada plan`,
    incluido: INCLUIDO_EN_TODOS,
  },
  talleres: {
    foto: '/about-assets/planes-taller.jpg',
    fotoAlt: 'Mecánico en su taller',
    ventajasTitulo: 'Todo para llenar tu agenda',
    ventajas: [
      { Icono: MapPin, titulo: 'Te encuentran cerca', texto: 'Por comuna y por la marca de su vehículo.' },
      { Icono: CalendarCheck, titulo: 'Reservas en línea', texto: 'El cliente pide hora y tú la confirmas.' },
      { Icono: Wrench, titulo: 'Fallas por diagnosticar', texto: 'Compradores describen su problema y tú los orientas.' },
    ],
    planesTitulo: 'Elige el plan para tu taller',
    piezas: ['/about-assets/planes-taller-motor.jpg', '/about-assets/planes-taller-rueda.jpg'],
    perfil: 'TALLER',
    lemas: LEMAS_TALLER,
    filas: FILAS_PLAN_TALLER,
    incluye: incluyeTaller,
    catalogo: catalogoTaller,
    datoPie: 'publicados en tu perfil',
    quienes: (cupo) => `Para los primeros ${cupo} talleres, en cualquier plan`,
    incluido: INCLUIDO_EN_TODOS_TALLER,
    local: '/about-assets/planes-taller-local.jpg',
  },
};

const unidades = (n, uno, varios) => (n === 1 ? `1 ${uno}` : `${n} ${varios}`);
const duracion = (meses) => (meses > 1 ? `los primeros ${meses} meses` : 'el primer mes');

function redesDelPlan(b) {
  const publicaciones = Number(b['marketing.publicaciones_mes']) || 0;
  const reels = Number(b['marketing.reels_mes']) || 0;
  return [
    publicaciones && unidades(publicaciones, 'publicación', 'publicaciones'),
    reels && unidades(reels, 'reel', 'reels'),
  ].filter(Boolean).join(' y ');
}

function TarjetaPlan({ plan, planes, vista, onElegir }) {
  const tipo = plan.codigo.replace('TALLER_', '');
  const Icono = ICONOS[tipo] || Layers;
  const { lema, recomendado } = vista.lemas[tipo] || {};
  const lanzamiento = lanzamientoDe(plan, planes);
  const redes = redesDelPlan(plan.beneficios);
  return (
    <article className={`bp-plan${recomendado ? ' bp-recomendado' : ''}`}>
      <div className="bp-cabecera">
        {recomendado && <span className="bp-etiqueta">Recomendado</span>}
        <Icono size={32} aria-hidden="true" />
        <div>
          <h3>{plan.nombre}</h3>
          <small>{lema}</small>
        </div>
      </div>
      <div className="bp-precio">
        {lanzamiento ? (
          <>
            <span className="bp-antes">Antes <s>{montoCLP(plan.mensualidad)}</s><em>−{montoCLP(lanzamiento.descuento)}</em></span>
            <strong>{montoCLP(plan.mensualidad - lanzamiento.descuento)}</strong>
            <span>{lanzamiento.meses > 1 ? 'al mes ' : ''}{duracion(lanzamiento.meses)}, IVA incluido</span>
            <span className="bp-despues">Desde el mes {lanzamiento.meses + 1}: {montoCLP(plan.mensualidad)} al mes</span>
          </>
        ) : (
          <>
            <strong>{montoCLP(plan.mensualidad)}</strong>
            <span>al mes, IVA incluido</span>
          </>
        )}
      </div>
      <p className="bp-dato">{vista.catalogo(plan.beneficios)}<small>{vista.datoPie}</small></p>
      {redes && <p className="bp-dato"><span>{redes}</span><small>cada mes en nuestras redes</small></p>}
      <ul>
        {vista.incluye(plan.beneficios).map((valor, i) => (
          <li key={vista.filas[i]} className={valor === null ? 'bp-no' : undefined}>
            <span>
              {(typeof valor === 'string' ? valor : valor?.texto) || vista.filas[i]}
              {valor?.pronto && <> <Pronto /></>}
              {valor === null && <span className="bp-oculto"> (no incluido)</span>}
            </span>
          </li>
        ))}
      </ul>
      <button type="button" className="bp-elegir" disabled={!plan.disponible} onClick={() => onElegir(plan.codigo)}>
        {plan.disponible ? `Elegir ${plan.nombre}` : 'Pronto'}
      </button>
    </article>
  );
}

/** Letra chica bajo los planes. La de tiendas usa la implementación y la comisión vigentes. */
function Notas({ esTienda, implementacion, comision, cupo }) {
  if (!esTienda) {
    return (
      <p className="bp-nota">
        <b>Sin inscripción y sin comisión:</b> el cliente te paga directamente a ti. Puedes subir de plan cuando quieras.
      </p>
    );
  }
  return (
    <>
      <p className="bp-nota">
        {cupo ? <><b>Primeras {cupo} tiendas:</b> además te ayudamos a cargar tu catálogo una vez. </> : null}
        Puedes subir de plan cuando quieras.
      </p>
      <p className="bp-nota">
        El descuento es sobre la mensualidad. Se paga además la implementación de {montoCLP(implementacion)} una sola vez
        y {comision} + IVA por cada venta, más el procesamiento de pago. Catálogos sobre 50.000 productos se cargan por etapas.
      </p>
    </>
  );
}

/** Cabecera, ventajas y planes de un perfil (casas de repuestos o talleres). */
export default function PlanesPerfil({ perfil, comision, onCta, onElegir }) {
  const vista = VISTAS[perfil.clave];
  const [todos, setTodos] = useState([]);
  useEffect(() => {
    let vivo = true;
    getPlanesPublicosApi().then((d) => { if (vivo && Array.isArray(d)) setTodos(d); }).catch(() => {});
    return () => { vivo = false; };
  }, []);
  const planes = todos.filter((p) => p.perfil === vista.perfil).sort((a, b) => a.mensualidad - b.mensualidad);
  const lanzamiento = planes.map((p) => lanzamientoDe(p, planes)).find(Boolean);
  return (
    <>
      <header className={`bp-portada bp-portada-${perfil.clave}`}>
        <img src={vista.foto} alt={vista.fotoAlt} />
        <div className="bp-ancho">
          <h1>{perfil.titulo}</h1>
          <p>{perfil.subtitulo}</p>
          <div className="bp-acciones">
            <button type="button" className="bp-boton" onClick={onCta}>{perfil.cta}</button>
            <a href="#planes">Ver planes</a>
          </div>
        </div>
      </header>

      <section className="bp-ancho bp-ventajas" aria-labelledby="bp-ventajas">
        <h2 id="bp-ventajas">{vista.ventajasTitulo}</h2>
        {vista.ventajas.map(({ Icono, titulo, texto }) => (
          <div key={titulo} className="bp-ventaja">
            <Icono size={32} aria-hidden="true" />
            <p><b>{titulo}</b>{texto}</p>
          </div>
        ))}
      </section>

      <section className={`bp-banda bp-banda-${perfil.clave}`} id="planes" aria-labelledby="bp-planes">
        <img className="bp-pieza bp-izquierda" src={vista.piezas[0]} alt="" loading="lazy" />
        <img className="bp-pieza bp-derecha" src={vista.piezas[1]} alt="" loading="lazy" />
        <div className="bp-ancho">
          <h2 id="bp-planes">{vista.planesTitulo}</h2>
          {!planes.length && <p className="bp-nota">Cargando los planes…</p>}
          {lanzamiento && (
            <p className="bp-oferta">
              <b>Lanzamiento: {montoCLP(lanzamiento.descuento)} menos {lanzamiento.meses > 1 ? `cada mes, durante ${lanzamiento.meses} meses` : 'en tu primer mes'}</b>
              <span>{vista.quienes(lanzamiento.cupo)}</span>
            </p>
          )}
          <div className="bp-planes">
            {planes.map((plan) => <TarjetaPlan key={plan.codigo} plan={plan} planes={planes} vista={vista} onElegir={onElegir} />)}
          </div>
          {planes.length > 0 && (
            <Notas esTienda={perfil.clave === 'tiendas'} implementacion={planes[0].implementacion} comision={comision} cupo={lanzamiento?.cupo} />
          )}
        </div>
      </section>

      <section className="bp-ancho bp-incluye" aria-labelledby="bp-incluye">
        <h2 id="bp-incluye">Incluido en los tres planes</h2>
        <ul>{vista.incluido.map((t) => <li key={t}>{t}</li>)}</ul>
        {vista.local && <img className="bp-local" src={vista.local} alt="Frente de un taller con sus portones abiertos" loading="lazy" />}
      </section>
    </>
  );
}
