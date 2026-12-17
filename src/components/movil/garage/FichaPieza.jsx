import React, { useState } from 'react';
import { garagePath } from '../../../routes/paths';
import { OPCIONES_ACEITE } from '../../../utils/garage/bienvenida';
import { estadoLabel, estadoTone, faltanteLabel, formatKm, mesAnioLabel } from '../../../utils/garage/garage';
import { colorPorVida, piezaDe, vidaUtil } from '../../../utils/garage/piezas';
import { consejoPieza } from '../../../utils/garage/repuestin';
import { plural } from '../../garage/comun';
import { Boton, Cargando, Estado, Ico, Pestanas, Txt } from '../ui';
import { Ayuda } from './comunes';
import { colorEstado } from './RayosX';
import { Carrusel, CompraAviso, FilaTalleres } from './repuestosPieza';

const cadaCuanto = (m) => [m.intervaloKm && formatKm(m.intervaloKm), m.intervaloMeses && plural(m.intervaloMeses, 'mes', 'meses')].filter(Boolean).join(' o ') || '—';
const ultimoCambio = (m) => [mesAnioLabel(m.ultimaFecha), m.ultimoKm != null && formatKm(m.ultimoKm)].filter(Boolean).join(' · ') || '—';

export const fechaRegistro = (iso) => {
  const [a, m, d] = String(iso || '').slice(0, 10).split('-').map(Number);
  return d ? `${d} ${['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][m - 1]} ${a}` : '';
};

const Dato = ({ icono, titulo, children }) => <div><dt><Ico n={icono} s={12} /><Txt v="label" c="muted">{titulo}</Txt></dt><Txt v="caption" as="dd" w={700}>{children}</Txt></div>;
const Bloque = ({ icono, titulo, children }) => <div className="af-bloque"><header><Ico n={icono} s={16} c="var(--p)" /><Txt v="label" c="muted">{titulo.toUpperCase()}</Txt></header><div>{children}</div></div>;

/** Acción en una fila: icono en círculo, qué hace y su detalle. */
const Accion = ({ icono, titulo, children, onClick }) => <button type="button" className="af-accion" onClick={onClick}><i><Ico n={icono} s={20} /></i><span><Txt v="caption" w={700}>{titulo}</Txt><Txt v="label" c="muted">{children}</Txt></span><Ico n="chevron-forward" s={16} c="var(--gris-luz)" /></button>;

/** «¿Cuándo la cambiaste?» de una pieza sin datos. */
function Pregunta({ pieza, ocupado, onRapido, irATalleres }) {
  const [noSabe, setNoSabe] = useState(false);
  return (
    <div className="af-pregunta">
      <Txt v="strong" as="h3">¿Cuándo cambiaste {pieza.nombre.toLowerCase()}?</Txt>
      <Txt v="caption" c="muted" as="p">Con eso calculamos su vida útil y te avisamos cuándo toca.</Txt>
      <div>{OPCIONES_ACEITE.map((o) => <button key={o.label} type="button" aria-pressed={o.meses == null ? noSabe : undefined} disabled={ocupado} onClick={() => (o.meses == null ? setNoSabe(true) : onRapido(pieza, o.meses))}>{o.label}</button>)}</div>
      {noSabe && <p role="status"><Txt v="caption">Sin problema: un taller la revisa y te dice cómo está.</Txt>{irATalleres && <button type="button" className="af-ver" onClick={irATalleres}>Ver talleres</button>}</p>}
    </div>
  );
}

/** Los arreglos en que se cambió la pieza, del más reciente al más antiguo. */
function Cambios({ pieza, registros, onAbrir }) {
  if (!registros) return <Cargando filas={2} alto={64} />;
  const suyos = registros.filter((r) => r.itemsMantencion?.includes(pieza.codigo)).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id);
  if (!suyos.length) return <div className="af-nada es-corto"><Ico n="time-outline" s={24} c="var(--gris)" /><Txt v="caption" c="muted" centro>Todavía no hay arreglos con {pieza.nombre.toLowerCase()} en el historial de tu auto.</Txt></div>;
  const actual = suyos.find((r) => r.fecha === pieza.ultimaFecha);
  return (
    <div className="af-grupo">
      {suyos.map((r) => (
        <button key={r.id} type="button" className={`af-cambio ${r === actual ? 'es-actual' : ''}`} aria-label={`${r.titulo}, ${fechaRegistro(r.fecha)}. Ver informe`} onClick={() => onAbrir(r)}>
          <i className={r.origen === 'TALLER' ? 'es-taller' : ''}><Ico n={r.origen === 'TALLER' ? 'construct' : 'person'} s={16} /></i>
          <span>
            <Txt v="caption" w={800}>{fechaRegistro(r.fecha)}</Txt>
            <Txt v="caption">{[r.origen === 'TALLER' ? r.tallerNombre || 'Taller' : 'Lo registraste tú', r.km != null && formatKm(r.km)].filter(Boolean).join(' · ')}</Txt>
            {r.verificado && <Txt v="label" w={700} c="success" className="af-sello"><Ico n="shield-checkmark" s={12} /> Verificado por taller</Txt>}
            {r === actual && <Txt v="label" w={700} c="primary">Desde aquí se cuenta su vida útil</Txt>}
          </span>
          <Txt v="label" w={700} c="primary" className="af-sello">Informe <Ico n="chevron-forward" s={16} /></Txt>
        </button>
      ))}
    </div>
  );
}

/** La ficha de la pieza elegida: cómo está, «Lo cambié» y, en pestañas, dónde comprarla, quién la instala, su historial y qué es. */
export default function FichaPieza({ id, zona, pieza, reco, compras, registros, permisos, ejecutar, ocupado, onCambie, onRapido, onRegistro }) {
  const [pestana, setPestana] = useState(permisos.buscar ? 'comprar' : 'historial');
  const ficha = piezaDe(pieza.codigo);
  const vida = vidaUtil(pieza);
  const llenos = Math.ceil((vida || 0) / 10);
  const verTodo = `${garagePath(id, 'mantencion')}?pieza=${encodeURIComponent(pieza.codigo)}`;
  return (
    <div className="af-ficha">
      <section className="af-caja">
        <div className="af-entre"><span className="af-zona-nombre"><Ico n={zona.icono} s={12} /><Txt v="label">{zona.nombre}</Txt></span>
          <Ayuda seccion="inspector" titulo="La ficha de la pieza" parrafos={['Arriba ves cuánta vida útil le queda a la pieza que elegiste en el auto, cuándo la cambiaste y cada cuánto se cambia.', 'En las pestañas: dónde comprarla (Comprar), quién la instala (Talleres), cuándo se ha cambiado (Historial) y qué hace y cómo avisa que se gasta (La pieza).']} /></div>
        <div className="af-entre"><Txt v="h2">{pieza.nombre}</Txt><Estado tono={estadoTone(pieza.estado)} chico>{estadoLabel(pieza.estado)}</Estado></div>
        {vida == null ? (
          <>
            <Txt v="caption" c="muted">Vida útil: sin datos</Txt>
            <Pregunta pieza={pieza} ocupado={ocupado} onRapido={onRapido} irATalleres={permisos.buscar && (() => setPestana('talleres'))} />
            <Boton tipo="plano" alto="sm" icono="create-outline" onClick={() => onCambie(pieza)}>Registrar con fecha y kilometraje</Boton>
          </>
        ) : (
          <>
            <div className="af-vida"><Txt v="display" as="b" style={{ color: colorEstado(pieza.estado) }}>{vida}%</Txt><span><Txt v="label" c="muted">VIDA ÚTIL</Txt><Txt v="caption" w={700}>{faltanteLabel(pieza)}</Txt></span></div>
            <div className="af-energia" role="progressbar" aria-label={`${pieza.nombre}: ${vida}% de vida útil`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={vida}>{Array.from({ length: 10 }, (_, i) => <i key={i} style={i < llenos ? { background: colorPorVida(vida) } : undefined} />)}</div>
            <dl className="af-datos"><Dato icono="time-outline" titulo="Último cambio">{ultimoCambio(pieza)}</Dato><Dato icono="repeat-outline" titulo="Se cambia cada">{cadaCuanto(pieza)}</Dato></dl>
            <Boton tipo="borde" ancho icono="checkmark-done" onClick={() => onCambie(pieza)}>Lo cambié</Boton>
          </>
        )}
      </section>

      <Pestanas etiqueta="Sobre esta pieza" activa={pestana} onElegir={setPestana} items={[permisos.buscar && { id: 'comprar', texto: 'Comprar' }, permisos.buscar && { id: 'talleres', texto: 'Talleres' }, { id: 'historial', texto: 'Historial' }, { id: 'pieza', texto: 'La pieza' }].filter(Boolean)} />

      <section className="af-caja">
        {pestana === 'comprar' && (
          <>
            <CompraAviso compras={compras.filter((c) => c.codigo === pieza.codigo)} />
            <Carrusel pieza={pieza} reco={reco} verTodo={verTodo} onEncargar={permisos.encargar && (() => ejecutar({ tipo: 'encargar', repuesto: pieza.nombre }))} />
            <div className="af-acciones">
              <Accion icono="sparkles" titulo="Que Repuestín lo busque" onClick={() => ejecutar({ tipo: 'asistente', repuesto: pieza.nombre })}>Busca en todas las tiendas con los datos de tu auto</Accion>
              {permisos.encargar && <Accion icono="megaphone-outline" titulo="Encargar a las tiendas" onClick={() => ejecutar({ tipo: 'encargar', repuesto: pieza.nombre })}>Las tiendas te cotizan aunque no esté publicado</Accion>}
            </div>
          </>
        )}
        {pestana === 'talleres' && (
          <>
            <div className="af-grupo">
              <div className="af-rotulo"><Ico n="construct" s={16} c="var(--p)" /><Txt v="label" c="muted">TALLERES QUE INSTALAN {pieza.nombre.toUpperCase()}</Txt><Boton tipo="plano" className="af-ver" to={`${verTodo}&pestana=talleres`}>Ver todo</Boton></div>
              {reco.isPending ? <Cargando filas={1} alto={140} /> : reco.error ? <Txt v="caption" c="error" as="p">{reco.error.message}</Txt> : reco.data.talleres.length === 0 ? <Txt v="caption" c="muted" as="p">Todavía no tenemos un taller que instale esta pieza cerca de ti.</Txt> : <FilaTalleres talleres={reco.data.talleres.slice(0, 8)} />}
            </div>
            {permisos.falla && <div className="af-acciones"><Accion icono="warning-outline" titulo="¿Notas algo raro?" onClick={() => ejecutar({ tipo: 'falla', titulo: `Revisar ${zona.nombre.toLowerCase()}` })}>Registra la falla y los talleres revisan {zona.nombre.toLowerCase()}</Accion></div>}
          </>
        )}
        {pestana === 'historial' && <Cambios pieza={pieza} registros={registros} onAbrir={onRegistro} />}
        {pestana === 'pieza' && (
          <>
            <Bloque icono="location-outline" titulo="Dónde está"><Txt v="caption" as="p">{zona.ubicacion}</Txt></Bloque>
            <Bloque icono="build-outline" titulo="Qué hace"><Txt v="caption" as="p">{ficha.queHace}</Txt></Bloque>
            <Bloque icono="alert-circle-outline" titulo="Cómo avisa que se gasta"><ul>{ficha.senales.map((s) => <Txt key={s} v="caption" as="li">{s}</Txt>)}</ul></Bloque>
            <RepuestinDice><Txt v="label" c="primary">Repuestín dice</Txt><Txt v="caption">{consejoPieza(pieza)}</Txt></RepuestinDice>
          </>
        )}
      </section>
    </div>
  );
}

export const RepuestinDice = ({ children }) => <div className="af-dice"><img src="/repuestin.webp" width="36" height="36" alt="Repuestín" /><div>{children}</div></div>;
