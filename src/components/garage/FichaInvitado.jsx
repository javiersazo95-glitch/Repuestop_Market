import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, ClipboardCheck, HelpCircle, ShieldAlert, TriangleAlert } from 'lucide-react';
import { obtenerAnalisisGarage } from '../../services/garageApi';
import { formatCLP } from '../../utils/garage/base';
import { antesDeComprar, indicadoresMecanica, juzgarPrecio, leerMonto, PASOS_COMPRA_SEGURA, puntajeRepuestop, rangoDePrecio, revisionEnTerreno, veredicto, vistaAntecedente } from '../../utils/garage/compra';
import { hayDeclaracion } from '../../utils/garage/declaracion';
import { PUNTOS } from '../../utils/garage/documentacion';
import { cuandoLabel, fechaLarga } from '../../utils/garage/fechas';
import { formatKm, nombreVehiculo, ordenarPorUrgencia, viaLabel } from '../../utils/garage/garage';
import { estadoGeneral } from '../../utils/garage/invitado';
import { colorPorVida } from '../../utils/garage/piezas';
import { Anillo, Aviso, Cargando, Estado, Vacio } from '../vista';
import { conPuntos, Pestanas, Placa, plural } from './comun';
import { LoDeclarado } from './Declaracion';
import FotoAuto from './FotoAuto';
import { Registro } from './Historial';
import { ICONO_PUNTO } from './iconos';
import { FilaPieza } from './Pieza';

const SEMAFORO = { bien: ['verde', CheckCircle2, 'Bien'], ojo: ['ambar', TriangleAlert, 'Ojo'], riesgo: ['rojo', ShieldAlert, 'Cuidado'], sinInfo: ['gris', HelpCircle, 'Sin información'] };
const ANTECEDENTES = ['MULTAS_TAG', 'MULTAS_TRANSITO', 'MULTAS_IMPAGAS', 'ENCARGO_ROBO', 'RECALL'];

function Resumen({ ficha, nombres }) {
  const analisis = useQuery({ queryKey: ['garage', 'analisis', ficha.patente], queryFn: () => obtenerAnalisisGarage(ficha.patente), staleTime: 10 * 60_000, retry: false });
  const a = analisis.data;
  const general = estadoGeneral(ficha.saludPuntaje);
  const declaracion = ficha.compra?.declaracion;
  return (
    <>
      <section className="vp-caja ga-papeles-resumen"><Anillo valor={ficha.saludPuntaje} color={colorPorVida(ficha.saludPuntaje)} tamano={104} etiqueta={`Salud: ${general.label}`} /><div><h3>Salud: {general.label.toLowerCase()}</h3><p>{general.detalle}</p></div></section>
      <dl className="ga-indicadores">{indicadoresMecanica(ficha).map((i) => <div key={i.id} className={`is-${SEMAFORO[i.estado][0]}`}><dt>{i.rotulo}</dt><dd>{i.valor}</dd></div>)}</dl>
      {analisis.isPending ? <Cargando filas={1} texto="Repuestín está revisando este modelo" /> : a?.consejos?.length > 0 && (
        <section className="vp-caja"><h3>Lo que Repuestín sabe de los {a.modelo}</h3><ul className="ga-puntos-texto">{a.consejos.map((c) => <li key={c}>{c}</li>)}</ul>
          {a.fallasPorCategoria.length > 0 && <div className="vp-etiquetas">{a.fallasPorCategoria.slice(0, 5).map((f) => <span key={f.clave}>{f.nombre}: {plural(f.cantidad, 'falla', 'fallas')}</span>)}</div>}</section>
      )}
      {hayDeclaracion(declaracion) && <section className="vp-caja"><h3>Lo que cuenta su dueño</h3><LoDeclarado declaracion={declaracion} /></section>}
      {ficha.registros.length > 0 && <section className="vp-caja"><h3>Lo último que se le hizo</h3><ol className="ga-una">{ficha.registros.slice(0, 2).map((r) => <Registro key={r.id} registro={r} nombres={nombres} invitado />)}</ol></section>}
    </>
  );
}

function Papeles({ compra }) {
  return (
    <div className="ga-puntos">
      {compra.documentos.map((d) => { const Icono = ICONO_PUNTO[d.tipo]; const tono = { AL_DIA: 'verde', PRONTO: 'ambar', VENCIDO: 'rojo', SIN_DATO: 'gris' }[d.estado]; return <div key={d.tipo} className={`ga-punto is-${tono}`}><i><Icono size={22} aria-hidden="true" /></i><span><strong>{d.nombre}</strong><b>{d.vence ? cuandoLabel(d.dias) : 'Sin fecha'}</b>{d.vence && <small>{fechaLarga(d.vence)}{d.estimado ? ' (calculada)' : ''}</small>}</span></div>; })}
      {ANTECEDENTES.map((t) => { const v = vistaAntecedente(compra.antecedentes?.find((x) => x.tipo === t), t); const Icono = ICONO_PUNTO[t]; return <div key={t} className={`ga-punto is-${v ? SEMAFORO[v.estado][0] : 'gris'}`}><i><Icono size={22} aria-hidden="true" /></i><span><strong>{PUNTOS[t].corto}</strong><b>{v?.etiqueta || 'Sin consultar'}</b>{v?.texto && <small>{v.texto}</small>}</span></div>; })}
    </div>
  );
}

function Comprar({ ficha }) {
  const [pide, setPide] = useState('');
  const pedido = leerMonto(pide);
  const v = veredicto(ficha, pedido);
  const puntaje = puntajeRepuestop(ficha, pedido);
  const rango = rangoDePrecio(ficha);
  const juicio = pedido && rango ? juzgarPrecio(pedido, rango) : null;
  const [tono, Icono] = SEMAFORO[v.estado];
  return (
    <>
      <section className={`ga-veredicto is-${tono}`}><Icono size={34} aria-hidden="true" /><div><h3>{v.titulo}</h3><p>{v.texto}</p></div>{puntaje && <Anillo valor={puntaje.valor} color={{ bien: '#12945a', ojo: '#f2a20c', riesgo: '#d6161d' }[puntaje.estado]} tamano={92} texto="de 100" etiqueta={`Puntaje ${puntaje.valor} de 100`} />}</section>
      <section className="vp-caja">
        <h3>¿Cuánto te piden?</h3>
        <label className="vp-campo"><span className="vp-solo-lector">Precio que te piden</span><input inputMode="numeric" value={pide} onChange={(e) => setPide(conPuntos(e.target.value))} placeholder="$ 8.500.000" /><small>{rango ? `${rango.fuente === 'mercado' ? 'En el mercado' : 'Autos parecidos en RepuesTop'}: de ${formatCLP(rango.minimo)} a ${formatCLP(rango.maximo)}.` : 'Todavía no tenemos un precio de referencia para este auto.'}</small></label>
        {juicio && <Aviso tono={SEMAFORO[juicio.estado][0]} titulo={juicio.titulo}>{juicio.texto}</Aviso>}
      </section>
      <div className="ga-areas">{v.areas.map((a) => { const [t, I, palabra] = SEMAFORO[a.estado]; return <section key={a.id} className={`vp-caja is-${t}`}><header><h3><I size={20} aria-hidden="true" /> {a.titulo}</h3><Estado tono={t}>{palabra}</Estado></header><p>{a.resumen}</p></section>; })}</div>
      <section className="vp-caja"><h3>Antes de pagar</h3><ul className="ga-puntos-texto">{antesDeComprar(ficha, pedido).map((p) => <li key={p.texto} className={`es-${p.nivel}`}>{p.texto}</li>)}</ul></section>
      <section className="vp-caja"><h3><ClipboardCheck size={20} aria-hidden="true" /> Llévate esta lista cuando vayas a verlo</h3>{revisionEnTerreno(ficha).map((g, i) => <details key={g.titulo} className="ga-mas" open={i === 0 || undefined}><summary>{g.titulo} <em>{g.items.length}</em></summary>{g.items.map((t) => <label key={t} className="ga-tarea"><input type="checkbox" /> <span>{t}</span></label>)}</details>)}</section>
      <section className="vp-caja"><h3>Para comprar seguro</h3><ol className="vp-pasos">{PASOS_COMPRA_SEGURA.map((p) => <li key={p}>{p}</li>)}</ol></section>
    </>
  );
}

/** El auto de otra persona, tal como lo dejó ver su dueño. */
export default function FichaInvitado({ ficha, onVolver }) {
  const [ver, setVer] = useState('resumen');
  const nombres = new Map(ficha.mantenciones.map((m) => [m.codigo, m.nombre]));
  const conHistorial = ficha.nivel === 'FICHA_HISTORIAL';
  return (
    <div className="ga-invitado">
      {onVolver && <button type="button" className="ga-volver" onClick={onVolver}><ArrowLeft size={18} aria-hidden="true" /> Consultar otro</button>}
      <section className="ga-portada-auto">
        <FotoAuto auto={ficha} alt={nombreVehiculo(ficha.marca, ficha.modelo, 'Auto')} cubrir={false} perezosa={false} />
        <div><Placa patente={ficha.patente} grande /><h3>{nombreVehiculo(ficha.marca, ficha.modelo, 'Auto')} {ficha.anio}</h3><p>{[ficha.version, ficha.kmActual != null && formatKm(ficha.kmActual), ficha.color].filter(Boolean).join(' · ')}</p><Estado tono="verde">{viaLabel(ficha.via)}</Estado></div>
      </section>
      <Pestanas etiqueta="Ver de este auto" activa={ver} onElegir={setVer} items={[{ id: 'resumen', texto: 'Resumen' }, { id: 'piezas', texto: 'Piezas' }, conHistorial && { id: 'historial', texto: 'Historial' }, ficha.compra && { id: 'papeles', texto: 'Papeles' }, ficha.compra && { id: 'comprar', texto: '¿Lo compro?' }]} />
      {ver === 'resumen' && <Resumen ficha={ficha} nombres={nombres} />}
      {ver === 'piezas' && <div className="ga-piezas">{ordenarPorUrgencia(ficha.mantenciones).map((m) => <FilaPieza key={m.codigo} pieza={m} />)}</div>}
      {ver === 'historial' && (ficha.registros.length ? <section className="ga-historia"><ol className="ga-una">{ficha.registros.map((r) => <Registro key={r.id} registro={r} nombres={nombres} invitado />)}</ol></section> : <Vacio titulo="Sin registros todavía">Su dueño aún no anota arreglos ni mantenciones.</Vacio>)}
      {ver === 'papeles' && <Papeles compra={ficha.compra} />}
      {ver === 'comprar' && <Comprar ficha={ficha} />}
    </div>
  );
}
