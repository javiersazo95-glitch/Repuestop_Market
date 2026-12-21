import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Bookmark, BookmarkCheck, Car, Lightbulb, Share2 } from 'lucide-react';
import { useAutomotora } from '../../hooks/useAutomotora';
import { garagePath, profilePath } from '../../routes/paths';
import { consejoPorId, CONSEJOS, listarConsejos, recomendacionesDelGarage } from '../../utils/garage/consejos';
import { BarraBuscar, HojaVista, SinResultados, Vacio, VistaPerfil } from '../vista';
import { Pestanas, useCopiar, useGarage, Volver } from './comun';
import { useEntradas } from './useEntradas';
import { ICONO_CATEGORIA } from './iconos';

export const CATEGORIAS = { preventivas: 'Cuidado general', aceite: 'Aceite', frenos: 'Frenos', bateria: 'Batería', neumaticos: 'Neumáticos', luces: 'Luces', diagnostico: 'Fallas y testigos', compra: 'Comprar un auto', seguridad: 'Seguridad', modificaciones: 'Modificaciones', estetica: 'Pintura y limpieza' };
const PNG = ['aceite', 'neumaticos', 'luces', 'revision', 'vial'];
export const fotoConsejo = (foto) => `/garage/consejo-${foto.replace(/[A-Z]/g, (l) => `-${l.toLowerCase()}`)}.${PNG.includes(foto) ? 'png' : 'jpg'}`;
const CLAVE = 'repuestop.garage.consejos-guardados';
const leerGuardados = () => { try { const l = JSON.parse(localStorage.getItem(CLAVE)); return Array.isArray(l) ? l : []; } catch { return []; } };

/** Los consejos guardados, en este navegador. */
export function useGuardados() {
  const [guardados, setGuardados] = useState(leerGuardados);
  const guardar = (id) => setGuardados((antes) => {
    const ahora = antes.includes(id) ? antes.filter((x) => x !== id) : [id, ...antes];
    try { localStorage.setItem(CLAVE, JSON.stringify(ahora)); } catch { /* sin espacio: vale por esta visita */ }
    return ahora;
  });
  return [guardados, guardar];
}

export default function Consejos() {
  const ir = useNavigate();
  const { esAutomotora } = useAutomotora();
  const [parametros, setParametros] = useSearchParams();
  const { data: autos = [] } = useGarage();
  const [filtro, setFiltro] = useState('paraTi');
  const [categoria, setCategoria] = useState('todo');
  const [busqueda, setBusqueda] = useState('');
  const [soloMisVehiculos, setSoloMisVehiculos] = useState(false);
  const [guardados, guardar] = useGuardados();
  const [copiado, copiar] = useCopiar();
  const abierto = consejoPorId(parametros.get('consejo'));
  const entradas = useEntradas(!esAutomotora);
  const lista = listarConsejos({ entradas, filtro, categoria, busqueda, guardados, soloMisVehiculos });
  const compartir = (c) => {
    const text = `${c.titulo}\n${c.resumen}\n\n${c.pasos.map((p) => `• ${p}`).join('\n')}\n\nConsejo del mecánico · RepuesTop`;
    if (navigator.share) navigator.share({ title: c.titulo, text }).catch(() => {}); else copiar(text);
  };
  const vacio = filtro === 'populares' ? 'Todavía no medimos qué consejos se leen más. Pronto verás aquí los favoritos.'
    : soloMisVehiculos ? 'Tus autos no tienen consejos pendientes con estos filtros.' : null;
  const [urgente] = recomendacionesDelGarage(entradas).filter((r) => r.vehiculoId && r.codigo);
  const abrir = (id) => setParametros(id ? { consejo: id } : {}, { replace: !id, preventScrollReset: true });
  const esta = abierto && guardados.includes(abierto.id);
  return (
    <VistaPerfil vista="garage_consejos" perfil="buyer" icono={Lightbulb} titulo="Consejos del mecánico" bajada="Lo que todo dueño debería saber, en dos minutos." className="ga"
      consejo={urgente ? { texto: `${urgente.titulo}. ${urgente.texto}.`, boton: 'Ver esa pieza', alTocar: () => ir(`${garagePath(urgente.vehiculoId, 'inspeccion')}?pieza=${urgente.codigo}`) } : { texto: 'Un auto avisa antes de fallar. Aquí te enseño a escucharlo y a gastar menos.' }}>
      <Volver a={profilePath(esAutomotora ? 'flota' : 'garage')}>{esAutomotora ? 'Mi flota' : 'Mi Garage'}</Volver>
      <Pestanas etiqueta="Qué consejos ver" activa={filtro} onElegir={setFiltro} items={[{ id: 'paraTi', texto: autos.length && !esAutomotora ? 'Para tu auto' : 'Todos' }, { id: 'recientes', texto: 'Más nuevos' }, { id: 'populares', texto: 'Más populares' }, { id: 'guardados', texto: 'Guardados', cuantos: guardados.length }]} />
      <BarraBuscar valor={busqueda} onCambio={setBusqueda} placeholder="Frenos, batería, luz prendida…" />
      {!esAutomotora && autos.length > 0 && <button type="button" role="switch" aria-checked={soloMisVehiculos} className="vp-chip ga-solo-mios" onClick={() => setSoloMisVehiculos((v) => !v)}><Car size={17} aria-hidden="true" /> Solo lo que necesitan mis autos</button>}
      {copiado && !abierto && <p className="ga-apoyo" role="status">Consejo copiado.</p>}
      <div className="ga-chips" role="group" aria-label="Temas">
        {['todo', ...Object.keys(CATEGORIAS)].map((c) => { const Icono = ICONO_CATEGORIA[c]; return <button key={c} type="button" className="vp-chip" aria-pressed={categoria === c} onClick={() => setCategoria(c)}><Icono size={17} aria-hidden="true" /> {CATEGORIAS[c] || 'Todo'}</button>; })}
      </div>
      {lista.length === 0 ? (filtro === 'guardados' && !busqueda && categoria === 'todo' ? <Vacio icono={Bookmark} titulo="No has guardado ninguno">Toca el marcador de un consejo para tenerlo a mano.</Vacio> : vacio ? <Vacio icono={Lightbulb} titulo="No hay consejos aquí">{vacio}</Vacio> : <SinResultados que="consejos" onLimpiar={() => { setBusqueda(''); setCategoria('todo'); }} />) : (
        <div className="ga-consejos">
          {lista.map((c) => (
            <article key={c.id} className={`ga-consejo ${c.urgente ? 'is-urgente' : ''}`}>
              <button type="button" className="ga-consejo-abrir" onClick={() => abrir(c.id)}><img src={fotoConsejo(c.foto)} alt="" loading="lazy" /><span>{c.para ? <em>{c.para}</em> : <small>{CATEGORIAS[c.categoria]}</small>}<strong>{c.titulo}</strong><p>{c.resumen}</p><b>Leer <ArrowRight size={16} aria-hidden="true" /></b></span></button>
              <button type="button" className="ga-guardar" aria-pressed={guardados.includes(c.id)} aria-label={`Guardar: ${c.titulo}`} onClick={() => guardar(c.id)}>{guardados.includes(c.id) ? <BookmarkCheck size={20} aria-hidden="true" /> : <Bookmark size={20} aria-hidden="true" />}</button>
            </article>
          ))}
        </div>
      )}
      {abierto && (
        <HojaVista titulo={abierto.titulo} bajada={CATEGORIAS[abierto.categoria]} onCerrar={() => abrir(null)}
          pie={<><button type="button" className="vp-boton is-suave" onClick={() => compartir(abierto)}><Share2 size={18} aria-hidden="true" /> {copiado ? 'Consejo copiado' : 'Compartir'}</button><button type="button" className="vp-boton is-suave" onClick={() => guardar(abierto.id)}>{esta ? <BookmarkCheck size={18} aria-hidden="true" /> : <Bookmark size={18} aria-hidden="true" />} {esta ? 'Guardado' : 'Guardar'}</button><button type="button" className="vp-boton" onClick={() => abrir(CONSEJOS[(CONSEJOS.findIndex((c) => c.id === abierto.id) + 1) % CONSEJOS.length].id)}>Otro consejo <ArrowRight size={18} aria-hidden="true" /></button></>}>
          <div className="ga-consejo-detalle"><img src={fotoConsejo(abierto.foto)} alt="" /><p>{abierto.resumen}</p><ol className="vp-pasos">{abierto.pasos.map((p) => <li key={p}>{p}</li>)}</ol><p className="ga-apoyo">Es una orientación general: manda lo que diga el manual de tu auto y la revisión de un mecánico.</p></div>
        </HojaVista>
      )}
    </VistaPerfil>
  );
}
