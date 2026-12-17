import React, { useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { useAutomotora } from '../../../hooks/useAutomotora';
import { profilePath } from '../../../routes/paths';
import { obtenerGarageVehiculo } from '../../../services/garageApi';
import { consejoPorId, listarConsejos, soloProxima } from '../../../utils/garage/consejos';
import { RepuestinAvatar } from '../../assistant/AssistantBits';
import { MAX_VEHICULOS_GARAGE } from '../../../utils/garage/limites';
import { K, useCopiar, useGarage } from '../../garage/comun';
import { fotoConsejo, useGuardados } from '../../garage/Consejos';
import { HojaAgregar } from '../../garage/Hojas';
import RepuesTopLogo from '../../RepuesTopLogo';
import { Boton, Buscador, Hoja, Ico, Txt } from '../ui';
import { Pantalla } from './piezasLlave';

/** Las categorías del panel, en el orden de la app. */
const CATEGORIAS = [['todo', 'Todo', 'm:calendar-check'], ['preventivas', 'Revisiones preventivas', 'm:clipboard-check-outline'], ['aceite', 'Cambio de aceite', 'm:oil'], ['frenos', 'Frenos', 'm:car-brake-alert'], ['bateria', 'Batería', 'm:car-battery'], ['neumaticos', 'Neumáticos', 'm:tire'], ['luces', 'Luces', 'm:car-light-high'], ['diagnostico', 'Diagnóstico de averías', 'm:engine-outline'], ['compra', 'Consejos de compra', 'm:car-search'], ['seguridad', 'Seguridad vial', 'm:traffic-cone'], ['modificaciones', 'Modificaciones', 'm:cog-outline'], ['estetica', 'Cuidado estético', 'm:car-wash']];
const FILTROS = [['paraTi', 'Para ti'], ['recientes', 'Más recientes'], ['populares', 'Más populares'], ['guardados', 'Guardados']];

// En esa foto el auto y el vapor están hacia la izquierda.
const Foto = ({ foto }) => <img src={fotoConsejo(foto)} alt="" loading="lazy" style={foto === 'recalentamiento' ? { objectPosition: '30% 50%' } : undefined} />;
const Guardar = ({ c, guardado, onClick }) => <button type="button" className="al-icono" aria-pressed={guardado} aria-label={`Guardar: ${c.titulo}`} onClick={onClick}><Ico n={guardado ? 'bookmark' : 'bookmark-outline'} s={20} c={guardado ? 'var(--p)' : 'var(--negro)'} /></button>;
const Compartir = ({ c, onClick }) => <button type="button" className="al-icono" aria-label={`Compartir: ${c.titulo}`} onClick={onClick}><Ico n="arrow-redo-outline" s={20} c="var(--negro)" /></button>;

/** Cómo están los autos del Garage: ordena los consejos. Mientras llega el detalle basta la próxima mantención de cada uno. */
function useEntradas(activo) {
  const { data: autos = [] } = useGarage();
  const propios = activo ? autos : [];
  const detalles = useQueries({ queries: propios.map((v) => ({ queryKey: K.auto(v.id), queryFn: () => obtenerGarageVehiculo(v.id) })) });
  return propios.map((v, i) => (detalles[i]?.data ? { vehiculo: v, mantenciones: detalles[i].data.mantenciones } : soloProxima([v])[0]));
}

const Portada = () => (
  <section className="al-portada">
    <img src={fotoConsejo('luces')} alt="" />
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M62 100 C80 96 93 82 100 62 L100 100 Z" fill="var(--p)" /></svg>
    <RepuestinAvatar size={88} />
    <div><Txt v="overline" c="inverse">Repuestín te comparte el</Txt><Txt v="h2" c="inverse">Consejo del <b>Mecánico</b></Txt><Txt v="caption" c="inverse" as="p">Tips, mantenimientos y recomendaciones para que tu auto siempre rinda al máximo.</Txt></div>
  </section>
);

/** El primero de la lista: texto sobre azul y su foto a la derecha, tras una franja curva. */
function Destacado({ c, guardado, onAbrir, onGuardar, onCompartir }) {
  return (
    <article className="al-destacado">
      <button type="button" onClick={onAbrir} aria-label={`Consejo destacado: ${c.titulo}`}>
        <span className="al-destacado-foto"><Foto foto={c.foto} /></span>
        <svg viewBox="0 0 44 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0 L40 0 C24 30 12 65 8 100 L0 100 Z" fill="var(--p)" /><path d="M0 0 L32 0 C16 30 6 65 2 100 L0 100 Z" fill="var(--marino)" /></svg>
        <span className="al-destacado-texto">
          <span className="al-insignia"><Ico n={c.urgente ? 'alert-circle' : 'star'} s={12} c={c.urgente ? 'var(--mal)' : 'var(--p)'} /><Txt v="overline" w={800} l={1}>{c.para ?? 'Consejo destacado'}</Txt></span>
          <Txt v="strong" w={800} c="inverse" l={4}>{c.titulo}</Txt>
          <Txt v="caption" c="inverse" l={4}>{c.resumen}</Txt>
          <span className="al-autor"><RepuestinAvatar size={32} /><span><Txt v="label" c="inverse">Repuestín</Txt><Txt v="overline" c="inverse">Tu asistente del Garage</Txt></span></span>
        </span>
      </button>
      <div className="al-destacado-acciones"><Guardar c={c} guardado={guardado} onClick={onGuardar} /><hr /><Compartir c={c} onClick={onCompartir} /></div>
    </article>
  );
}

const EnRejilla = ({ c, guardado, onAbrir, onGuardar }) => (
  <li className="al-consejo">
    <button type="button" onClick={onAbrir} aria-label={`${c.tipo}: ${c.titulo}`}>
      <span className="al-consejo-foto"><Foto foto={c.foto} /><span className="al-insignia"><Ico n={c.tipo === 'Guía práctica' ? 'book-outline' : 'bulb-outline'} s={12} /><Txt v="overline" w={700}>{c.tipo}</Txt></span></span>
      <span className="al-consejo-texto"><Txt v="label" w={800} l={3}>{c.titulo}</Txt>{c.para && <Txt v="overline" c={c.urgente ? 'error' : 'warning'} l={1}>{c.para}</Txt>}</span>
    </button>
    <footer><span className="al-autor"><RepuestinAvatar size={24} /><Txt v="label">Repuestín</Txt></span><Guardar c={c} guardado={guardado} onClick={onGuardar} /></footer>
  </li>
);

/** «Consejo del Mecánico»: categorías, buscador y lo que conviene leer según los autos del Garage (`app/garage/consejos.tsx`). */
export default function Consejos() {
  const { esAutomotora } = useAutomotora();
  const [parametros, setParametros] = useSearchParams();
  const { data: autos } = useGarage();
  const entradas = useEntradas(!esAutomotora);
  const [agregando, setAgregando] = useState(false);
  const [categoria, setCategoria] = useState('todo');
  const [filtro, setFiltro] = useState('paraTi');
  const [busqueda, setBusqueda] = useState('');
  const [soloMisVehiculos, setSoloMisVehiculos] = useState(false);
  const [guardados, guardar] = useGuardados();
  const [copiado, copiar] = useCopiar();
  const abierto = consejoPorId(parametros.get('consejo'));
  const abrir = (id) => setParametros(id ? { consejo: id } : {}, { replace: !id, preventScrollReset: true });
  const compartir = (c) => {
    const text = `${c.titulo}\n${c.resumen}\n\n${c.pasos.map((p) => `• ${p}`).join('\n')}\n\nConsejo del mecánico · RepuesTop`;
    if (navigator.share) navigator.share({ title: c.titulo, text }).catch(() => {}); else copiar(text);
  };
  const [destacado, ...resto] = listarConsejos({ entradas, filtro, categoria, busqueda, guardados, soloMisVehiculos });
  const vacio = filtro === 'populares' ? 'Todavía no medimos qué consejos se leen más. Pronto verás aquí los favoritos.'
    : filtro === 'guardados' && guardados.length === 0 ? 'Toca el marcador de un consejo para guardarlo aquí.'
      : soloMisVehiculos ? 'Tus vehículos no tienen consejos pendientes con estos filtros.' : 'No encontramos consejos con esa búsqueda.';
  return (
    <Pantalla className="al-consejos" volver={profilePath(esAutomotora ? 'flota' : 'garage')} accion={!esAutomotora && autos && autos.length < MAX_VEHICULOS_GARAGE ? { icono: 'add', texto: 'Agregar vehículo', alTocar: () => setAgregando(true) } : undefined} titulo={<><span className="sr-only">Consejo del Mecánico</span><RepuesTopLogo height={30} /></>}>
      <Portada />
      <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Buscar consejos, mantenimientos o temas..."><button type="button" role="switch" aria-checked={soloMisVehiculos} className="al-filtro" aria-label="Mostrar solo lo que necesitan mis vehículos" onClick={() => setSoloMisVehiculos((v) => !v)}><Ico n="options-outline" s={20} /></button></Buscador>
      {soloMisVehiculos && <Txt v="caption" c="primary" as="p">Solo lo que necesitan tus vehículos.</Txt>}
      <div className="al-categorias" role="group" aria-label="Temas">{CATEGORIAS.map(([id, texto, icono]) => <button key={id} type="button" aria-pressed={categoria === id} onClick={() => setCategoria(id)}><Ico n={icono} s={24} /><Txt v="overline" w={700}>{texto}</Txt></button>)}</div>
      <div className="al-orden" role="tablist" aria-label="Qué consejos ver">{FILTROS.map(([id, texto]) => <button key={id} type="button" role="tab" aria-selected={filtro === id} onClick={() => setFiltro(id)}><Txt v="overline" w={700}>{texto}</Txt></button>)}</div>
      {copiado && !abierto && <Txt v="caption" c="success" as="p" role="status">Consejo copiado.</Txt>}
      {destacado ? (
        <>
          <Destacado c={destacado} guardado={guardados.includes(destacado.id)} onAbrir={() => abrir(destacado.id)} onGuardar={() => guardar(destacado.id)} onCompartir={() => compartir(destacado)} />
          <ul className="al-rejilla">{resto.map((c) => <EnRejilla key={c.id} c={c} guardado={guardados.includes(c.id)} onAbrir={() => abrir(c.id)} onGuardar={() => guardar(c.id)} />)}</ul>
        </>
      ) : <div className="al-nada"><Ico n="bulb-outline" s={32} c="var(--gris-luz)" /><Txt v="caption" c="muted" as="p" centro>{vacio}</Txt></div>}
      {abierto && (
        <Hoja titulo={abierto.tipo} className="al-detalle" onCerrar={() => abrir(null)} icono={<Guardar c={abierto} guardado={guardados.includes(abierto.id)} onClick={() => guardar(abierto.id)} />} pie={<Boton tipo="borde" ancho onClick={() => compartir(abierto)}>{copiado ? 'Consejo copiado' : 'Compartir'}</Boton>}>
          <div className="al-detalle-foto"><Foto foto={abierto.foto} /></div>
          <Txt v="h2">{abierto.titulo}</Txt>
          <Txt c="muted" as="p">{abierto.resumen}</Txt>
          <ol>{abierto.pasos.map((p, i) => <li key={p}><i aria-hidden="true">{i + 1}</i><Txt>{p}</Txt></li>)}</ol>
          <Txt v="caption" c="subtle" as="p">Es una orientación general: manda lo que diga el manual de tu vehículo y la revisión de un mecánico.</Txt>
        </Hoja>
      )}
      {agregando && <HojaAgregar cuantos={autos.length} onCerrar={() => setAgregando(false)} />}
    </Pantalla>
  );
}
