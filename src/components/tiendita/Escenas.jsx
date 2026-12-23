import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowRight, BadgeCheck, CalendarCheck, Check, Package, ShieldCheck, Flame, Heart, MapPin, MessagesSquare, Play, Search, ShoppingCart, Star, Store, Truck, UserPlus, Users, Volume2, Wrench,
} from 'lucide-react';
import TarjetaDestacada from '../home/TarjetaDestacada';
import ProductTopBadge from '../ProductTopBadge';
import { RepuestinAvatar } from '../assistant/AssistantBits';
import { esInforme, porId, seGasta } from './catalogo';
import '../../styles/home-sections.css';
import '../../styles/vivo.css';
import '../../styles/compra-vivo.css';

/*
 * Las vistas previas de la Tiendita: cada escena es una maqueta de la página real (con las mismas tarjetas y colores
 * del inicio) en un «navegador» de 1180 px que se achica hasta caber. El negocio de la cuenta va marcado con «Tú».
 */

const ANCHO = 1080;
const PORTADAS = ['/repuestos_warehouse_bg.jpg', '/workshop-hero-mechanic.webp', '/directory_hero_warehouse.jpg', '/taller_cover.webp', '/automotora/portada-panel.webp'];
const OTROS = {
  seller: [['Repuestos del Sur', 'Chillán', '#0e8a52'], ['Frenos Alameda', 'Santiago', '#c8141b'], ['Motor Express', 'Las Condes', '#7c3aed']],
  workshop: [['Taller Los Andes', 'Maipú', '#0F4EC2'], ['Mecánica Ruiz', 'Ñuñoa', '#ff8a1f'], ['Servicio Express', 'Providencia', '#7c3aed']],
  dealer: [['Autos Pacífico', 'Viña del Mar', '#0F4EC2'], ['Motorshop', 'Vitacura', '#0e8a52'], ['Car Center', 'La Florida', '#ff8a1f']],
  buyer: [['Repuestos del Sur', 'Chillán', '#0e8a52'], ['Taller Los Andes', 'Maipú', '#0F4EC2'], ['Autos Pacífico', 'Viña del Mar', '#8f1d35']],
};
// Fotos de producto que ya usa el catálogo (fondo blanco, la pieza completa).
const P = '/category-parts';
const REPUESTOS = [
  ['Pastillas de freno delanteras', `${P}/brakes-subcategories/pastillas-freno.png`, 24990, 32990],
  ['Kit de embrague completo', `${P}/clutch-subcategories/kit-embragues.png`, 89990, 104990],
  ['Amortiguador trasero', `${P}/suspension-subcategories/amortiguadores.png`, 39990, null],
  ['Filtro de aceite', `${P}/filters-subcategories/filtro-aceite.png`, 6990, 8990],
  ['Alternador 90A', `${P}/electrical-subcategories/alternador.png`, 129990, null],
];
const nf = (n) => n.toLocaleString('es-CL');
const iniciales = (nombre) => String(nombre).split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

/** El navegador a escala. `ruta` va en la barra de dirección. */
export function Pantalla({ ruta, children, fondo = '#f4f7fc' }) {
  const marco = useRef(null);
  const hoja = useRef(null);
  const [escala, setEscala] = useState(0.4);
  const [alto, setAlto] = useState(0);
  useLayoutEffect(() => {
    const medir = () => {
      const s = (marco.current?.clientWidth || ANCHO) / ANCHO;
      setEscala(s);
      setAlto((hoja.current?.offsetHeight || 0) * s);
    };
    medir();
    const obs = new ResizeObserver(medir);
    if (marco.current) obs.observe(marco.current);
    if (hoja.current) obs.observe(hoja.current);
    return () => obs.disconnect();
  }, []);
  return (
    <div className="tt-pantalla">
      <div className="tt-pantalla-barra" aria-hidden="true">
        <i /><i /><i />
        <span>repuestop.cl{ruta}</span>
      </div>
      <div className="tt-pantalla-marco" ref={marco} style={{ height: alto || undefined }}>
        <div className="tt-pantalla-hoja" ref={hoja} style={{ width: ANCHO, transform: `scale(${escala})`, background: fondo }} inert>
          {children}
        </div>
      </div>
    </div>
  );
}

function Cabecera({ activa }) {
  return (
    <div className="tm-cabecera">
      <div className="tm-cabecera-fila">
        <img src="/repuestop_horizontal_logo.png" alt="" />
        <span className="tm-buscar"><span>Ingresa el nombre del repuesto o código OEM</span><b><Search size={16} /> Buscar repuestos</b></span>
        <span className="tm-cuenta"><Users size={18} /> Mi cuenta</span>
        <span className="tm-cuenta"><ShoppingCart size={18} /> Carrito</span>
      </div>
      <nav>
        {['Catálogo de repuestos', 'Encargar repuesto', 'Casas de repuestos', 'Fallas automotrices', 'Servicios automotrices', 'Comunidad'].map((t) => (
          <span key={t} className={t === activa ? 'is-activa' : ''}>{t}</span>
        ))}
      </nav>
    </div>
  );
}

/** El cartel «¡Tú!» que marca al negocio de la cuenta. */
const Tu = ({ texto = '¡Tú aquí!' }) => <span className="tm-tu"><RepuestinAvatar size={30} /> {texto}</span>;

function Tarjetas({ perfil, yo, n = 3 }) {
  const etiquetas = { seller: ['Toyota', 'Hyundai'], workshop: ['Frenos', 'Mantención'], dealer: ['Usados', 'Financiamiento'] }[perfil] || [];
  const accion = (t) => <span className="hb-btn is-suyo">{t} <ArrowRight size={14} /></span>;
  const texto = { seller: 'Ver tienda', workshop: 'Ver taller', dealer: 'Ver autos' }[perfil] || 'Ver perfil';
  return (
    <>
      <div className="tm-tuyo">
        <Tu />
        <TarjetaDestacada rotulo="Destacada" portada={yo.portada} foto={yo.foto} iniciales={yo.iniciales} nombre={yo.nombre} verificada calificacion={4.9}
          opiniones={128} comuna={yo.comuna} horario="Lun a Vie 09:00 a 18:00" etiquetas={etiquetas} dato="Responde en minutos" accion={accion(texto)} />
      </div>
      {OTROS[perfil].slice(0, n).map(([nombre, comuna, color], i) => (
        <TarjetaDestacada key={nombre} portada={PORTADAS[(i + 1) % PORTADAS.length]} iniciales={iniciales(nombre)} color={color} nombre={nombre} verificada
          calificacion={4.6 - i * 0.2} opiniones={90 - i * 20} comuna={comuna} horario="Lun a Sáb 09:00 a 19:00" etiquetas={etiquetas.slice(0, 1)} accion={accion(texto)} />
      ))}
    </>
  );
}

function HomePerfil({ perfil, yo }) {
  const clase = { seller: 'is-tiendas', workshop: 'is-talleres', dealer: 'is-automotoras' }[perfil];
  const titulo = { seller: ['Casas de repuestos', 'en las que puedes confiar'], workshop: ['Talleres', 'que cuidan tu auto'], dealer: ['Automotoras', 'con autos revisados'] }[perfil];
  const Icono = perfil === 'workshop' ? Wrench : Store;
  return (
    <Pantalla ruta="/">
      <Cabecera />
      <div className="tm-pagina">
        <section className={`hb-vitrina ${clase} tm-vitrina`}>
          <div className="hb-vitrina-panel">
            <span className="hb-vitrina-icono"><Icono size={30} /></span>
            <h2>{titulo[0]} <em>{titulo[1]}</em></h2>
            <ul><li><BadgeCheck size={17} /> Documentos revisados</li><li><BadgeCheck size={17} /> Pagas protegido</li></ul>
            <span className="hb-btn is-sol">Ver todos <ArrowRight size={19} /></span>
          </div>
          <div className="hb-carrusel"><div className="hb-carrusel-fila"><Tarjetas perfil={perfil} yo={yo} n={perfil === 'seller' ? 3 : 2} /></div></div>
        </section>
      </div>
    </Pantalla>
  );
}

const Cara = ({ nombre, color, foto, tamano = 44 }) => (
  <span className="tm-cara" style={{ width: tamano, height: tamano, background: color || '#0F4EC2' }}>{foto ? <img src={foto} alt="" /> : iniciales(nombre)}</span>
);

function Publicacion({ nombre, color, texto, foto }) {
  return (
    <article className="tm-post">
      <header><Cara nombre={nombre} color={color} /><span><b>{nombre}</b><small>hace 2 h · Consulta</small></span></header>
      <p>{texto}</p>
      {foto && <img src={foto} alt="" />}
      <footer><span><Heart size={15} /> 24</span><span><MessagesSquare size={15} /> 8 respuestas</span></footer>
    </article>
  );
}

/** La caja del borde con el negocio de la cuenta primero. */
function CajaLado({ perfil, yo, titulo }) {
  const tipo = { seller: 'Casa de repuestos', workshop: 'Taller', dealer: 'Automotora' }[perfil];
  return (
    <section className="tm-caja">
      <h3><Store size={18} /> {titulo}</h3>
      <ul>
        <li className="tm-tuyo-fila"><Tu texto="Tú" /><Cara nombre={yo.nombre} foto={yo.foto} color="#0F4EC2" /><span><b>{yo.nombre}</b><small>{tipo} · {yo.comuna}</small></span><em>Destacado</em></li>
        {OTROS[perfil].slice(0, 3).map(([n, c, color]) => <li key={n}><Cara nombre={n} color={color} /><span><b>{n}</b><small>{tipo} · {c}</small></span><UserPlus size={18} /></li>)}
      </ul>
    </section>
  );
}

function Comunidad({ perfil, yo }) {
  return (
    <Pantalla ruta="/comunidad">
      <Cabecera activa="Comunidad" />
      <div className="tm-pagina tm-tres">
        <aside className="tm-caja tm-menu"><h3>Comunidad</h3>{['Recientes', 'Siguiendo', 'Mis publicaciones', 'Concursos'].map((t, i) => <span key={t} className={i === 0 ? 'is-activa' : ''}>{t}</span>)}</aside>
        <div className="tm-feed">
          <Publicacion nombre="Camila R." color="#7c3aed" texto="Mi Yaris 2017 hace un ruido al frenar. ¿Pastillas o discos?" foto={`${P}/brakes-subcategories/discos.png`} />
          <Publicacion nombre="Pedro M." color="#0e8a52" texto="¿Alguien sabe dónde encontrar el filtro de cabina del Tucson?" />
        </div>
        <aside><CajaLado perfil={perfil} yo={yo} titulo="Acceso rápido" /><section className="tm-caja"><h3>Más comentados</h3><p className="tm-gris" /><p className="tm-gris" /></section></aside>
      </div>
    </Pantalla>
  );
}

function Personas({ perfil, yo }) {
  const gente = [['Camila R.', '#7c3aed'], ['Pedro M.', '#0e8a52'], ['Andrés P.', '#ff8a1f'], ['Valentina S.', '#c8141b'], ['Jorge L.', '#0ea5e9'], ['Rocío T.', '#0F4EC2']];
  return (
    <Pantalla ruta="/comunidad/personas">
      <Cabecera activa="Comunidad" />
      <div className="tm-pagina">
        <section className="tm-heroe-personas"><h2>Encuentra a quien tiene un auto como el tuyo</h2><span className="tm-campo"><Search size={18} /> Toyota Yaris</span></section>
        <div className="tm-dos">
          <div className="tm-personas">{gente.map(([n, c]) => <article key={n}><Cara nombre={n} color={c} tamano={64} /><b>{n}</b><small>12 publicaciones</small><span>Seguir</span></article>)}</div>
          <aside><CajaLado perfil={perfil} yo={yo} titulo="Te puede servir" /></aside>
        </div>
      </div>
    </Pantalla>
  );
}

function Directorio({ perfil, yo }) {
  const taller = perfil === 'workshop';
  return (
    <Pantalla ruta={taller ? '/talleres' : '/tiendas'}>
      <Cabecera activa={taller ? 'Servicios automotrices' : 'Casas de repuestos'} />
      <div className="tm-pagina">
        <section className="tm-heroe-dir" style={{ backgroundImage: `linear-gradient(90deg,#06307Aee,#0F4EC288), url(${taller ? '/workshop-directory-banner.webp' : '/directory_hero_warehouse.jpg'})` }}>
          <h2>{taller ? 'Servicios automotrices' : 'Casas de repuestos verificadas'}</h2><p>Compara, revisa opiniones y contacta.</p>
        </section>
        <div className="tm-dir">
          <aside className="tm-caja tm-filtros"><h3>Filtros</h3>{['Región', 'Comuna', 'Marcas', 'Envío'].map((f) => <span key={f}>{f}</span>)}</aside>
          <div className="tm-dir-lista">
            <article className="tm-dir-item is-tuyo"><Tu /><div style={{ backgroundImage: `url(${yo.portada})` }}><em>★ Destacado</em></div><Cara nombre={yo.nombre} foto={yo.foto} tamano={52} /><b>{yo.nombre}</b><small><MapPin size={13} /> {yo.comuna}</small><small><Star size={13} fill="#f2a000" color="#f2a000" /> 4,9 · 128 opiniones</small><span>Ver perfil <ArrowRight size={14} /></span></article>
            {OTROS[perfil === 'workshop' ? 'workshop' : 'seller'].map(([n, c, color], i) => (
              <article key={n} className="tm-dir-item"><div style={{ backgroundImage: `url(${PORTADAS[(i + 1) % PORTADAS.length]})` }} /><Cara nombre={n} color={color} tamano={52} /><b>{n}</b><small><MapPin size={13} /> {c}</small><small><Star size={13} /> 4,{6 - i} · {80 - i * 15} opiniones</small><span>Ver perfil <ArrowRight size={14} /></span></article>
            ))}
          </div>
        </div>
      </div>
    </Pantalla>
  );
}

/** Lo que ve quien acaba de pagar un repuesto: la página real de compra lista, con los talleres para instalarlo. */
function TallerCompra({ yo }) {
  const [nombre, foto, precio] = REPUESTOS[0];
  return (
    <Pantalla ruta="/compra-exitosa" fondo="#eaf1fc">
      <Cabecera />
      <main className="purchase-success-page es-vivo tm-compra">
        <section className="ps-fiesta">
          <span className="ps-fiesta-check"><Check size={30} strokeWidth={3} /></span>
          <div className="ps-fiesta-copy">
            <span className="vm-etiqueta"><ShieldCheck size={15} /> Compra protegida</span>
            <h2>¡Listo! <em>Tu compra quedó pagada</em></h2>
          </div>
          <div className="vm-dice"><span className="hc-sello"><RepuestinAvatar size={64} /></span><p><small>Repuestín dice</small>La tienda ya recibió tu pedido. ¿Necesitas quien te lo instale? Mira abajo.</p></div>
        </section>
        <section className="purchase-success-card">
          <header className="purchase-receipt-head">
            <div><div className="purchase-receipt-tags"><span className="purchase-receipt-label">Comprobante de compra</span></div><h1>Pedido RT-10482</h1><p>18 de diciembre de 2026</p></div>
            <span className="purchase-receipt-state"><Check size={13} strokeWidth={3} /> Pagado</span>
          </header>
          <div className="purchase-success-content">
            <section className="purchase-success-products">
              <h2><Package size={19} /> Productos comprados</h2>
              <div className="purchase-success-items">
                <article className="purchase-success-item"><img src={foto} alt="" /><div><strong>{nombre}</strong><span>Repuestos del Sur</span><small>Cantidad: 1</small></div><b>${nf(precio)}</b></article>
              </div>
              <section className="tm-instala">
                <h3><Wrench size={18} /> ¿Quién te lo instala?</h3>
                <div className="tm-instala-item is-tuyo"><Tu texto="Primero tú" /><Cara nombre={yo.nombre} foto={yo.foto} /><span><b>{yo.nombre}</b><small>A 1,2 km · ★ 4,9 · Instalación desde $15.000</small></span><em>Recomendado</em><span className="tm-boton is-chico"><CalendarCheck size={15} /> Agendar</span></div>
                {OTROS.workshop.slice(0, 2).map(([n, c, color]) => <div key={n} className="tm-instala-item"><Cara nombre={n} color={color} /><span><b>{n}</b><small>{c} · ★ 4,5</small></span><span className="tm-boton is-chico is-claro">Ver</span></div>)}
              </section>
            </section>
            <aside className="purchase-success-summary">
              <div className="purchase-success-totals"><div><span>Subtotal</span><strong>${nf(precio)}</strong></div><div><span>Envío</span><strong>$3.990</strong></div><div className="purchase-success-total"><span>Total pagado</span><strong>${nf(precio + 3990)}</strong></div></div>
              <div className="purchase-success-actions"><button type="button" className="purchase-success-primary">Ver detalle del pedido</button><button type="button" className="purchase-success-secondary">Seguir comprando</button></div>
            </aside>
          </div>
        </section>
      </main>
    </Pantalla>
  );
}

function Repuesto({ yo, datos, badge, top, tuyo }) {
  const [titulo, foto, precio, antes] = datos;
  const tarjeta = (
    <article className="hb-part">
      <div className="hb-part-media">
        {badge && (badge[1] === 'paid' ? <ProductTopBadge compact /> : <span className={`hb-part-badge is-${badge[1]}`}>{badge[0]}</span>)}
        {top && <ProductTopBadge compact className="market-product-top-badge" />}
        <span className="hb-part-fav"><Heart size={20} /></span>
        <img src={foto} alt="" />
      </div>
      <div className="hb-part-body">
        <h3><a href="#tiendita">{titulo}</a></h3>
        <p className="hb-part-sub">Toyota · Hyundai · Kia</p>
        <div className="hb-part-store"><span className="hb-part-store-dot"><Store size={11} /></span><strong>{tuyo ? yo.nombre : 'Repuestos del Sur'}</strong><BadgeCheck size={15} /></div>
        <div className="hb-part-rating"><Star size={13} fill="currentColor" /> <b>4.9</b> <span>({tuyo ? 312 : 18} ventas)</span></div>
        <div className="hb-part-ship"><Truck size={14} /> Envío a todo Chile</div>
        <div className="hb-part-price"><strong>${nf(precio)} CLP</strong>{antes && <del>${nf(antes)} CLP</del>}</div>
        <span className="hb-part-buy"><ShoppingCart size={16} /> Comprar ahora</span>
      </div>
    </article>
  );
  return tuyo ? <div className="tm-tuyo-card"><Tu />{tarjeta}</div> : tarjeta;
}

function RepuestoHome({ yo }) {
  return (
    <Pantalla ruta="/">
      <Cabecera />
      <div className="tm-pagina">
        <section className="hb-offers tm-ofertas">
          <div className="hb-offers-lado">
            <h2>Las mejores ofertas <em>en repuestos</em></h2>
            <div className="hb-dice"><span className="hc-sello"><RepuestinAvatar size={84} /></span><p>Elegí estos para ti. Pasa por uno y te cuento.</p></div>
          </div>
          <div className="hb-offers-grid">
            <Repuesto yo={yo} datos={REPUESTOS[0]} badge={['Promocionado', 'paid']} tuyo />
            {REPUESTOS.slice(1, 3).map((r, i) => <Repuesto key={r[0]} yo={yo} datos={r} badge={i === 0 ? ['-15%', 'discount'] : ['Más vendido', 'best']} />)}
          </div>
        </section>
      </div>
    </Pantalla>
  );
}

function RepuestoTop({ yo }) {
  return (
    <Pantalla ruta="/catalogo?q=frenos">
      <Cabecera activa="Catálogo de repuestos" />
      <div className="tm-pagina">
        <h2 className="tm-titulo">Resultados para «frenos» <small>248 repuestos</small></h2>
        <div className="tm-catalogo">
          <Repuesto yo={yo} datos={REPUESTOS[0]} top tuyo />
          {REPUESTOS.slice(1, 4).map((r) => <Repuesto key={r[0]} yo={yo} datos={r} />)}
        </div>
      </div>
    </Pantalla>
  );
}

/** Lo de arriba del perfil público: portada, logo y pestañas. */
function PerfilCabeza({ yo, perfil }) {
  const tipo = { seller: 'Casa de repuestos', workshop: 'Taller', dealer: 'Automotora' }[perfil] || 'Perfil';
  return (
    <>
      <section className="tm-perfil" style={{ backgroundImage: `linear-gradient(0deg,#0b1736cc,#0b173600 70%), url(${yo.portada})` }}>
        <Cara nombre={yo.nombre} foto={yo.foto} tamano={96} />
        <div><h2>{yo.nombre} <BadgeCheck size={22} /></h2><p>{tipo} · {yo.comuna} · ★ 4,9 (128)</p></div>
        <span className="tm-boton">Seguir</span>
      </section>
      <nav className="tm-pestanas"><span className="is-activa">Inicio</span><span>{perfil === 'seller' ? 'Repuestos' : perfil === 'dealer' ? 'Autos' : 'Servicios'}</span><span>Opiniones</span><span>Sobre</span></nav>
    </>
  );
}

function RepuestoPerfil({ yo, perfil }) {
  return (
    <Pantalla ruta={`/tiendas/${yo.slug}`}>
      <Cabecera activa="Casas de repuestos" />
      <div className="tm-pagina">
        <PerfilCabeza yo={yo} perfil={perfil} />
        <h2 className="tm-titulo"><Star size={20} fill="#f2a000" color="#f2a000" /> Destacados de la tienda</h2>
        <div className="tm-catalogo">
          <Repuesto yo={yo} datos={REPUESTOS[0]} badge={['Promocionado', 'paid']} tuyo />
          {REPUESTOS.slice(1, 4).map((r) => <Repuesto key={r[0]} yo={{ ...yo, nombre: yo.nombre }} datos={r} />)}
        </div>
      </div>
    </Pantalla>
  );
}

/** Un reel: video vertical que se reproduce solo (portada con movimiento, textos y barra de avance). */
export function Reel({ yo, perfil, grande = false, apagado = false, foto }) {
  const frases = {
    seller: ['Frenos con 20% OFF', 'Envío a todo Chile', 'Stock real, hoy'],
    workshop: ['Mantención en 1 hora', 'Diagnóstico gratis', 'Agenda en línea'],
    dealer: ['Autos revisados', 'Financiamiento', 'Recibimos tu auto'],
  }[perfil] || ['Lo mejor para tu auto'];
  return (
    <div className={`tm-reel ${grande ? 'is-grande' : ''} ${apagado ? 'is-apagado' : ''}`}>
      <div className="tm-reel-video" style={{ backgroundImage: `url(${foto || yo.portada})` }} />
      <div className="tm-reel-velo" />
      <span className="tm-reel-avance"><i /></span>
      {!apagado && (
        <>
          <div className="tm-reel-frases">{frases.map((f, i) => <b key={f} style={{ '--i': i }}>{f}</b>)}</div>
          <span className="tm-reel-sonido"><Volume2 size={16} /></span>
        </>
      )}
      {apagado && <span className="tm-reel-play"><Play size={22} fill="#fff" /></span>}
      <div className="tm-reel-pie"><Cara nombre={yo.nombre} foto={yo.foto} tamano={30} /><b>{yo.nombre}</b>{!apagado && <span>Ver perfil</span>}</div>
    </div>
  );
}

function ReelPerfil({ yo, perfil }) {
  return (
    <Pantalla ruta={perfil === 'seller' ? `/tiendas/${yo.slug}` : `/comunidad/personas/${yo.slug}`}>
      <Cabecera />
      <div className="tm-pagina">
        <PerfilCabeza yo={yo} perfil={perfil} />
        <div className="tm-reel-zona">
          <div className="tm-tuyo"><Tu texto="Tu reel" /><Reel yo={yo} perfil={perfil} grande /></div>
          <div className="tm-reel-texto"><h3>Conoce {yo.nombre}</h3><p className="tm-gris" /><p className="tm-gris is-corta" /><p className="tm-gris" /><span className="tm-boton">Ver más <ArrowRight size={16} /></span></div>
        </div>
      </div>
    </Pantalla>
  );
}

function ReelHome({ yo, perfil }) {
  const otros = [['Frenos Alameda', '/directory_hero_warehouse.jpg'], ['Taller Los Andes', '/workshop-hero-mechanic.webp'], ['Autos Pacífico', '/automotora/portada-panel.webp'], ['Motor Express', '/taller_cover.webp']];
  return (
    <Pantalla ruta="/">
      <Cabecera />
      <div className="tm-pagina">
        <section className="tm-reels-home">
          <h2><Play size={22} fill="currentColor" /> Reels <em>de la comunidad</em></h2>
          <div className="tm-reels-fila">
            <div className="tm-tuyo"><Tu texto="Tu reel" /><Reel yo={yo} perfil={perfil} grande /></div>
            {otros.map(([n, f]) => <Reel key={n} yo={{ nombre: n }} foto={f} perfil={perfil} apagado />)}
          </div>
        </section>
      </div>
    </Pantalla>
  );
}

function Consultas({ tipo, yo }) {
  const falla = tipo === 'falla';
  const otras = falla
    ? [['Ruido en la suspensión al pasar lomos', 'Hyundai Accent 2014'], ['Luz de check engine encendida', 'Chevrolet Sail 2018'], ['Pierde potencia en subida', 'Kia Rio 2016']]
    : [['Alternador para Nissan V16', 'Nissan V16 2010'], ['Parachoques delantero', 'Suzuki Swift 2019'], ['Bomba de agua', 'Peugeot 208 2017']];
  return (
    <Pantalla ruta={falla ? '/fallas' : '/encargos'}>
      <Cabecera activa={falla ? 'Fallas automotrices' : 'Encargar repuesto'} />
      <div className="tm-pagina">
        <h2 className="tm-titulo">{falla ? 'Fallas que esperan respuesta' : 'Encargos que esperan oferta'} <small>Así lo ven {falla ? 'los talleres' : 'las tiendas'}</small></h2>
        <div className="tm-consultas">
          <article className="tm-consulta is-tuyo"><Tu texto="Tu caso primero" /><em><Flame size={14} /> Prioritario</em><Cara nombre={yo.nombre} foto={yo.foto} /><span><b>{falla ? 'Vibra el volante al frenar' : 'Kit de distribución'}</b><small>Toyota Yaris 2017 · hace 5 min</small></span><span className="tm-boton is-chico">{falla ? 'Responder' : 'Ofertar'}</span></article>
          {otras.map(([t, a], i) => <article key={t} className="tm-consulta"><Cara nombre={['Pedro M.', 'Ana L.', 'Luis F.'][i]} color={['#0e8a52', '#7c3aed', '#ff8a1f'][i]} /><span><b>{t}</b><small>{a} · hace {i + 2} h</small></span><span className="tm-boton is-chico is-claro">Ver</span></article>)}
        </div>
      </div>
    </Pantalla>
  );
}

/** Un extra del plan: el cupo crece ante los ojos. */
function Extra({ oferta }) {
  const [nombre, antes, despues] = oferta.medida;
  const [lleno, setLleno] = useState(false);
  useEffect(() => { const t = setTimeout(() => setLleno(true), 500); return () => clearTimeout(t); }, []);
  return (
    <div className="tm-extra">
      <div className="tm-extra-cabeza"><RepuestinAvatar size={52} /><p><b>¡Agrandado!</b> Tu plan sigue igual y sumas {oferta.titulo.replace('+', '')}.</p></div>
      <div className="tm-extra-medida">
        <span>{nombre}</span>
        <div className="tm-extra-barra"><i style={{ width: `${(antes / despues) * 100}%` }} /><i className={`is-extra ${lleno ? 'is-lleno' : ''}`} style={{ left: `${(antes / despues) * 100}%`, width: lleno ? `${100 - (antes / despues) * 100}%` : 0 }} /></div>
        <div className="tm-extra-cifras"><span>Tu plan: <b>{nf(antes)}</b></span><strong className={lleno ? 'is-lleno' : ''}>{nf(despues)}</strong></div>
      </div>
      <ul className="tm-extra-pasos"><li><b>1</b> Lo agregas aquí</li><li><b>2</b> Se suma a tu cuenta al instante</li><li><b>3</b> {esInforme(oferta.id) ? 'Lo usas en el auto que quieras revisar' : seGasta(oferta.id) ? 'Se usa después de lo de tu plan y no vence' : 'Dura 30 días y lo sumas de nuevo cuando quieras'}</li></ul>
    </div>
  );
}

const ESCENAS = {
  'home-perfil': HomePerfil, comunidad: Comunidad, personas: Personas, directorio: Directorio, 'taller-compra': TallerCompra,
  'repuesto-home': RepuestoHome, 'repuesto-top': RepuestoTop, 'repuesto-perfil': RepuestoPerfil, 'reel-perfil': ReelPerfil, 'reel-home': ReelHome,
  encargo: (p) => <Consultas tipo="encargo" {...p} />, falla: (p) => <Consultas tipo="falla" {...p} />,
};

/** La escena de una oferta. Un pack pasa por cada cosa que trae, sola cada 4 s. */
export default function Escena({ oferta, perfil, yo, paso = 0 }) {
  const actual = oferta.incluye ? porId(oferta.incluye[paso % oferta.incluye.length]) : oferta;
  if (actual.escena === 'extra') return <Extra key={actual.id} oferta={actual} />;
  const Vista = ESCENAS[actual.escena];
  return Vista ? <div className="tm-entra" key={actual.id}><Vista perfil={perfil} yo={yo} oferta={actual} /></div> : null;
}
