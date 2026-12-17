import React from 'react';
import { antesDeComprar, indicadoresResumen, KM_ANUAL_REFERENCIA, kmPorAnio, puntajeRepuestop, veredicto } from '../../../utils/garage/compra';
import { fechaCorta } from '../../../utils/garage/documentacion';
import { formatKm } from '../../../utils/garage/garage';
import { informesDeTaller, ultimaMantencion } from '../../../utils/garage/invitado';
import { Ico, Txt } from '../ui';
import { ICONO_ESTADO, Medidor, Pista, Tarjeta } from './InvitadoPiezas';

const AREA = { mecanica: 'm:tools', legal: 'm:file-certificate-outline', valor: 'm:tag-outline' };
const ETIQUETA_AREA = { riesgo: 'Con riesgos', ojo: 'Por revisar', bien: 'En orden', sinInfo: 'Sin datos' };
const SENAL = { documentos: 'm:check-decagram', mantenciones: 'm:tools', fallas: 'm:alert', precio: 'm:database' };
const iconoSenal = ({ id, estado }) => (id === 'documentos' && estado !== 'bien' ? 'm:file-alert-outline' : id === 'fallas' && estado === 'bien' ? 'm:check-circle-outline' : SENAL[id]);

/** La imagen pone el fondo y el título; encima, en los mismos lugares que el dibujo, los datos de este vehículo. */
function Banner({ puntaje, titulo, senales, onIr }) {
  const estado = puntaje?.estado ?? 'sinInfo';
  return (
    <div className="ai-resumen">
      <div className="ai-banner">
        <img src="/garage/resumen-vehiculo-banner.webp" width="1290" height="600" alt="Resumen del vehículo. Panorama general y estado actual del vehículo para una mejor decisión de compra" />
        <div className="ai-disco">
          <Medidor puntaje={puntaje}><span><Ico n="m:car-side" /><b>{puntaje?.valor ?? '–'}<small>/100</small></b></span></Medidor>
          <Pista titulo="Puntaje RepuesTop" s={16} c="#fff" parrafos={['Es el promedio de tres áreas: la mecánica (la salud de sus piezas registradas), lo legal (documentos, multas y encargo por robo) y el valor (cuánto te piden frente al mercado).', 'Un área sin información no entra en la cuenta: no la suponemos. 75 o más es Bueno, de 50 a 74 Regular y bajo 50 pide atención.', 'Es una orientación: antes de pagar, haz siempre una inspección precompra.']} />
        </div>
        <span className={`ai-nota ai-${estado}`}><Ico n={ICONO_ESTADO[estado]} />{puntaje ? puntaje.etiqueta : 'Sin datos'}</span>
        <div className="ai-senales">{senales.map((s) => <button key={s.id} type="button" className={`ai-${s.estado}`} onClick={() => onIr(s.ir)}><i><Ico n={iconoSenal(s)} /></i><span>{s.texto}</span></button>)}</div>
      </div>
      <p className="ai-veredicto"><Ico n="sparkles" s={16} c="var(--p)" /><Txt v="strong">{titulo}</Txt></p>
    </div>
  );
}

/** Puntaje y señales, una tarjeta por área, lo clave, lo que conviene revisar antes de comprar y el informe completo. */
export default function InvitadoResumen({ ficha, pedido, sinLegal, onIr, onInforme }) {
  const v = veredicto(ficha, pedido, sinLegal);
  const anual = kmPorAnio(ficha);
  const ultima = ultimaMantencion(ficha.mantenciones, ficha.registros);
  const datos = [
    ['m:calendar-month-outline', 'Año', ficha.anio ?? 'Sin dato'],
    ['m:speedometer', 'Kilometraje', ficha.kmActual != null ? formatKm(ficha.kmActual) : 'Sin dato'],
    ['m:map-marker-distance', 'Km por año', anual != null ? formatKm(anual) : 'Sin dato', anual > KM_ANUAL_REFERENCIA * 1.4],
    ['m:heart-pulse', 'Salud', ficha.saludPuntaje != null ? `${ficha.saludPuntaje}/100` : 'Sin dato'],
    ['m:tools', 'Trabajos de taller', informesDeTaller(ficha.registros).length],
    ['m:calendar-check-outline', 'Última mantención', ultima ? fechaCorta(ultima) : 'Sin registro'],
  ];
  return (
    <>
      <Banner puntaje={puntajeRepuestop(ficha, pedido, sinLegal)} titulo={v.titulo} senales={indicadoresResumen(ficha, pedido, sinLegal)} onIr={onIr} />
      <div className="ai-areas">{v.areas.map((a) => (
        <button key={a.id} type="button" className={`ai-area ai-${a.estado}`} onClick={() => onIr(a.id)} aria-label={`${a.titulo}: ${ETIQUETA_AREA[a.estado]}. ${a.resumen}. Ver detalle`}>
          <span><Ico n={AREA[a.id]} s={20} /><Txt v="caption" w="800" l={1}>{a.titulo}</Txt></span>
          <Txt v="overline" w="700" className="ai-area-estado">{ETIQUETA_AREA[a.estado]}</Txt>
          <span className="ai-area-datos">{a.corto.split('\n').map((linea) => <Txt key={linea} v="label">{linea}</Txt>)}</span>
          <Txt v="label" w="700" className="ai-area-ver">Ver <Ico n="chevron-forward" s={16} /></Txt>
        </button>
      ))}</div>
      <section className="ai-tarjeta">
        <header className="ai-cabeza"><Ico n="m:car-hatchback" s={24} c="var(--p)" /><div><Txt v="h3" as="h2">Lo clave del vehículo</Txt></div><span className="ai-rayas" aria-hidden="true"><i /><i /><i /></span></header>
        <dl className="ai-datos">{datos.map(([icono, nombre, valor, alto]) => <div key={nombre}><dt><Ico n={icono} s={20} c={alto ? 'var(--ojo)' : 'var(--p)'} /><Txt v="label" c="muted">{nombre}</Txt></dt><Txt v="strong" w="800" as="dd" l={1}>{valor}</Txt></div>)}</dl>
      </section>
      <Tarjeta icono="m:clipboard-check-outline" titulo="Antes de comprar, revisa" ayuda={['La lista sale de los datos del vehículo: primero lo que puede costarte plata, después lo que conviene preguntar y al final lo que siempre recomendamos hacer.']}>
        <ul className="ai-pendientes">{antesDeComprar(ficha, pedido).map((p) => <li key={p.texto}><Ico n={p.nivel === 'riesgo' ? 'close-circle' : p.nivel === 'ojo' ? 'alert-circle' : 'information-circle'} s={20} c={p.nivel === 'riesgo' ? 'var(--mal)' : p.nivel === 'ojo' ? 'var(--ojo)' : 'var(--p)'} /><Txt v="caption">{p.texto}</Txt></li>)}</ul>
      </Tarjeta>
      <button type="button" className="ai-informe" onClick={onInforme} aria-label="Ver informe completo del vehículo: mecánica, historial, mantenciones y valoración de mercado"><img src="/garage/informe-completo-banner.webp" width="1290" height="600" alt="" loading="lazy" /></button>
    </>
  );
}
