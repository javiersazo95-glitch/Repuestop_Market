import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatCLP } from '../../../utils/garage/base';
import { antecedente, fallasRegistradas, indicadoresMecanica, KM_ANUAL_REFERENCIA, kilometrajeBajo, piezasPorCambiar, puntajeRepuestop, vistaAntecedente } from '../../../utils/garage/compra';
import { arreglosDelDueno, filasDeclaracion } from '../../../utils/garage/declaracion';
import { fechaCorta } from '../../../utils/garage/documentacion';
import { faltanteLabel, formatKm, ordenarPorUrgencia } from '../../../utils/garage/garage';
import { informesDeTaller, repuestosUsados } from '../../../utils/garage/invitado';
import { colorPorVida, vidaUtil } from '../../../utils/garage/piezas';
import { workshopPath } from '../../../routes/paths';
import { sinMovimiento } from '../../vista';
import { Ico, Txt } from '../ui';
import { ICONO_ESTADO, iconoPieza, Medidor, Pildora, Pista, Tarjeta } from './InvitadoPiezas';
import InvitadoServicio from './InvitadoServicio';

const ICONO_SENAL = { piezas: 'm:cog-outline', fallas: 'm:alert-outline', revision: 'm:clipboard-check-outline', km: 'm:speedometer' };
const COLOR_DECLARADO = { azul: '#0056BF', turquesa: '#0E7490', rojo: '#D92D20', verde: '#0E7038', naranjo: '#C2570C', violeta: '#5B3AD6', ambar: '#9A5A00', marino: '#0A2149', rosa: '#BE185D' };
const SIN_HISTORIAL = 'El dueño compartió solo la ficha: los trabajos de talleres y las fallas no están incluidos.';
const datosDe = (r) => [fechaCorta(r.fecha), r.km != null && formatKm(r.km)].filter(Boolean).join(' · ');

function Cabecera({ ficha, puntaje }) {
  const titulo = !puntaje ? 'Sin datos suficientes' : puntaje.etiqueta === 'Bueno' ? 'Buen estado general' : puntaje.etiqueta === 'Regular' ? 'Estado regular' : 'Requiere atención';
  const detalle = piezasPorCambiar(ficha.mantenciones).length ? 'Requiere mantenimiento prontamente.' : fallasRegistradas(ficha).length ? 'Tiene fallas por revisar.' : puntaje ? 'Sin mantenciones atrasadas.' : 'El dueño aún registra poco de su vehículo.';
  return (
    <section className="ai-puntaje">
      <div><span><Txt v="label" w="700">Puntaje RepuesTop</Txt><Pista titulo="Puntaje RepuesTop" s={16} c="#fff" parrafos={['Promedio de la mecánica (la salud de sus piezas), lo legal y el valor. Lo que no tiene información no entra en la cuenta.', '75 o más es Bueno, de 50 a 74 Regular y bajo 50 pide atención.']} /></span><p><Txt v="display" w="800" as="b">{puntaje?.valor ?? '–'}</Txt> <Txt>/100</Txt></p></div>
      <div><Txt v="strong" w="800" as="h2" l={2}>{titulo}</Txt><Txt v="caption" as="p" l={3}>{detalle}</Txt><i aria-hidden="true"><b style={{ width: `${puntaje?.valor ?? 0}%` }} /></i></div>
      <Medidor puntaje={puntaje} className="ai-medidor-ancho"><Ico n="m:car" s={26} /></Medidor>
    </section>
  );
}

const Barra = ({ vida }) => <i className="ai-barra" aria-hidden="true"><b style={{ width: `${vida ?? 0}%`, background: colorPorVida(vida) }} /></i>;

function Salud({ ficha, todas, onTodas }) {
  const salud = ficha.saludPuntaje;
  const orden = ordenarPorUrgencia(ficha.mantenciones);
  const principales = orden.filter((m) => m.estado !== 'SIN_DATO').slice(0, 4);
  const largo = 2 * Math.PI * 53;
  return (
    <Tarjeta id="ai-salud" icono="m:heart-pulse" color="var(--mal)" titulo="Salud mecánica" bajada="Estado y vida útil de los principales componentes." ayuda={['La salud es el promedio de la vida útil que le queda a cada pieza registrada (100 = todo recién cambiado).', 'Una pieza "por cambiar" es un gasto cercano: tenlo en cuenta al negociar.']}>
      <div className="ai-salud">
        <span className="ai-anillo" role="img" aria-label={salud == null ? 'Vida útil sin datos' : `Vida útil promedio ${salud} por ciento`}>
          <svg viewBox="0 0 118 118" aria-hidden="true"><g fill="none" strokeWidth="12"><circle cx="59" cy="59" r="53" stroke="var(--linea)" />{salud != null && <circle cx="59" cy="59" r="53" stroke={colorPorVida(salud)} strokeLinecap="round" strokeDasharray={`${(largo * Math.max(1, salud)) / 100} ${largo}`} transform="rotate(-90 59 59)" />}</g></svg>
          <Txt v="h1" w="800" as="b">{salud != null ? `${salud}%` : '—'}</Txt><Txt v="overline" c="muted">Vida útil<br />promedio</Txt>
        </span>
        <ul>{principales.length ? principales.map((m) => { const vida = vidaUtil(m) ?? 0; return <li key={m.codigo}><Ico n={iconoPieza(m.codigo)} s={20} /><span><Txt v="label" l={1}>{m.nombre}</Txt><Barra vida={Math.max(3, vida)} /></span><Txt v="caption" w="800" style={{ color: colorPorVida(vida) }}>{vida}%</Txt></li>; }) : <li><Txt v="caption" c="muted">El dueño aún no registra el estado de sus piezas.</Txt></li>}</ul>
      </div>
      {orden.length > 0 && <button type="button" className="ai-ver-todas" aria-expanded={todas} onClick={() => onTodas(!todas)}><Ico n="m:cog-outline" s={20} /><Txt v="strong">{todas ? 'Ocultar' : 'Ver estado de todas las piezas'} ({orden.length})</Txt><Ico n={todas ? 'chevron-up' : 'chevron-forward'} s={20} /></button>}
      {todas && (
        <div><Txt v="overline" c="muted" as="h3">Estado de las piezas</Txt>
          <ul className="ai-piezas">{orden.map((m) => { const vida = vidaUtil(m); return <li key={m.codigo}><Ico n={iconoPieza(m.codigo)} s={20} /><div><p><Txt v="caption" w="700">{m.nombre}</Txt><Txt v="caption" w="800" style={{ color: vida == null ? 'var(--gris)' : colorPorVida(vida) }}>{vida == null ? 'Sin dato' : `${vida}%`}</Txt></p><Barra vida={vida} /><Txt v="label" c="muted">{vida == null ? 'El dueño no ha registrado el último cambio' : faltanteLabel(m)}</Txt></div></li>; })}</ul>
        </div>
      )}
    </Tarjeta>
  );
}

function Registros({ ficha, abierta, onAbierta, onServicio }) {
  const conHistorial = ficha.nivel === 'FICHA_HISTORIAL';
  const usados = repuestosUsados(ficha.registros, ficha.mantenciones);
  const trabajos = informesDeTaller(ficha.registros);
  const fallas = fallasRegistradas(ficha);
  const filas = [
    { id: 'repuestos', icono: 'm:autorenew', color: 'var(--p)', titulo: 'Repuestos cambiados', n: usados.length, nada: 'No hay repuestos cambiados registrados.', lista: () => usados.map((r) => <li key={r.clave}><Ico n={iconoPieza(r.codigo)} s={20} c="var(--marino)" /><Txt v="caption" w="600">{r.nombre} · {r.veces === 1 ? '1 cambio' : `${r.veces} cambios`}</Txt><Txt v="label" c="muted">{fechaCorta(r.fecha)}</Txt></li>) },
    { id: 'trabajos', icono: 'm:cog-outline', color: 'var(--marino)', titulo: 'Trabajos en talleres', n: trabajos.length, nada: 'Ningún taller ha registrado trabajos todavía.', lista: () => trabajos.map((r) => <li key={r.id}><button type="button" className="ai-trabajo" onClick={() => onServicio(r)}><i><Ico n="m:wrench-check-outline" s={20} /></i><span><Txt v="strong">{r.titulo}</Txt><Txt v="caption" c="muted">{datosDe(r)}</Txt><Txt v="label" c="success"><Ico n="checkmark-circle" s={16} c="var(--bien)" /> {r.tallerNombre ?? 'Taller verificado'}</Txt></span><Ico n="chevron-forward" s={20} c="var(--gris-luz)" /></button></li>) },
    { id: 'fallas', icono: 'm:alert-outline', color: 'var(--mal)', titulo: 'Fallas registradas', n: fallas.length, nada: 'No tiene fallas registradas.', lista: () => fallas.map((f) => <li key={f.id}><Ico n="m:engine-outline" s={20} c="var(--mal)" /><span><Txt v="caption" w="700">{f.titulo}</Txt><Txt v="label" c="muted">{datosDe(f)}</Txt>{f.detalle && <Txt v="label" c="muted">{f.detalle}</Txt>}</span></li>) },
  ];
  return (
    <Tarjeta id="ai-historial" icono="m:calendar-month-outline" titulo="Historial y registros" bajada="Eventos importantes del vehículo.">
      <div className="ai-filas">{filas.map((f) => (
        <div key={f.id}>
          <button type="button" className="ai-fila" aria-expanded={abierta === f.id} onClick={() => onAbierta(abierta === f.id ? null : f.id)}><Ico n={f.icono} s={20} c={f.color} /><Txt v="strong" l={1}>{f.titulo}</Txt><Pildora estado={!conHistorial ? 'sinInfo' : !f.n ? 'bien' : f.id === 'fallas' ? 'riesgo' : 'sinInfo'}>{!conHistorial ? 'No compartido' : !f.n ? 'Sin registros' : f.n === 1 ? '1 registro' : `${f.n} registros`}</Pildora><Ico n={abierta === f.id ? 'chevron-up' : 'chevron-forward'} s={20} /></button>
          {abierta === f.id && <div className="ai-detalle">{!conHistorial ? <Txt v="caption" c="muted" as="p">{SIN_HISTORIAL}</Txt> : f.n ? <ul>{f.lista()}</ul> : <Txt v="caption" c="muted" as="p">{f.nada}</Txt>}</div>}
        </div>
      ))}</div>
    </Tarjeta>
  );
}

/** Lo que aportó el dueño al registrar el auto: va marcado como declarado, no lo verificó un taller. */
function Declarado({ ficha }) {
  const declaracion = ficha.compra?.declaracion;
  const filas = filasDeclaracion(declaracion);
  const arreglos = arreglosDelDueno(ficha.registros);
  const notas = declaracion?.notas?.trim();
  return (
    <Tarjeta icono="m:account-check-outline" color="var(--marino)" titulo="Lo que declara el dueño" bajada="Información aportada por el dueño, sin verificar por un taller.">
      {!filas.length && !arreglos.length && !notas && <Txt v="caption" c="muted" as="p">El dueño todavía no ha declarado información del vehículo.</Txt>}
      {(filas.length > 0 || arreglos.length > 0) && (
        <ul className="ai-filas">
          {filas.map((f) => <li key={f.campo} className="ai-fila"><Ico n={`m:${f.icono}`} s={20} c={COLOR_DECLARADO[f.color]} /><Txt v="strong" l={1}>{f.rotulo}</Txt><Pildora estado={f.tono === 'neutro' ? 'neutro' : f.tono}>{f.valor}</Pildora></li>)}
          {arreglos.map((a) => <li key={a.id} className="ai-fila"><Ico n="m:wrench-outline" s={20} c="var(--p)" /><span><Txt v="strong" l={1}>{a.titulo}</Txt><Txt v="caption" c="muted">Declarado por el dueño · {fechaCorta(a.fecha)}</Txt></span>{a.costo != null && <Pildora estado="azul">{formatCLP(a.costo)}</Pildora>}</li>)}
        </ul>
      )}
      {notas && <p className="ai-cita"><Ico n="chatbox-ellipses-outline" s={20} c="var(--gris)" /><Txt v="caption">«{notas}»</Txt></p>}
    </Tarjeta>
  );
}

const Mitad = ({ icono, titulo, estado, etiqueta, children }) => <section className="ai-tarjeta ai-mitad"><header><i><Ico n={icono} s={20} /></i><Txt v="strong" as="h2">{titulo}</Txt></header>{children && <Txt v="caption" c="muted" as="p">{children}</Txt>}<Pildora estado={estado} icono={ICONO_ESTADO[estado]}>{etiqueta}</Pildora></section>;

function RevisionYRecall({ ficha }) {
  const d = ficha.compra?.documentos?.find((x) => x.tipo === 'REVISION_TECNICA');
  const sinDato = !d?.vence || d.estado === 'SIN_DATO';
  const [estado, etiqueta] = sinDato ? ['sinInfo', 'Sin datos'] : { VENCIDO: ['riesgo', 'Vencida'], PRONTO: ['ojo', 'Por vencer'] }[d.estado] || ['bien', 'Al día'];
  const recall = vistaAntecedente(antecedente(ficha, 'RECALL'), 'RECALL');
  return (
    <div className="ai-dos" id="ai-documentos">
      <Mitad icono="m:clipboard-text-outline" titulo="Revisión técnica" estado={estado} etiqueta={etiqueta}>{sinDato ? 'El dueño no la ha registrado.' : `${d.estado === 'VENCIDO' ? 'Venció' : 'Vence'} el ${fechaCorta(d.vence)}${d.estimado ? ' (estimada)' : ''}`}</Mitad>
      <Mitad icono="m:sync-alert" titulo="Llamados a revisión (recall)" estado={!recall ? 'sinInfo' : recall.estado === 'bien' ? 'bien' : 'ojo'} etiqueta={!recall ? 'Sin consultar' : recall.estado === 'bien' ? 'Sin registros' : recall.etiqueta}>{recall && recall.estado !== 'bien' && 'Pide la constancia de la reparación.'}</Mitad>
    </div>
  );
}

function Kilometros({ lecturas }) {
  const ultimas = lecturas.slice(-5);
  const maximo = Math.max(...ultimas.map((l) => l.km), 1);
  return (
    <Tarjeta id="ai-km" icono="m:chart-bar" titulo="Historial de kilometraje" bajada="Evolución registrada." ayuda={['Cada lectura del odómetro que quedó registrada (del dueño o de un taller). El kilometraje nunca debería bajar.', `Un auto particular recorre unos ${formatKm(KM_ANUAL_REFERENCIA)} al año.`]}>
      {ultimas.length ? <ol className="ai-grafico">{ultimas.map((l, i) => { const ultima = i === ultimas.length - 1; return <li key={`${l.fecha}-${l.km}`} aria-label={`${fechaCorta(l.fecha)}: ${formatKm(l.km)}`}>{ultima && <Txt v="overline" w="700">{formatKm(l.km)}</Txt>}<i><b className={i > 0 && l.km < ultimas[i - 1].km ? 'es-menos' : ultima ? 'es-ultima' : ''} style={{ height: `${Math.max(8, (l.km / maximo) * 100)}%` }} /></i><Txt v="overline" c="muted">{mesCorto(l.fecha)}</Txt></li>; })}</ol>
        : <Txt v="caption" c="muted" as="p">Aún no hay lecturas del odómetro registradas.</Txt>}
      {kilometrajeBajo(lecturas) && <p className="ai-alerta"><Ico n="warning" s={20} c="var(--mal)" /><Txt v="caption" c="error">El kilometraje bajó entre dos lecturas. Pide una explicación: podría estar adulterado.</Txt></p>}
    </Tarjeta>
  );
}
/** "nov 26" a partir de "2026-11-01". */
const mesCorto = (fecha) => fechaCorta(fecha).replace(/^\d+ (\w+) \d\d(\d\d)$/, '$1 $2');

/** Puntaje y señales rápidas, salud con las piezas que más preocupan, historial, lo declarado, revisión técnica, recall y kilometraje. */
export default function InvitadoMecanica({ ficha, pedido, sinLegal }) {
  const ir = useNavigate();
  const [todas, setTodas] = useState(false);
  const [abierta, setAbierta] = useState(null);
  const [servicio, setServicio] = useState(null);
  // Cada señal abre su sección y lleva a ella.
  const llevar = (id) => {
    if (id === 'piezas') setTodas(true);
    if (id === 'fallas') setAbierta('fallas');
    setTimeout(() => document.getElementById({ piezas: 'ai-salud', fallas: 'ai-historial', revision: 'ai-documentos', km: 'ai-km' }[id])?.scrollIntoView({ behavior: sinMovimiento() ? 'auto' : 'smooth', block: 'start' }), 60);
  };
  return (
    <>
      <Cabecera ficha={ficha} puntaje={puntajeRepuestop(ficha, pedido, sinLegal)} />
      <div className="ai-indicadores">{indicadoresMecanica(ficha, undefined, sinLegal).map((i) => <button key={i.id} type="button" className={`ai-${i.estado}`} onClick={() => llevar(i.id)} aria-label={`${i.rotulo}: ${i.valor}. Ver detalle`}><i><Ico n={ICONO_SENAL[i.id]} s={20} /></i><Txt v="overline" c="muted" l={1}>{i.rotulo}</Txt><Txt v="label" w="800" l={2}>{i.valor}</Txt><Ico n="chevron-down" s={16} c="var(--gris-luz)" /></button>)}</div>
      <Salud ficha={ficha} todas={todas} onTodas={setTodas} />
      <Registros ficha={ficha} abierta={abierta} onAbierta={setAbierta} onServicio={setServicio} />
      <Declarado ficha={ficha} />
      {!sinLegal && <RevisionYRecall ficha={ficha} />}
      <Kilometros lecturas={ficha.compra?.lecturasKm ?? []} />
      {servicio && <InvitadoServicio ficha={ficha} registro={servicio} onCerrar={() => setServicio(null)} onTaller={(id) => ir(workshopPath(id))} />}
    </>
  );
}
