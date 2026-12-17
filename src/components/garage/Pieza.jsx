import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, BadgeCheck, Bot, CheckCheck, Eye, Megaphone, Package, Star, Wrench } from 'lucide-react';
import { productPath, workshopPath } from '../../routes/paths';
import { resolveMediaUrl } from '../../services/api';
import { obtenerRecomendaciones } from '../../services/garageApi';
import { formatCLP, TONO } from '../../utils/garage/base';
import { OPCIONES_ACEITE } from '../../utils/garage/bienvenida';
import { estadoLabel, estadoTone, faltanteLabel, formatKm, mesAnioLabel } from '../../utils/garage/garage';
import { colorPorVida, piezaDe, vidaUtil, ZONAS } from '../../utils/garage/piezas';
import { BarraVida, Cargando, Estado, FotoVista } from '../vista';
import { K, mensajeDe, Opciones, Pestanas, plural } from './comun';
import { iconoPieza } from './iconos';

const cadaCuanto = (m) => [m.intervaloKm && formatKm(m.intervaloKm), m.intervaloMeses && plural(m.intervaloMeses, 'mes', 'meses')].filter(Boolean).join(' o ') || 'Sin definir';
const ultimoCambio = (m) => [mesAnioLabel(m.ultimaFecha), m.ultimoKm != null && formatKm(m.ultimoKm)].filter(Boolean).join(' · ') || 'No lo sabemos';

/** Una pieza en una fila: cuánta vida le queda y qué le falta. */
export function FilaPieza({ pieza, elegida, onElegir, children }) {
  const vida = vidaUtil(pieza);
  const Icono = iconoPieza(pieza.codigo);
  const Caja = onElegir ? 'button' : 'div';
  return (
    <Caja className={`ga-pieza es-${TONO[estadoTone(pieza.estado)]} ${elegida ? 'is-elegida' : ''}`} {...(onElegir ? { type: 'button', onClick: onElegir, 'aria-pressed': elegida } : {})}>
      <i><Icono size={20} aria-hidden="true" /></i>
      <span><strong>{pieza.nombre}</strong><small>{pieza.estado === 'SIN_DATO' ? 'Aún no sabemos cuándo se cambió' : faltanteLabel(pieza)}</small></span>
      <em>{vida == null ? '?' : `${vida}%`}</em>
      <BarraVida valor={vida} color="var(--p)" etiqueta={vida == null ? `${pieza.nombre}: sin datos` : `${pieza.nombre}: le queda ${vida}% de vida`} />
      {children}
    </Caja>
  );
}

function Comprar({ pieza, reco, acciones, permisos }) {
  const { data, isPending, error } = reco;
  return (
    <>
      {isPending ? <Cargando filas={1} texto="Buscando repuestos para tu auto" /> : error ? <p className="ga-apoyo">{mensajeDe(error)}</p> : data.repuestos.length === 0
        ? <p className="ga-apoyo">{data.vehiculoSinCatalogo ? 'Tu modelo aún no está en nuestro catálogo, así que no podemos asegurar qué repuesto le sirve.' : 'Hoy no hay ninguno publicado que sepamos que le sirve a tu auto.'} Repuestín puede buscarlo por ti.</p>
        : (
          <ul className="ga-repuestos">
            {data.repuestos.slice(0, 6).map((r) => (
              <li key={r.proveedorProductoId}><Link to={productPath({ id: r.proveedorProductoId, titulo: r.nombre })}>
                <span><FotoVista src={resolveMediaUrl(r.imagenUrl)} icono={Package} /></span>
                <div><strong>{r.nombre}</strong><small>{[r.marca, r.proveedor, r.comuna].filter(Boolean).join(' · ')}</small></div>
                <b>{r.precio && r.modoPrecio !== 'quote_only' ? formatCLP(r.precio) : 'Pedir precio'}</b>
              </Link></li>
            ))}
          </ul>
        )}
      <div className="ga-botones">
        <button type="button" className="vp-boton" onClick={() => acciones({ tipo: 'asistente', repuesto: pieza.nombre })}><Bot size={18} aria-hidden="true" /> Que Repuestín lo busque</button>
        {permisos.encargar && <button type="button" className="vp-boton is-suave" onClick={() => acciones({ tipo: 'encargar', repuesto: pieza.nombre })}><Megaphone size={18} aria-hidden="true" /> Encargarlo a las tiendas</button>}
      </div>
    </>
  );
}

function Talleres({ pieza, reco, acciones, permisos }) {
  const { data, isPending, error } = reco;
  return (
    <>
      {isPending ? <Cargando filas={1} texto="Buscando talleres" /> : error ? <p className="ga-apoyo">{mensajeDe(error)}</p> : data.talleres.length === 0 ? <p className="ga-apoyo">No encontramos talleres para esto todavía.</p>
        : <ul className="ga-talleres">{data.talleres.slice(0, 4).map((t) => <TallerSugerido key={t.id} taller={t} onAgendar={permisos.agendar && t.puedeAgendar ? () => acciones({ tipo: 'agendar', tallerId: t.id, notas: `Revisar o cambiar: ${pieza.nombre.toLowerCase()}` }) : null} />)}</ul>}
      <div className="ga-botones">
        <button type="button" className="vp-boton is-suave" onClick={() => acciones({ tipo: 'talleres' })}><Wrench size={18} aria-hidden="true" /> Ver todos los talleres</button>
        {permisos.falla && <button type="button" className="vp-boton is-suave" onClick={() => acciones({ tipo: 'falla', titulo: '' })}><AlertTriangle size={18} aria-hidden="true" /> Contar una falla</button>}
      </div>
    </>
  );
}

export function TallerSugerido({ taller: t, onAgendar }) {
  return (
    <li>
      <Link to={workshopPath(t.id)} className="ga-taller-foto" aria-label={`Ver ${t.nombre}`}><FotoVista src={resolveMediaUrl(t.logoUrl)} icono={Wrench} /></Link>
      <div><strong>{t.nombre}</strong><small>{[t.motivo, t.comuna, t.precioDesde && `desde ${formatCLP(t.precioDesde)}`].filter(Boolean).join(' · ')}</small>
        {t.opiniones > 0 && <small className="ga-nota-taller"><Star size={14} aria-hidden="true" /> {t.calificacion?.toLocaleString('es-CL')} ({plural(t.opiniones, 'opinión', 'opiniones')})</small>}</div>
      {onAgendar ? <button type="button" className="vp-boton" onClick={onAgendar}>Pedir hora</button> : <Link className="vp-boton is-suave" to={workshopPath(t.id)}>Ver taller</Link>}
    </li>
  );
}

/** Todo de una pieza: cómo está, marcarla como cambiada, dónde comprarla, quién la instala y qué es. `soloVer`: es de otra persona. */
export function PanelPieza({ id, pieza, registros = [], acciones, permisos, ocupado, onCambie, onRapido, soloVer }) {
  const [pestana, setPestana] = useState(permisos.buscar ? 'comprar' : 'pieza');
  const [noSabe, setNoSabe] = useState(false);
  const reco = useQuery({ queryKey: K.de(id, `recomendaciones-${pieza.codigo}`), queryFn: () => obtenerRecomendaciones(id, pieza.codigo), enabled: permisos.buscar, staleTime: 5 * 60_000 });
  const ficha = piezaDe(pieza.codigo);
  const vida = vidaUtil(pieza);
  const sinDato = pieza.estado === 'SIN_DATO';
  const suyos = registros.filter((r) => r.itemsMantencion?.includes(pieza.codigo));
  return (
    <section className={`ga-panel es-${TONO[estadoTone(pieza.estado)]}`} aria-label={pieza.nombre}>
      <header><div><small>{ZONAS[ficha.zona].nombre}</small><h3>{pieza.nombre}</h3></div><Estado tono={TONO[estadoTone(pieza.estado)]}>{estadoLabel(pieza.estado)}</Estado></header>
      {sinDato && soloVer ? <p className="ga-apoyo">Su dueño aún no anota cuándo se cambió. Pregúntale antes de decidir.</p> : sinDato ? (
        <div className="ga-pregunta">
          <strong>¿Cuándo se cambió por última vez?</strong>
          <p>Con eso calculamos cuánta vida le queda y te avisamos a tiempo.</p>
          <Opciones titulo="Cuándo se cambió" opciones={OPCIONES_ACEITE.map((o) => ({ label: o.label, valor: o.meses ?? 'ns' }))} valor={noSabe ? 'ns' : null} deshabilitado={ocupado} onCambiar={(v) => (v === 'ns' ? setNoSabe(true) : onRapido(pieza, v))} />
          {noSabe && <p role="status">No pasa nada: pide que la revisen en tu próxima visita al taller.</p>}
        </div>
      ) : (
        <>
          <div className="ga-panel-vida"><b style={{ color: colorPorVida(vida) }}>{vida}%</b><span>de vida útil<strong>{faltanteLabel(pieza)}</strong></span><BarraVida valor={vida} color={colorPorVida(vida)} /></div>
          <dl className="vp-datos"><div><dt>Último cambio</dt><dd>{ultimoCambio(pieza)}</dd></div><div><dt>Se cambia cada</dt><dd>{cadaCuanto(pieza)}</dd></div></dl>
        </>
      )}
      {!soloVer && <button type="button" className={`vp-boton ${sinDato ? 'is-suave' : 'is-verde'}`} onClick={() => onCambie(pieza)} disabled={ocupado}><CheckCheck size={18} aria-hidden="true" /> {sinDato ? 'Anotar fecha y kilometraje' : 'Ya la cambié'}</button>}
      <Pestanas etiqueta="Sobre esta pieza" activa={pestana} onElegir={setPestana} items={[permisos.buscar && { id: 'comprar', texto: 'Comprar' }, permisos.buscar && { id: 'talleres', texto: 'Talleres' }, { id: 'pieza', texto: 'Qué es' }, { id: 'historial', texto: 'Cambios' }]} />
      <div className="ga-panel-cuerpo">
        {pestana === 'comprar' && <Comprar {...{ pieza, reco, acciones, permisos }} />}
        {pestana === 'talleres' && <Talleres {...{ pieza, reco, acciones, permisos }} />}
        {pestana === 'pieza' && (
          <dl className="ga-que-es">
            <div><dt>Dónde está</dt><dd>{ZONAS[ficha.zona].ubicacion}</dd></div>
            <div><dt>Qué hace</dt><dd>{ficha.queHace}</dd></div>
            <div><dt>Cómo avisa que se gasta</dt><dd><ul>{ficha.senales.map((s) => <li key={s}><Eye size={16} aria-hidden="true" /> {s}</li>)}</ul></dd></div>
            <div className="es-consejo"><dt>Consejo de Repuestín</dt><dd>{ficha.consejo}</dd></div>
          </dl>
        )}
        {pestana === 'historial' && (suyos.length === 0 ? <p className="ga-apoyo">Todavía no hay cambios anotados de esta pieza.</p>
          : <ul className="ga-cambios">{suyos.map((r) => <li key={r.id}><BadgeCheck size={18} aria-hidden="true" /><span><strong>{r.titulo}</strong><small>{[mesAnioLabel(r.fecha), r.km != null && formatKm(r.km), r.tallerNombre].filter(Boolean).join(' · ')}</small></span></li>)}</ul>)}
      </div>
    </section>
  );
}
