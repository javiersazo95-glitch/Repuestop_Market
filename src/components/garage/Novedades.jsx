import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BookOpen, CheckCircle2, ChevronRight, Flame, Lightbulb, MessageCircle, Package, ThumbsUp, Users, Wrench } from 'lucide-react';
import { garagePath, postPath, ROUTES } from '../../routes/paths';
import { resolveMediaUrl } from '../../services/api';
import { obtenerTemasMasComentados } from '../../services/comunidadApi';
import { TONO } from '../../utils/garage/base';
import { CONSEJOS, recomendacionesDelGarage, soloProxima } from '../../utils/garage/consejos';
import { estadoVehiculo, faltanteLabel, vehiculoTitulo } from '../../utils/garage/garage';
import { Cargando, ErrorVista, Estado, FotoVista } from '../vista';
import { Pestanas, plural } from './comun';
import { fotoConsejo } from './Consejos';
import FotoAuto from './FotoAuto';

const NIVEL = { urgente: ['Urgente', 'rojo'], pronto: ['Atento', 'ambar'], sinDato: ['Completa', 'azul'], ok: ['Al día', 'verde'], general: ['Consejo', 'gris'] };
const enlaceFeed = (filtro) => `${ROUTES.community}${filtro ? `?${filtro}` : ''}`;
const CATEGORIAS = [['Mantenimiento', Wrench, 'tema=MANTENIMIENTO'], ['Repuestos', Package, 'tema=REPUESTOS'], ['Consejos', Lightbulb, 'tipo=CONSEJO'], ['Experiencias', BookOpen, 'tipo=EXPERIENCIA']];

function Recomendaciones({ autos }) {
  const recomendados = recomendacionesDelGarage(soloProxima(autos));
  const lista = recomendados.length ? recomendados.map((r) => ({ ...r.consejo, clave: r.clave, nivel: r.nivel, arriba: r.vehiculoId ? r.texto : null })) : CONSEJOS.slice(0, 3).map((c) => ({ ...c, clave: c.id, nivel: 'general' }));
  return (
    <>
      <div className="ga-consejos">{lista.map((c) => {
        const [etiqueta, tono] = NIVEL[c.nivel] || NIVEL.general;
        return <article key={c.clave} className="ga-consejo"><Link className="ga-consejo-abrir" to={`${ROUTES.garageTips}?consejo=${c.id}`}><img src={fotoConsejo(c.foto)} alt="" loading="lazy" /><span><Estado tono={tono}>{etiqueta}</Estado>{c.arriba && <em>{c.arriba}</em>}<strong>{c.titulo}</strong><p>{c.resumen}</p></span></Link></article>;
      })}</div>
      <Link className="vp-enlace ga-al-final" to={ROUTES.garageTips}>Ver todos los consejos <ArrowRight size={17} aria-hidden="true" /></Link>
    </>
  );
}

function MisAutos({ autos }) {
  const pendientes = autos.filter((a) => a.proxima && !['OK', 'SIN_DATO'].includes(a.proxima.estado));
  if (!pendientes.length) return <p className="ga-nada"><CheckCircle2 size={22} aria-hidden="true" /> {autos.length ? 'Tus autos no tienen mantenciones pendientes.' : 'Agrega tu auto para ver aquí sus novedades.'}</p>;
  return (
    <ul className="ga-pendientes">{pendientes.map((a) => {
      const estado = estadoVehiculo(a.proxima);
      return <li key={a.id}><Link to={garagePath(a.id)}><span className="ga-pendiente-foto"><FotoAuto auto={a} alt="" /></span><span><strong>{vehiculoTitulo(a)}</strong><small>{a.proxima.nombre}: {faltanteLabel(a.proxima)}</small></span><Estado tono={TONO[estado.tone]}>{estado.label}</Estado><ChevronRight size={20} aria-hidden="true" /></Link></li>;
    })}</ul>
  );
}

function Comunidad() {
  const temas = useQuery({ queryKey: ['comunidad', 'temas'], queryFn: obtenerTemasMasComentados });
  return (
    <div className="ga-novedades-comunidad">
      <section className="vp-caja ga-comunidad-portada">
        <img src="/garage/comunidad-portada.webp" alt="" loading="lazy" />
        <div><h4><Users size={20} aria-hidden="true" /> Comunidad RepuesTop</h4><p className="ga-apoyo">Un espacio para compartir, aprender y resolver dudas con otros conductores.</p><Link className="vp-boton" to={ROUTES.community}>Ingresar a la Comunidad <ArrowRight size={18} aria-hidden="true" /></Link></div>
      </section>
      <section className="vp-caja">
        <header><h4><Flame size={20} aria-hidden="true" /> Temas más comentados</h4><Link className="vp-enlace" to={enlaceFeed('orden=comentadas')}>Ver más temas</Link></header>
        {temas.isPending ? <Cargando filas={2} /> : temas.isError ? <ErrorVista titulo="No pudimos cargar los temas" onReintentar={temas.refetch} /> : temas.data.length === 0 ? <p className="ga-apoyo">Todavía no hay temas comentados.</p> : (
          <ul className="ga-temas-comunidad">{temas.data.map((t) => <li key={t.id}><Link to={postPath(t.id)}><span className="ga-tema-foto"><FotoVista src={resolveMediaUrl(t.imagenUrl)} icono={MessageCircle} /></span><span><strong>{t.titulo}</strong><small><MessageCircle size={15} aria-hidden="true" /> {plural(t.comentarios, 'comentario', 'comentarios')} · <ThumbsUp size={15} aria-hidden="true" /> {t.meGusta}</small></span><ChevronRight size={20} aria-hidden="true" /></Link></li>)}</ul>
        )}
        <nav className="ga-chips" aria-label="Temas para conversar">{CATEGORIAS.map(([texto, Icono, filtro]) => <Link key={texto} className="vp-chip" to={enlaceFeed(filtro)}><Icono size={17} aria-hidden="true" /> {texto}</Link>)}</nav>
      </section>
    </div>
  );
}

/** Novedades del Garage, como en el celular: consejos según cómo están los autos, los autos con algo pendiente y la Comunidad. */
export default function Novedades({ autos }) {
  const [ver, setVer] = useState('recomendaciones');
  return (
    <section className="ga-grupo ga-novedades">
      <h3>Novedades del Garage</h3>
      <Pestanas etiqueta="Novedades del Garage" activa={ver} onElegir={setVer} items={[{ id: 'recomendaciones', texto: 'Recomendaciones' }, { id: 'mios', texto: 'Mis autos' }, { id: 'comunidad', texto: 'Comunidad' }]} />
      {ver === 'recomendaciones' && <Recomendaciones autos={autos} />}
      {ver === 'mios' && <MisAutos autos={autos} />}
      {ver === 'comunidad' && <Comunidad />}
    </section>
  );
}
