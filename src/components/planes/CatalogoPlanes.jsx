import React, { useId, useState } from 'react';
import { ArrowRight, BarChart3, Check, ChevronDown, Clock3, Crown, Layers, Minus, Rocket } from 'lucide-react';
import { usePlanesPublicos } from '../../hooks/usePlanesPublicos';
import { montoCLP } from '../../utils/activacionTienda';
import { detalleFila, estadoPunto, planConveniente, planesAlDia, puntosDe } from '../../utils/planesPerfil';
import { PERMISO_COMISION, PERMISO_REPUESTOS } from '../../utils/planesTienda';
import { RepuestinAvatar } from '../assistant/AssistantBits';
import ComisionGrande from './ComisionGrande';
import { BotonExplicar, useExplicacionPlan } from './PlanExplicado';
import RepuestinDice from './RepuestinDice';
import '../../styles/planes.css';

const ICONOS = { BASICO: Layers, MEDIO: BarChart3, AVANZADO: Crown, SUPER: Rocket };
const tipoDe = (codigo) => codigo.split('_').pop();
const numero = (n) => n.toLocaleString('es-CL');

function Marca({ estado }) {
  return estado ? <em className={`pl-marca is-${estado}`}>Pronto</em> : null;
}

/** La barra de «¿cuántos tienes?»: mueve la cantidad y Repuestín dice qué plan sale más barato. */
function Calcular({ perfil, cantidad, paso, conveniente, onPaso, children }) {
  const { medida } = perfil;
  const id = useId();
  const { plan, total, adicional } = conveniente;
  const cuanto = `${numero(cantidad)} ${cantidad === 1 ? medida.uno : medida.varios}`;
  const texto = `Para ${cuanto} te conviene el ${plan.nombre}: ${total ? `${montoCLP(total)} al mes` : 'no pagas nada'}${adicional ? `, con ${montoCLP(adicional)} de espacio adicional` : ''}${plan.comision ? ` y ${numero(plan.comision)} % + IVA por venta` : ''}.`;
  return (
    <div className={`pl-asesor ${children ? 'con-cupon' : ''}`}>
      <RepuestinDice texto={texto} size={116} anuncia>
        <div className="pl-medidor">
          <label htmlFor={id}><span>{medida.pregunta}</span><strong>{cuanto}</strong></label>
          <input id={id} type="range" min={0} max={medida.pasos.length - 1} step={1} value={paso} aria-valuetext={cuanto}
            style={{ '--avance': `${(paso / (medida.pasos.length - 1)) * 100}%` }} onChange={(e) => onPaso(Number(e.target.value))} />
        </div>
      </RepuestinDice>
      {children}
    </div>
  );
}

function Precio({ plan, servidor, lanzamiento, anual }) {
  if (!plan.precio) return <div className="pl-precio"><strong>$0</strong><span>{'comision' in plan ? 'sin mensualidad' : 'siempre gratis'}</span></div>;
  if (anual && plan.anual) return <div className="pl-precio"><strong>{montoCLP(plan.anual)}</strong><span>al año, IVA incluido</span><b>12 meses por el precio de 11</b></div>;
  if (lanzamiento?.descuento) {
    return (
      <div className="pl-precio">
        <strong>{montoCLP(plan.precio - lanzamiento.descuento)}</strong>
        <span>al mes los primeros {lanzamiento.meses} meses, IVA incluido</span>
        <b>Desde el mes {lanzamiento.meses + 1}: {montoCLP(plan.precio)} al mes</b>
      </div>
    );
  }
  // Un mes gratis que el servidor todavía rebaja solo en parte no se promete como vigente.
  const falta = lanzamiento?.gratis && ('comision' in plan ? lanzamiento.pronto : !(Number(servidor?.lanzamiento?.monto) >= plan.precio));
  return <div className="pl-precio"><strong>{montoCLP(plan.precio)}</strong><span>al mes, IVA incluido</span>{lanzamiento && <b>{lanzamiento.titulo}{lanzamiento.gratis ? '' : ` ${lanzamiento.texto}`} <Marca estado={falta && !plan.pronto && 'pronto'} /></b>}</div>;
}

function Tarjeta({ perfil, plan, i, servidor, conveniente, actual, anual, lanzamiento, accion }) {
  const Icono = ICONOS[tipoDe(plan.codigo)] || Layers;
  const { medida } = perfil;
  const puntos = puntosDe(perfil, i);
  const { explicar, boton, ventana } = useExplicacionPlan({ perfil, indice: i, accion });
  const tocable = (clave) => (explicar(clave) ? 'pe-toca' : '');
  return (
    <article className={`pl-plan is-${tipoDe(plan.codigo).toLowerCase()} ${conveniente ? 'is-destacada' : ''}`} style={{ '--i': i }}>
      {conveniente && <p className="pl-cinta"><RepuestinAvatar size={66} /><span>El que te conviene</span></p>}
      <header>
        <i><Icono size={26} aria-hidden="true" /></i>
        <div><h3>{plan.nombre}</h3><small>{plan.lema}</small></div>
        {actual ? <em>Tu plan</em> : plan.recomendado && !conveniente && <em>Recomendado</em>}
      </header>
      <Precio plan={plan} servidor={servidor} lanzamiento={lanzamiento} anual={anual} />
      {plan.comision != null && <div className={tocable(PERMISO_COMISION)}><ComisionGrande porcentaje={plan.comision} /><BotonExplicar nombre="la comisión por venta" alTocar={explicar(PERMISO_COMISION)} /></div>}
      <p className={`pl-tope ${tocable(PERMISO_REPUESTOS)}`}><b>{plan.tope == null ? 'Sin límite' : numero(plan.tope)}</b><span>{plan.tope == null ? `de ${medida.varios}` : plan.tope === 1 ? medida.uno : medida.varios} {medida.detalle}</span>{medida.pronto && <Marca estado="pronto" />}<BotonExplicar nombre="cuántos repuestos publicas" alTocar={explicar(PERMISO_REPUESTOS)} /></p>
      {boton}
      <ul className="pl-puntos">
        {puntos.map(({ fila: f, valor }) => <li key={f.permiso ?? f.nombre} className={tocable(f.permiso)}><Check size={17} strokeWidth={3} aria-hidden="true" /><span><b>{f.en(valor)}.</b> <Marca estado={!plan.pronto && estadoPunto(f, valor, servidor, i)} /> {detalleFila(f, valor)}</span><BotonExplicar nombre={f.en(valor)} alTocar={explicar(f.permiso)} /></li>)}
        {perfil.soloCambios && i > 0 && <li><Check size={17} strokeWidth={3} aria-hidden="true" /><span><b>También incluye todo lo del plan {perfil.planes[i - 1].nombre}.</b></span></li>}
      </ul>
      {accion !== false && <button type="button" className="pl-boton" disabled={!accion} onClick={accion?.alTocar}>{accion ? <>{accion.texto} <ArrowRight size={18} aria-hidden="true" /></> : <><Clock3 size={18} aria-hidden="true" /> Disponible pronto</>}</button>}
      {ventana}
    </article>
  );
}

function Celda({ valor, estado, texto }) {
  if (valor == null) return <><Minus size={18} aria-hidden="true" /><span className="pl-oculto">No incluido</span></>;
  return <>{valor === true ? <><Check size={20} strokeWidth={3} aria-hidden="true" /><span className="pl-oculto">Incluido</span></> : texto ? texto(valor) : typeof valor === 'number' ? numero(valor) : valor}<Marca estado={estado} /></>;
}

function Comparar({ perfil, delServidor }) {
  const { planes, medida } = perfil;
  const comision = perfil.filas.find((f) => f.permiso === PERMISO_COMISION);
  const filas = perfil.filas.filter((f) => f !== comision);
  return (
    <details className="pl-comparar">
      <summary>Comparar los planes lado a lado <ChevronDown size={20} aria-hidden="true" /></summary>
      <div className="pl-tabla" tabIndex={0} role="region" aria-label="Comparación de planes">
        <table>
          <thead><tr><th scope="col"><span className="pl-oculto">Beneficio</span></th>{planes.map((p) => <th key={p.codigo} scope="col">{p.nombre}<small>{p.precio ? montoCLP(p.precio) : '$0'}</small></th>)}</tr></thead>
          <tbody>
            {comision && planes.some((p) => p.comision != null) && <tr className="es-comision"><th scope="row">Comisión por venta + IVA</th>{planes.map((p) => <td key={p.codigo}>{p.comision == null ? '—' : `${numero(p.comision)} %`}</td>)}</tr>}
            <tr className="es-tope"><th scope="row">{medida.varios[0].toUpperCase() + medida.varios.slice(1)} {medida.detalle} {medida.pronto && <Marca estado="pronto" />}</th>{planes.map((p) => <td key={p.codigo}>{p.tope == null ? 'Sin límite' : numero(p.tope)}</td>)}</tr>
            {filas.map((f) => <tr key={f.permiso ?? f.nombre}><th scope="row">{f.nombre}</th>{planes.map((p, i) => <td key={p.codigo}><Celda valor={f.valores[i]} texto={f.celda} estado={!p.pronto && estadoPunto(f, f.valores[i], delServidor(p), i)} /></td>)}</tr>)}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function EnTodos({ perfil, servidor }) {
  const titulo = perfil.primeroLoGratis ? 'Siempre gratis, con o sin plan' : `En los ${perfil.planes.length === 4 ? 'cuatro' : 'tres'} planes`;
  // Está en todos solo si el servidor lo entrega en todos los que ya vende.
  const estado = (p) => (!p.clave ? '' : !servidor.length || servidor.some((s) => estadoPunto(p, true, s)) ? 'pronto' : '');
  return (
    <section className={`pl-todos ${perfil.primeroLoGratis ? 'va-primero' : ''}`} aria-label={titulo}>
      <h3>{titulo}</h3>
      <ul>{perfil.enTodos.map((p) => <li key={p.texto}><Check size={17} strokeWidth={3} aria-hidden="true" />{p.texto} <Marca estado={estado(p)} /></li>)}</ul>
    </section>
  );
}

/**
 * Los planes de un perfil: cuál conviene según el tamaño, tarjetas, lo común, adicionales y reglas. Lo usan la página pública
 * y «Planes y precios» de la cuenta. Los de tiendas llevan su comisión en grande y en la primera fila de la tabla. `accionDe(plan, servidor, fallo, anual)`: { texto, alTocar } del botón, nada si todavía no se vende
 * (se lee «Disponible pronto») o `false` para no mostrar botón. `fallo`: el servidor no respondió.
 * `actual`: el código del plan que tiene. `esCuenta`: ya está en RepuesTop, así que no se le ofrece la rebaja de las nuevas.
 * `tarjetasPrimero`: las tarjetas van arriba de todo y la ayuda para decidir, debajo.
 */
export default function CatalogoPlanes({ perfil, accionDe, actual, esCuenta = false, tarjetasPrimero = false }) {
  const { planes: servidor, fallo } = usePlanesPublicos(perfil.perfilServidor, { activa: Boolean(perfil.perfilServidor) });
  const [paso, setPaso] = useState(perfil.medida.inicial);
  const [anual, setAnual] = useState(false);
  const { lanzamiento, extra, medida } = perfil;
  // Un plan que el servidor todavía no conoce se muestra completo como «Pronto», sin repetirlo en cada punto.
  const planes = perfil.planes.map((p) => (servidor.length && !servidor.some((s) => s.codigo === p.codigo) ? { ...p, pronto: true } : p));
  const cantidad = medida.pasos[paso];
  const conveniente = planConveniente(planes, cantidad, extra);
  const delServidor = (p) => servidor.find((s) => s.codigo === p.codigo);
  const ofrecido = esCuenta ? null : lanzamiento;
  const alDia = planesAlDia(planes, servidor, medida.clave);

  const ayuda = (
    <Calcular perfil={perfil} cantidad={cantidad} paso={paso} conveniente={conveniente} onPaso={setPaso}>
      {ofrecido && <p className="pl-cupon"><small>{ofrecido.etiqueta ?? 'Lanzamiento'}</small><strong>{ofrecido.titulo}</strong><b>{ofrecido.texto}</b><span>{ofrecido.quienes}</span></p>}
    </Calcular>
  );

  return (
    <div className={`pl-catalogo is-${perfil.clave} ${tarjetasPrimero ? 'tarjetas-primero' : ''}`}>
      {perfil.primeroLoGratis && <EnTodos perfil={perfil} servidor={servidor} />}
      {!tarjetasPrimero && ayuda}
      {!alDia && (
        <p className="pl-aviso-nuevos"><Clock3 size={20} aria-hidden="true" /><span><b>Estos son los planes nuevos y se activan por partes.</b> Lo que dice «Pronto» todavía no está disponible. Antes de pagar siempre verás el precio y las condiciones vigentes.</span></p>
      )}
      {planes.some((p) => p.anual) && (
        <div className="pl-periodo" role="group" aria-label="Cómo pagar">
          <button type="button" aria-pressed={!anual} onClick={() => setAnual(false)}>Mensual</button>
          <button type="button" aria-pressed={anual} onClick={() => setAnual(true)}>Anual <em>1 mes gratis</em></button>
        </div>
      )}
      <div className={`pl-tarjetas son-${planes.length}`}>
        {planes.map((p, i) => (
          <Tarjeta key={p.codigo} perfil={perfil} plan={p} i={i} servidor={delServidor(p)} conveniente={p.codigo === conveniente.plan.codigo} actual={p.codigo === actual}
            anual={anual} lanzamiento={p.precio ? ofrecido : null} accion={p.pronto ? null : accionDe(p, delServidor(p), fallo, anual)} />
        ))}
      </div>
      {tarjetasPrimero && ayuda}
      <Comparar perfil={{ ...perfil, planes }} delServidor={delServidor} />
      {!perfil.primeroLoGratis && <EnTodos perfil={perfil} servidor={servidor} />}
      {perfil.notas.length > 0 && <div className="pl-detalles">
        <section aria-label="Cómo funciona"><h3>Cuentas claras</h3><ul className="pl-claras">{perfil.notas.map(([b, t, pronto]) => <li key={b}><Check size={18} strokeWidth={3} aria-hidden="true" /><p><b>{b}</b> {t} <Marca estado={pronto && 'pronto'} /></p></li>)}</ul></section>
      </div>}
      {esCuenta && perfil.notaCuenta && <p className="pl-nota">{perfil.notaCuenta}</p>}
    </div>
  );
}
