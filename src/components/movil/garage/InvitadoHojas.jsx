import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { usePartAssistant } from '../../../context/PartAssistantContext';
import { garagePath, workshopPath } from '../../../routes/paths';
import { resolveMediaUrl } from '../../../services/api';
import { faltanteLabel, formatKm, nombreVehiculo } from '../../../utils/garage/garage';
import { useInformeLegal } from '../../../hooks/useInformeLegal';
import { construirInformeHtml, deterioro, fechaCorta, recomendaciones } from '../../../utils/garage/informe';
import { esArreglo, estadoGeneral, proximaRecomendacion, repuestosUsados, talleresQueAtendieron, ultimaMantencion } from '../../../utils/garage/invitado';
import { RepuestinAvatar } from '../../assistant/AssistantBits';
import { Boton, Estado, Hoja, Ico, Txt } from '../ui';
import { Medidor as MedidorPrecio } from '../ventas/piezas';
import { Tarjeta } from './InvitadoPiezas';

const VIA = { ABIERTO: 'Garage abierto', PERMISO: 'Con permiso del dueño', QR: 'Abierto con código QR', PIN: 'Abierto con PIN', CITA: 'Por tu cita' };

/** El vehículo en una hoja: estado, datos, última y próxima mantención y lo que conviene hacer. */
export function HojaResumen({ ficha, onCerrar }) {
  const estado = estadoGeneral(ficha.saludPuntaje);
  const ultima = ultimaMantencion(ficha.mantenciones, ficha.registros);
  const proxima = proximaRecomendacion(ficha.mantenciones);
  const recs = recomendaciones(ficha.mantenciones);
  const filas = [
    ['Acceso', `${VIA[ficha.via] ?? 'Con acceso'}${ficha.nivel === 'FICHA' ? ' · solo ficha' : ''}`], ['Año', ficha.anio ?? '—'], ['Tipo', ficha.carroceria ?? '—'], ['Combustible', ficha.combustible ?? '—'],
    ['Kilometraje', ficha.kmActual != null ? formatKm(ficha.kmActual) : 'Sin dato'], ['Última mantención', ultima ? fechaCorta(ultima) : 'Sin registro'], ['Próxima recomendación', proxima ? `${proxima.nombre} · ${faltanteLabel(proxima)}` : 'Sin datos'],
    ...(ficha.nivel === 'FICHA_HISTORIAL' ? [['Arreglos registrados', ficha.registros.filter(esArreglo).length], ['Repuestos distintos usados', repuestosUsados(ficha.registros, ficha.mantenciones).length], ['Talleres que lo atendieron', talleresQueAtendieron(ficha.registros).length]] : []),
  ];
  return (
    <Hoja titulo="Resumen del vehículo" bajada={`${[ficha.marca, ficha.modelo].filter(Boolean).join(' ') || 'Vehículo'} · ${ficha.patente}`} onCerrar={onCerrar} className="ai-hoja">
      <div className="ai-hoja-estado"><Estado tono={estado.tone} icono={estado.icon}>Estado {estado.label.toLowerCase()}</Estado><Txt v="caption" c="muted">{ficha.saludPuntaje == null ? estado.detalle : `Salud ${ficha.saludPuntaje}/100 · deterioro general ${deterioro(ficha.saludPuntaje)}%`}</Txt></div>
      <dl className="ai-ficha">{filas.map(([t, v]) => <div key={t}><Txt v="caption" c="muted" as="dt">{t}</Txt><Txt v="caption" w="600" as="dd">{v}</Txt></div>)}</dl>
      <section className="ai-caja"><Txt v="strong" as="h4">Lo que conviene hacer</Txt>{recs.length ? <ul>{recs.map((r) => <li key={r.nombre}><Ico n={r.urgente ? 'alert-circle' : 'time-outline'} s={20} c={r.urgente ? 'var(--mal)' : 'var(--ojo-t)'} /><Txt v="caption">{r.nombre} · {r.detalle}</Txt></li>)}</ul> : <Txt v="caption" c="muted" as="p">Nada urgente: seguir con el plan de mantenciones habitual.</Txt>}</section>
      <Txt v="caption" c="muted" as="p" centro>Para el detalle completo, abre el informe general en PDF.</Txt>
    </Hoja>
  );
}

/** El informe en papel: existe solo mientras se imprime (el teléfono ofrece ahí «Guardar como PDF»). */
function Impreso({ html, patente, onListo }) {
  const fin = useRef(onListo);
  fin.current = onListo;
  useEffect(() => {
    const titulo = document.title;
    document.title = `Informe-${patente}`;
    document.body.classList.add('ga-imprimiendo');
    const listo = () => fin.current();
    window.addEventListener('afterprint', listo, { once: true });
    const espera = setTimeout(() => window.print(), 300);
    return () => { clearTimeout(espera); window.removeEventListener('afterprint', listo); document.body.classList.remove('ga-imprimiendo'); document.title = titulo; };
  }, [patente]);
  // El informe se arma con todo su texto escapado (`construirInformeHtml`).
  const contenido = `${html.match(/<style>[\s\S]*?<\/style>/)[0]}${html.match(/<body>([\s\S]*)<\/body>/)[1]}`;
  return createPortal(<div className="ga-impreso ai-impreso" dangerouslySetInnerHTML={{ __html: contenido }} />, document.body);
}

const HOJA = 794;
/** El informe hoja abajo, como en un lector de PDF. */
function Visor({ html, patente, onVolver, onCerrar, onDescargar }) {
  const [alto, setAlto] = useState(1123);
  const [escala, setEscala] = useState(() => Math.min(1, (window.innerWidth - 32) / HOJA));
  const caja = useRef(null);
  const volver = useRef(onVolver);
  volver.current = onVolver;
  useEffect(() => {
    caja.current?.focus();
    const medir = () => setEscala(Math.min(1, (window.innerWidth - 32) / HOJA));
    const tecla = (e) => { if (e.key === 'Escape') volver.current(); };
    window.addEventListener('resize', medir);
    document.addEventListener('keydown', tecla);
    document.body.classList.add('vp-hoja-abierta');
    return () => { window.removeEventListener('resize', medir); document.removeEventListener('keydown', tecla); document.body.classList.remove('vp-hoja-abierta'); };
  }, []);
  return createPortal(
    <div className="ap ai-visor" role="dialog" aria-modal="true" aria-label={`Informe del vehículo ${patente}`} tabIndex={-1} ref={caja}>
      <header><button type="button" onClick={onVolver} aria-label="Volver"><Ico n="arrow-back" s={24} /></button><Txt v="strong" w="700" l={1}>Informe-{patente}.pdf</Txt><button type="button" onClick={onCerrar} aria-label="Cerrar"><Ico n="close" s={24} /></button></header>
      <div className="ai-visor-hojas"><div style={{ width: HOJA * escala, height: alto * escala }}><iframe title={`Informe del vehículo ${patente}`} sandbox="allow-same-origin" srcDoc={html.replace('<body>', '<body style="margin:0;padding:34px 30px;overflow:hidden">')} style={{ width: HOJA, height: alto, transform: `scale(${escala})` }} onLoad={(e) => setAlto(Math.ceil(e.target.contentDocument?.body.scrollHeight || 1123))} /></div></div>
      <footer><Boton ancho icono="download-outline" onClick={onDescargar}>Descargar PDF</Boton></footer>
    </div>,
    document.body,
  );
}

/** El informe general en PDF: verlo antes o guardarlo. */
export function HojaInforme({ ficha, venta, pedido, sinLegal, onCerrar }) {
  const [ver, setVer] = useState(false);
  const [imprimir, setImprimir] = useState(false);
  const legal = useInformeLegal({ patente: ficha.patente, ventaId: venta?.id });
  const html = construirInformeHtml(ficha, { legal, imagen: resolveMediaUrl(ficha.imagenUrl) || null, pedido, sinLegal });
  return (
    <>
      {ver ? <Visor html={html} patente={ficha.patente} onVolver={() => setVer(false)} onCerrar={onCerrar} onDescargar={() => setImprimir(true)} /> : (
        <Hoja titulo="Informe del auto" bajada={`Estado del vehículo ${ficha.patente}, con puntaje`} onCerrar={onCerrar} className="ai-hoja">
          <Txt c="muted" as="p">Decisión de compra con el precio frente al mercado, vida útil de las piezas, documentos, historial y, al final, una colilla con qué revisar en la visita. Míralo antes o guárdalo en PDF.</Txt>
          <div className="ai-botones"><Boton tipo="borde" ancho icono="eye-outline" onClick={() => setVer(true)}>Previsualizar</Boton><Boton ancho icono="download-outline" cargando={imprimir} onClick={() => setImprimir(true)}>Descargar PDF</Boton></div>
        </Hoja>
      )}
      {imprimir && <Impreso html={html} patente={ficha.patente} onListo={() => setImprimir(false)} />}
    </>
  );
}

const RELACION = { MISMO_MODELO: ['green', 'Mismo modelo que tu auto'], MISMA_MARCA: ['blue', 'Misma marca que tu auto'], DISTINTO: ['neutral', 'Distinto a tus vehículos'], SIN_GARAGE: ['neutral', 'Aún no tienes vehículos en tu Garage'] };
const TONO_PROXIMA = { VENCIDO: 'red', TOCA: 'red', PRONTO: 'amber' };
const SISTEMA = { AL_DIA: ['checkmark-circle', 'var(--bien)', 'al día'], PRONTO: ['alert-circle', 'var(--ojo)', 'pronto le toca mantención'], POR_ATENDER: ['close-circle', 'var(--mal)', 'por atender'], SIN_DATO: ['remove-circle', 'var(--gris-luz)', 'sin registro'] };
const nota = (salud) => (salud == null ? ['neutral', 'Sin datos'] : salud >= 80 ? ['green', 'Muy bueno'] : salud >= 60 ? ['blue', 'Bueno'] : salud >= 40 ? ['amber', 'Regular'] : ['red', 'Necesita mantención']);

const Seccion = ({ icono, titulo, children }) => <section className="ai-caja"><h4><Ico n={icono} s={20} c="var(--marino)" /><Txt v="strong">{titulo}</Txt></h4>{children}</section>;
const Gris = ({ children }) => <Txt v="caption" c="muted" as="p">{children}</Txt>;
const Proxima = ({ p }) => <><Txt v="caption" w="600">{p.nombre}</Txt><Estado chico tono={TONO_PROXIMA[p.estado] || 'blue'}>{p.detalle}</Estado></>;

/** Desde un aviso: cómo está el auto y si el precio que piden está bien. */
function DelAviso({ venta: { precio, valor, mecanica, tipo } }) {
  const [tono, texto] = nota(mecanica?.salud);
  return (
    <>
      {mecanica && (
        <Tarjeta icono="m:shield-check-outline" color="#14884A" titulo="Estado general" accion={<Estado chico tono={tono} icono={tono === 'green' ? 'checkmark-circle' : undefined}>{texto}</Estado>}>
          {mecanica.sistemas?.length > 0 && <ul className="ai-sistemas">{mecanica.sistemas.map((s) => { const [icono, color, estado] = SISTEMA[s.estado] || SISTEMA.SIN_DATO; return <li key={s.clave} aria-label={`${s.nombre}: ${estado}`}><Ico n={icono} s={20} c={color} /><Txt v="label">{s.nombre}</Txt></li>; })}</ul>}
          <Gris>{mecanica.mantenciones === 1 ? '1 mantención registrada' : `${mecanica.mantenciones} mantenciones registradas`}{mecanica.verificadosTaller > 0 && `, ${mecanica.verificadosTaller} verificadas por taller`}. Según su Garage en RepuesTop.</Gris>
        </Tarjeta>
      )}
      {precio != null && <Tarjeta icono="m:scale-balance" color="#8A6112" titulo="¿Está bien el precio?" bajada="Comparado con lo que se pide por autos como este.">{valor?.sugerido ? <MedidorPrecio precio={precio} valor={valor} posicion={valor.posicion} diferencia={valor.diferenciaPct} tipo={tipo} /> : <Gris>Aún no hay un precio de referencia para este modelo.</Gris>}</Tarjeta>}
    </>
  );
}

/** Lo que Repuestín cuenta del vehículo, solo con datos de RepuesTop. No dice si comprarlo o no. */
export function HojaRepuestin({ analisis: a, venta, onCerrar }) {
  const ir = useNavigate();
  const asistente = usePartAssistant();
  const mio = a.miVehiculo;
  const [tono, relacion] = RELACION[a.relacion] ?? RELACION.DISTINTO;
  const buscar = () => { onCerrar(); asistente.open({ patente: mio.patente, marca: mio.marca ?? '', modelo: mio.modelo ?? '', anio: mio.anio ? String(mio.anio) : '', version: mio.version ?? '' }); };
  return (
    <Hoja titulo="Repuestín te orienta" bajada={<Estado chico tono={tono}>{relacion}</Estado>} icono={<RepuestinAvatar size={52} />} onCerrar={onCerrar} className="ai-hoja">
      {venta && <DelAviso venta={venta} />}
      {a.relacion === 'MISMO_MODELO' && mio && (
        <Seccion icono="m:car-wrench" titulo={`Para tu ${nombreVehiculo(mio.marca, mio.modelo, 'auto')}`}>
          {a.paraMiAuto.length ? a.paraMiAuto.map((p) => <button key={p.codigo} type="button" className="ai-proxima" onClick={() => ir(`${garagePath(mio.id, 'mantencion')}?pieza=${encodeURIComponent(p.codigo)}`)}><Proxima p={p} /><Ico n="chevron-forward" s={20} c="var(--p)" /></button>) : <Gris>Tu auto está al día: no le toca nada ahora.</Gris>}
          <Boton tipo="borde" alto="sm" ancho icono="search" onClick={buscar}>Buscar repuestos para mi auto</Boton>
        </Seccion>
      )}
      <Seccion icono="m:calendar-clock" titulo="Lo que se le viene a este auto">
        {a.proximas.length ? a.proximas.map((p) => <div key={p.codigo} className="ai-proxima"><Proxima p={p} /></div>) : <Gris>No tiene mantenciones urgentes registradas.</Gris>}
        {a.kmAnual != null && <Gris>Recorre unos {a.kmAnual.toLocaleString('es-CL')} km al año{a.uso && ` · ${a.uso}`}</Gris>}
      </Seccion>
      <Seccion icono="m:account-group-outline" titulo="Lo que reporta la comunidad">
        {a.fallasTotal === 0 ? <Gris>Aún nadie ha publicado fallas de un {a.modelo} en RepuesTop.</Gris> : <><Gris>{a.fallasTotal === 1 ? '1 falla publicada' : `${a.fallasTotal} fallas publicadas`} de este modelo · {a.fallasConDiagnostico} con diagnóstico de talleres</Gris><div className="ap-chips ai-fallas">{a.fallasPorCategoria.map((c) => <Estado key={c.clave} chico tono="amber">{c.nombre} ({c.cantidad})</Estado>)}</div></>}
      </Seccion>
      <Seccion icono="m:garage-variant" titulo="En otros garages de RepuesTop">
        {!a.cambiosFrecuentes.length && !a.talleresDelModelo.length && <Gris>{a.garagesDelModelo <= 1 ? 'Es el único de este modelo en los garages de RepuesTop por ahora.' : `Hay ${a.garagesDelModelo} de este modelo en RepuesTop: aún son pocos para mostrar datos sin revelar de quién son.`}</Gris>}
        {a.cambiosFrecuentes.length > 0 && <Gris>Lo que más se le cambia: {a.cambiosFrecuentes.map((c) => c.nombre.toLowerCase()).join(', ')}.</Gris>}
        {a.talleresDelModelo.map((t) => <button key={t.tallerId} type="button" className="ai-proxima" onClick={() => ir(workshopPath(t.tallerId))}><Ico n="m:storefront-outline" s={20} c="var(--marino)" /><Txt v="caption" w="600">{t.nombre}</Txt><Txt v="caption" c="muted">{t.trabajos === 1 ? '1 trabajo en este modelo' : `${t.trabajos} trabajos en este modelo`}</Txt></button>)}
      </Seccion>
      <Seccion icono="m:lightbulb-on-outline" titulo="Consejos de Repuestín"><ul>{a.consejos.map((c) => <li key={c}><Ico n="checkmark-circle" s={20} c="var(--p)" /><Txt v="caption">{c}</Txt></li>)}</ul></Seccion>
      <Txt v="caption" c="muted" as="p" centro>Repuestín usa solo datos de RepuesTop. No es una tasación ni te dice si comprar o no un auto.</Txt>
    </Hoja>
  );
}
