import React, { lazy, Suspense, useMemo, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, CheckCircle2, ClipboardCheck, ExternalLink, Eye, FileDown, Gauge, HelpCircle, KeyRound, LayoutDashboard, ListChecks, Scale, ScanSearch, ShieldAlert, TriangleAlert, Users } from 'lucide-react';
import { useAnchoMinimo } from '../../hooks/useAnchoMinimo';
import { useInformeLegal } from '../../hooks/useInformeLegal';
import { obtenerAnalisisGarage } from '../../services/garageApi';
import { formatCLP } from '../../utils/garage/base';
import { antesDeComprar, conLegalPagado, indicadoresMecanica, juzgarPrecio, leerMonto, PASOS_COMPRA_SEGURA, puntajeRepuestop, rangoDePrecio, revisionEnTerreno, veredicto, vistaAntecedente } from '../../utils/garage/compra';
import { hayDeclaracion } from '../../utils/garage/declaracion';
import { AUTO_SEGURO_URL, PUNTOS } from '../../utils/garage/documentacion';
import { cuandoLabel, fechaLarga } from '../../utils/garage/fechas';
import { formatKm, nombreVehiculo, ordenarPorUrgencia, viaLabel } from '../../utils/garage/garage';
import { estadoGeneral } from '../../utils/garage/invitado';
import { colorPorVida, piezaDe, zonasDelVehiculo } from '../../utils/garage/piezas';
import { Anillo, Aviso, Cargando, CifraViva, Estado, Vacio, VistaPerfil } from '../vista';
import AccesoInforme from '../informes/AccesoInforme';
import LegalPagado from '../informes/LegalPagado';
import { conPuntos, Pestanas, Placa, plural } from './comun';
import { LoDeclarado } from './Declaracion';
import FotoAuto from './FotoAuto';
import Kilometraje from './Kilometraje';
import { Registro } from './Historial';
import { ICONO_PUNTO } from './iconos';
import { FilaPieza, PanelPieza } from './Pieza';

const Auto3D = lazy(() => import('./Auto3D'));
const InformePdf = lazy(() => import('./InformePdf'));

const SEMAFORO = { bien: ['verde', CheckCircle2, 'Bien'], ojo: ['ambar', TriangleAlert, 'Ojo'], riesgo: ['rojo', ShieldAlert, 'Cuidado'], sinInfo: ['gris', HelpCircle, 'Sin información'] };
const ANTECEDENTES = ['MULTAS_TAG', 'MULTAS_TRANSITO', 'MULTAS_IMPAGAS', 'ENCARGO_ROBO', 'RECALL'];

function Resumen({ ficha, nombres, sinLegal }) {
  const analisis = useQuery({ queryKey: ['garage', 'analisis', ficha.patente], queryFn: () => obtenerAnalisisGarage(ficha.patente), staleTime: 10 * 60_000, retry: false });
  const a = analisis.data;
  const declaracion = ficha.compra?.declaracion;
  return (
    <>
      <dl className="ga-indicadores">{indicadoresMecanica(ficha, undefined, sinLegal).map((i) => <div key={i.id} className={`is-${SEMAFORO[i.estado][0]}`}><dt>{i.rotulo}</dt><dd>{i.valor}</dd></div>)}</dl>
      {analisis.isPending ? <Cargando filas={1} texto="Repuestín está revisando este modelo" /> : a?.consejos?.length > 0 && (
        <section className="vp-caja"><h3>Lo que Repuestín sabe de los {a.modelo}</h3><ul className="ga-puntos-texto">{a.consejos.map((c) => <li key={c}>{c}</li>)}</ul>
          {a.fallasPorCategoria.length > 0 && <div className="vp-etiquetas">{a.fallasPorCategoria.slice(0, 5).map((f) => <span key={f.clave}>{f.nombre}: {plural(f.cantidad, 'falla', 'fallas')}</span>)}</div>}</section>
      )}
      {hayDeclaracion(declaracion) && <section className="vp-caja"><h3>Lo que cuenta su dueño</h3><LoDeclarado declaracion={declaracion} /></section>}
      {ficha.compra && <Kilometraje ficha={ficha} />}
      {ficha.registros.length > 0 && <section className="vp-caja"><h3>Lo último que se le hizo</h3><ol className="ga-una">{ficha.registros.slice(0, 2).map((r) => <Registro key={r.id} registro={r} nombres={nombres} invitado />)}</ol></section>}
    </>
  );
}

function Papeles({ compra, sinLegal }) {
  return (
    <div className="ga-puntos">
      {compra.documentos.map((d) => { const Icono = ICONO_PUNTO[d.tipo]; const tono = { AL_DIA: 'verde', PRONTO: 'ambar', VENCIDO: 'rojo', SIN_DATO: 'gris' }[d.estado]; return <div key={d.tipo} className={`ga-punto is-${tono}`}><i><Icono size={22} aria-hidden="true" /></i><span><strong>{d.nombre}</strong><b>{d.vence ? cuandoLabel(d.dias) : 'Sin fecha'}</b>{d.vence && <small>{fechaLarga(d.vence)}{d.estimado ? ' (calculada)' : ''}</small>}</span></div>; })}
      {!sinLegal && ANTECEDENTES.map((t) => { const v = vistaAntecedente(compra.antecedentes?.find((x) => x.tipo === t), t); const Icono = ICONO_PUNTO[t]; return <div key={t} className={`ga-punto is-${v ? SEMAFORO[v.estado][0] : 'gris'}`}><i><Icono size={22} aria-hidden="true" /></i><span><strong>{PUNTOS[t].corto}</strong><b>{v?.etiqueta || 'Sin consultar'}</b>{v?.texto && <small>{v.texto}</small>}</span></div>; })}
    </div>
  );
}

const Referencia = ({ titulo, valor, children }) => <li><span><strong>{titulo}</strong><small>{children}</small></span><Estado tono={valor ? 'verde' : 'gris'}>{valor ? formatCLP(valor) : 'Sin dato'}</Estado></li>;

/** Lo que vale el auto además del precio de mercado: retoma, tasación fiscal y autos parecidos de la comunidad (como en el celular). */
function OtrasReferencias({ ficha }) {
  const { tasacion, comparables } = ficha.compra ?? {};
  const modelo = [ficha.marca, ficha.modelo, ficha.carroceria].filter(Boolean).join(' ');
  const hayParecidos = comparables?.cantidad > 0 && comparables.promedio;
  return (
    <div className="ga-dos">
      <section className="vp-caja">
        <h3><Scale size={20} aria-hidden="true" /> Otras referencias de valor</h3>
        <ul className="ga-referencias">
          <Referencia titulo="En automotora" valor={tasacion?.precioAutomotora}>Lo que pagarían por tomarlo en parte de pago (retoma). Suele ser menos que entre particulares.</Referencia>
          <Referencia titulo="Tasación fiscal" valor={tasacion?.tasacionFiscal}>{tasacion?.anioFiscal ? `SII, año ${tasacion.anioFiscal}. ` : 'SII. '}Es la base del permiso de circulación y del impuesto a la transferencia (1,5%). No es el precio de venta.</Referencia>
        </ul>
      </section>
      <section className="vp-caja">
        <h3><Users size={20} aria-hidden="true" /> Parecidos en la comunidad</h3>
        <p className="ga-apoyo">{hayParecidos ? `${comparables.cantidad} ${comparables.cantidad === 1 ? 'auto parecido' : 'autos parecidos'}${modelo ? ` (${modelo})` : ''} que otros tienen en su Garage, con su precio de mercado.` : 'Aún no hay autos parecidos con precio en la comunidad.'}</p>
        {hayParecidos && <dl className="ga-cifras">{[['Más barato', comparables.minimo], ['Promedio', comparables.promedio], ['Más caro', comparables.maximo]].map(([t, v]) => <div key={t}><dt>{t}</dt><dd>{formatCLP(v ?? comparables.promedio)}</dd></div>)}</dl>}
      </section>
    </div>
  );
}

function Comprar({ ficha, sinLegal, pide, setPide }) {
  const pedido = leerMonto(pide);
  const v = veredicto(ficha, pedido, sinLegal);
  const puntaje = puntajeRepuestop(ficha, pedido, sinLegal);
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
      <OtrasReferencias ficha={ficha} />
      <div className="ga-areas">{v.areas.map((a) => { const [t, I, palabra] = SEMAFORO[a.estado]; return <section key={a.id} className={`vp-caja is-${t}`}><header><h3><I size={20} aria-hidden="true" /> {a.titulo}</h3><Estado tono={t}>{palabra}</Estado></header><p>{a.resumen}</p></section>; })}</div>
      <section className="vp-caja"><h3>Antes de pagar</h3><ul className="ga-puntos-texto">{antesDeComprar(ficha, pedido).map((p) => <li key={p.texto} className={`es-${p.nivel}`}>{p.texto}</li>)}</ul></section>
      <section className="vp-caja"><h3><ClipboardCheck size={20} aria-hidden="true" /> Llévate esta lista cuando vayas a verlo</h3>{revisionEnTerreno(ficha).map((g, i) => <details key={g.titulo} className="ga-mas" open={i === 0 || undefined}><summary>{g.titulo} <em>{g.items.length}</em></summary>{g.items.map((t) => <label key={t} className="ga-tarea"><input type="checkbox" /> <span>{t}</span></label>)}</details>)}</section>
      <section className="vp-caja"><h3>Para comprar seguro</h3><ol className="vp-pasos">{PASOS_COMPRA_SEGURA.map((p) => <li key={p}>{p}</li>)}</ol></section>
    </>
  );
}

/** El auto en 3D con sus piezas, igual que lo ve su dueño pero sin nada que anotar. */
function Inspeccion({ ficha, parametros, elegir }) {
  const { mantenciones, registros } = ficha;
  const zonas = useMemo(() => zonasDelVehiculo(mantenciones), [mantenciones]);
  const pieza = mantenciones.find((m) => m.codigo === parametros.get('pieza')) || null;
  const zona = zonas.find((z) => z.zona.id === (pieza ? piezaDe(pieza.codigo).zona : parametros.get('zona'))) || null;
  const actual = pieza || zona?.principal || null;
  return (
    <div className="ga-inspeccion">
      <div className="ga-inspeccion-auto"><Suspense fallback={<div className="ga-3d" />}><Auto3D auto={ficha} zonas={zonas} zona={zona?.zona.id} onZona={(z) => elegir({ zona: z })} /></Suspense></div>
      <div className="ga-inspeccion-lado">
        {zona?.mantenciones.length > 1 && <div className="ga-zona-piezas"><h3>{zona.zona.nombre}</h3>{zona.mantenciones.map((m) => <FilaPieza key={m.codigo} pieza={m} elegida={actual?.codigo === m.codigo} onElegir={() => elegir({ pieza: m.codigo })} />)}</div>}
        {actual ? <PanelPieza key={actual.codigo} pieza={actual} registros={registros} permisos={{}} soloVer />
          : <div className="ga-zona-piezas"><h3>Elige una zona del auto</h3>{zonas.map((z) => z.principal && <FilaPieza key={z.zona.id} pieza={z.principal} onElegir={() => elegir({ zona: z.zona.id })} />)}</div>}
      </div>
    </div>
  );
}

const funcionesDe = (ficha, sinLegal) => [
  { id: 'resumen', grupo: 'Conócelo', texto: 'Resumen', icono: LayoutDashboard },
  { id: 'piezas', grupo: 'Conócelo', texto: 'Piezas y mantenciones', icono: ListChecks, bajada: 'Cuánta vida le queda a cada pieza, de lo más urgente a lo que está bien.', consejo: 'Las rojas son las que tendrás que cambiar primero. Súmalas al precio antes de decidir.' },
  { id: 'inspeccion', grupo: 'Conócelo', texto: 'Inspeccionar en 3D', corto: 'Verlo en 3D', imagen: 'inspeccion', detalle: 'Gíralo y mira cada pieza', bajada: 'Gíralo y toca una zona para ver cómo está.', consejo: 'Gíralo con el mouse o el dedo. Toca una zona y te explico cómo está esa pieza.' },
  ficha.nivel === 'FICHA_HISTORIAL' && { id: 'historial', grupo: 'Conócelo', texto: 'Historial', imagen: 'historial', detalle: 'Arreglos y mantenciones', bajada: 'Todo lo que se le ha hecho, del más nuevo al más antiguo.', consejo: 'Los trabajos con sello los registró el propio taller. Los demás los anotó su dueño.' },
  ficha.compra && { id: 'papeles', grupo: 'Antes de comprar', texto: 'Papeles', imagen: 'documentos', detalle: sinLegal ? 'Revisión, permiso y SOAP' : 'Vencimientos, multas y más', bajada: 'Qué está al día y qué vence pronto.', consejo: 'Pide ver los originales y compáralos con esto antes de firmar.' },
  ficha.compra && { id: 'comprar', grupo: 'Antes de comprar', texto: '¿Lo compro?', icono: Scale, detalle: 'Repuestín te ayuda a decidir', bajada: 'Escribe cuánto te piden y te digo en qué fijarte.', consejo: 'Anota el precio que te piden y lo comparamos con autos parecidos.' },
].filter(Boolean);

/**
 * El Garage de un auto ajeno: lo mismo que ve su dueño, pero de visita. Se mira todo y no se cambia nada.
 * `volver` es { texto, alTocar }; `informe`, si lo vende una automotora; `sinLegal`, si se llegó desde un aviso de venta.
 */
export default function FichaInvitado({ ficha: original, volver, informe = false, sinLegal: deAviso = false, children }) {
  // Quien ya pagó su informe ve el Garage con esos datos legales: el veredicto nunca contradice lo que el informe encontró.
  const pagado = useInformeLegal({ patente: original.patente, ventaId: original.ventaId });
  const ficha = useMemo(() => (pagado ? conLegalPagado(original, pagado.filas) : original), [original, pagado]);
  const sinLegal = deAviso && !pagado;
  const [parametros, setParametros] = useSearchParams();
  const { state } = useLocation();
  const [informePdf, setInformePdf] = useState(false);
  // Lo que piden por el auto: se anota en «¿Lo compro?» y entra al informe.
  const [pide, setPide] = useState('');
  const escritorio = useAnchoMinimo(1100);
  const nombres = useMemo(() => new Map(ficha.mantenciones.map((m) => [m.codigo, m.nombre])), [ficha.mantenciones]);
  const nombre = [nombreVehiculo(ficha.marca, ficha.modelo, 'Auto'), ficha.anio].filter(Boolean).join(' ');
  const funciones = funcionesDe(ficha, sinLegal);
  const actual = funciones.find((f) => f.id === parametros.get('ver')) || funciones[0];
  const general = estadoGeneral(ficha.saludPuntaje);
  const zonas = useMemo(() => zonasDelVehiculo(ficha.mantenciones), [ficha.mantenciones]);
  const ir = (cambio) => setParametros((p) => { ['ver', 'zona', 'pieza'].forEach((k) => p.delete(k)); Object.entries(cambio).forEach(([k, v]) => p.set(k, v)); return p; }, { replace: true, preventScrollReset: true, state });
  const abrir = (id, extra) => { ir({ ...(id !== 'resumen' && { ver: id }), ...extra }); window.scrollTo({ top: 0 }); };
  const enResumen = actual.id === 'resumen';
  const urgentes = ordenarPorUrgencia(ficha.mantenciones).slice(0, 6);
  const grupos = [...new Set(funciones.map((f) => f.grupo))];
  const atras = volver && <button type="button" onClick={volver.alTocar}><ArrowLeft size={18} aria-hidden="true" /> {volver.texto}</button>;

  return (
    <div className="ga-marco es-visita">
      <aside className="ga-panel-auto" aria-label="Qué mirar de este auto">
        {volver && <button type="button" className="ga-panel-volver" onClick={volver.alTocar}><ArrowLeft size={17} aria-hidden="true" /> {volver.texto}</button>}
        <button type="button" className="ga-panel-foto" onClick={() => abrir('resumen')} aria-label={`Resumen de ${nombre}`}><FotoAuto auto={ficha} alt="" perezosa={false} /></button>
        <div className="ga-panel-datos"><span><strong>{nombre}</strong><small>{ficha.kmActual != null && formatKm(ficha.kmActual)}</small></span><Anillo valor={ficha.saludPuntaje} color={colorPorVida(ficha.saludPuntaje)} tamano={62} etiqueta={ficha.saludPuntaje == null ? 'Salud: falta información' : `Salud ${ficha.saludPuntaje} de 100`} /></div>
        <nav aria-label="Qué mirar de este auto">{grupos.map((g) => (
          <React.Fragment key={g}><h2>{g}</h2><ul>{funciones.filter((f) => f.grupo === g).map((f) => <li key={f.id}><button type="button" aria-current={f.id === actual.id ? 'page' : undefined} onClick={() => abrir(f.id)}>{f.imagen ? <img src={`/garage/funciones/${f.imagen}.png`} alt="" /> : <f.icono size={21} aria-hidden="true" />}<span>{f.texto}</span></button></li>)}</ul></React.Fragment>
        ))}</nav>
      </aside>

      <div className="ga-marco-vista">
        <VistaPerfil vista="garage_visita" perfil="buyer" icono={actual.icono || ScanSearch} className="ga"
          titulo={enResumen ? nombre : actual.texto} bajada={enResumen ? (informe ? 'Informe completo: su estado, su historia y lo que conviene revisar.' : 'Estás visitando su Garage. Puedes mirar todo lo que su dueño comparte.') : actual.bajada}
          consejo={enResumen ? { texto: ficha.compra ? '¿Lo vas a comprar? Mira sus piezas y después entra en «¿Lo compro?»: te digo en qué fijarte antes de pagar.' : 'Revisa sus piezas y lo que se le ha hecho. Yo te explico lo que no conozcas.', boton: ficha.compra ? '¿Lo compro?' : 'Verlo en 3D', alTocar: () => abrir(ficha.compra ? 'comprar' : 'inspeccion') } : { texto: actual.consejo }}
          accion={<button type="button" className="vp-boton is-suave" onClick={() => setInformePdf(true)}><FileDown size={18} aria-hidden="true" /> Informe en PDF</button>}>
          <div className="ga-visita-barra">{atras}<span><Eye size={18} aria-hidden="true" /> {informe ? 'Informe de la automotora' : 'Estás de visita'}: solo puedes mirar</span></div>
          {!escritorio && <Pestanas etiqueta="Ver de este auto" activa={actual.id} onElegir={(id) => ir(id === 'resumen' ? {} : { ver: id })} items={funciones.map((f) => ({ id: f.id, texto: f.corto || f.texto }))} />}

          {enResumen && (
            <>
              <section className="ga-ficha">
                {escritorio ? <Suspense fallback={<div className="ga-3d" />}><Auto3D auto={ficha} zonas={zonas} onZona={(zona) => abrir('inspeccion', { zona })} /></Suspense>
                  : <button type="button" className="ga-ficha-foto" onClick={() => abrir('inspeccion')} aria-label="Verlo en 3D"><FotoAuto auto={ficha} alt="" perezosa={false} /><span><ScanSearch size={17} aria-hidden="true" /> Verlo en 3D</span></button>}
                <div className="ga-ficha-datos">
                  <header><Placa patente={ficha.patente} grande /><Estado tono="verde" icono={KeyRound}>{viaLabel(ficha.via)}</Estado></header>
                  <h3>{nombre}</h3>
                  <p>{[ficha.version, ficha.combustible, ficha.color].filter(Boolean).join(' · ')}</p>
                  <div className="ga-tablero">
                    <div><Anillo valor={ficha.saludPuntaje} color={colorPorVida(ficha.saludPuntaje)} tamano={92} etiqueta={`Salud: ${general.label}`} /><span><small>Salud</small><strong>{general.label}</strong></span></div>
                    <div><Gauge size={28} aria-hidden="true" /><span><small>Kilometraje</small><strong>{ficha.kmActual == null ? 'Sin dato' : <><CifraViva valor={Math.round(ficha.kmActual)} /> km</>}</strong></span></div>
                  </div>
                </div>
              </section>
              {children}
              <section className="ga-grupo ga-accesos"><h3>Qué quieres mirar</h3><div className="ga-funciones">{funciones.filter((f) => f.detalle).map((f) => <button key={f.id} type="button" onClick={() => abrir(f.id)}>{f.imagen ? <img src={`/garage/funciones/${f.imagen}.png`} alt="" loading="lazy" /> : <f.icono size={30} aria-hidden="true" />}<strong>{f.texto}</strong><span>{f.detalle}</span></button>)}</div></section>
              <Resumen ficha={ficha} nombres={nombres} sinLegal={sinLegal} />
              {urgentes.length > 0 && <section className="ga-grupo"><header><h3>Cómo van sus piezas</h3><button type="button" className="vp-enlace" onClick={() => abrir('piezas')}>Ver todas <ArrowRight size={17} aria-hidden="true" /></button></header><div className="ga-piezas es-corta">{urgentes.map((m) => <FilaPieza key={m.codigo} pieza={m} onElegir={() => abrir('inspeccion', { pieza: m.codigo })} />)}</div></section>}
            </>
          )}
          {actual.id === 'piezas' && (ficha.mantenciones.length ? <div className="ga-piezas">{ordenarPorUrgencia(ficha.mantenciones).map((m) => <FilaPieza key={m.codigo} pieza={m} onElegir={() => abrir('inspeccion', { pieza: m.codigo })} />)}</div> : <Vacio titulo="Sin piezas registradas">Su dueño aún no las anota.</Vacio>)}
          {actual.id === 'inspeccion' && <Inspeccion ficha={ficha} parametros={parametros} elegir={(cambio) => ir({ ver: 'inspeccion', ...cambio })} />}
          {actual.id === 'historial' && (ficha.registros.length ? <section className="ga-historia"><ol className="ga-una">{ficha.registros.map((r) => <Registro key={r.id} registro={r} nombres={nombres} invitado />)}</ol></section> : <Vacio titulo="Sin registros todavía">Su dueño aún no anota arreglos ni mantenciones.</Vacio>)}
          {actual.id === 'papeles' && (
            <>
              {pagado ? <LegalPagado informe={pagado} /> : <><AccesoInforme auto={{ patente: ficha.patente }} /><Papeles compra={ficha.compra} sinLegal={sinLegal} /></>}
              <section className="vp-caja">
                <h3>¿Tiene encargo por robo?</h3>
                <p className="ga-apoyo">Revísalo en el sitio oficial con la patente {ficha.patente}.</p>
                <a className="vp-boton is-suave" href={AUTO_SEGURO_URL} target="_blank" rel="noopener noreferrer"><ExternalLink size={18} aria-hidden="true" /> Ir a Auto Seguro</a>
              </section>
            </>
          )}
          {actual.id === 'comprar' && <Comprar ficha={ficha} sinLegal={sinLegal} pide={pide} setPide={setPide} />}
        </VistaPerfil>
      </div>
      {informePdf && <Suspense fallback={null}><InformePdf ficha={ficha} pedido={leerMonto(pide)} sinLegal={sinLegal} onCerrar={() => setInformePdf(false)} /></Suspense>}
    </div>
  );
}
