import React, { useState } from 'react';
import { productPath, profileOrderPath } from '../../../routes/paths';
import { formatCLP } from '../../../utils/garage/base';
import { ARREGLOS_COMUNES, filasDeclaracion, MAX_MODIFICACIONES, MAX_NOTAS, OPCIONES_HACE, PREGUNTAS_DECLARACION, validarArreglo } from '../../../utils/garage/declaracion';
import { formatKm } from '../../../utils/garage/garage';
import { conPuntos, soloDigitos } from '../../garage/comun';
import { Boton, Campo, Ico, Tocable, Txt } from '../ui';
import DetalleServicio, { nombreCategoria } from './DetalleServicio';
import { fechaRegistro } from './FichaPieza';
import { Foto, IconoSubcategoria } from './repuestosPieza';

/** Cada tipo de registro con su icono y su color: [nombre, en plural, icono, fuerte, fondo]. */
export const TIPOS = {
  MANTENCION: ['Mantención', 'Mantenciones', 'construct', '#0E7038', '#EAFBF1'],
  REPARACION: ['Reparación', 'Reparaciones', 'build', '#C2570C', '#FFF1E6'],
  FALLA: ['Falla', 'Fallas', 'warning', '#D92D20', '#FFF0F0'],
  COMPRA_REPUESTO: ['Compra de repuesto', 'Repuestos', 'cart', '#0056BF', '#EAF2FF'],
  NOTA: ['Nota', 'Notas', 'document-text', '#5B3AD6', '#F3F0FF'],
};
/** Colores de las preguntas de la declaración: [fuerte, fondo]. */
const COLOR = {
  azul: ['#0056BF', '#EAF2FF'], turquesa: ['#0E7490', '#E0F5FA'], rojo: ['#D92D20', '#FFF0F0'], verde: ['#0E7038', '#EAFBF1'], naranjo: ['#C2570C', '#FFF1E6'],
  violeta: ['#5B3AD6', '#F3F0FF'], ambar: ['#9A5A00', '#FFF7E6'], marino: ['#0A2149', '#E8EDF6'], rosa: ['#BE185D', '#FDEEF5'],
};
const tinte = (color) => ({ '--t': COLOR[color][0], '--f': COLOR[color][1] });
const GENERICO = /^(servicio|perfil)\s+(de(l)?\s+)?taller$/i;
const unidades = (n) => `${n ?? 1} ${(n ?? 1) === 1 ? 'unidad' : 'unidades'}`;
const ORIGEN = { REPUESTOP: ['En RepuesTop', 'green'], FUERA: ['Comprado fuera', 'neutral'] };

/** Lo que aportó el dueño del auto: marcado como declarado, no lo verificó un taller. */
export function DeclaracionTarjeta({ declaracion, arreglos, onEditar, onAgregar }) {
  const filas = filasDeclaracion(declaracion);
  const notas = declaracion?.notas?.trim();
  const vacia = !filas.length && !notas && !arreglos;
  return (
    <section className="af-caja af-declaro">
      <header><i><Ico n="m:account-check-outline" s={20} /></i><div><Txt v="h3" as="h2">Lo que declaraste</Txt><Txt v="caption" c="muted" as="p">La historia de tu vehículo: Repuestín la usa para orientarte y queda lista para tu informe.</Txt></div><button type="button" aria-label="Editar lo que declaraste" disabled={!declaracion} onClick={onEditar}><Ico n="create-outline" s={20} /></button></header>
      {vacia && <Txt v="caption" c="muted" as="p">Aún no cuentas la historia de tu vehículo. Toma un minuto y ayuda a Repuestín a orientarte mejor.</Txt>}
      {(filas.length > 0 || arreglos > 0) && (
        <ul>
          {filas.map((f) => <li key={f.campo} style={tinte(f.color)}><Ico n={`m:${f.icono}`} s={20} c="var(--t)" /><span><Txt v="strong" l={1}>{f.rotulo}</Txt></span><Txt v="label" w={700} className={`af-valor es-${f.tono}`}>{f.valor}</Txt></li>)}
          {arreglos > 0 && <li><Ico n="m:wrench-outline" s={20} c="var(--p)" /><span><Txt v="strong">Arreglos declarados</Txt><Txt v="caption" c="muted">En el historial, como registro propio.</Txt></span><Txt v="label" w={700} className="af-valor es-azul">{arreglos}</Txt></li>}
        </ul>
      )}
      {notas && <p className="af-notas"><Ico n="chatbox-ellipses-outline" s={20} c="var(--gris)" /><Txt v="caption">«{notas}»</Txt></p>}
      <div className="af-atajos">{vacia && <button type="button" disabled={!declaracion} onClick={onEditar}><Ico n="create-outline" s={16} /><Txt v="label">Contar de mi vehículo</Txt></button>}<button type="button" onClick={onAgregar}><Ico n="add" s={16} /><Txt v="label">Agregar un arreglo</Txt></button></div>
    </section>
  );
}

/** Un repuesto del trabajo; si es de RepuesTop, abre su publicación. */
function Repuesto({ r, children }) {
  const Caja = r.productoId ? Tocable : 'div';
  return <Caja className="af-usado" {...(r.productoId ? { to: productPath({ id: r.productoId, titulo: r.nombre }), 'aria-label': `Ver ${r.nombre}` } : {})}>{r.imagenUrl ? <Foto src={r.imagenUrl}><IconoSubcategoria repuesto={r} s={52} /></Foto> : <IconoSubcategoria repuesto={r} s={52} />}<span><Txt v="caption" w={700} l={2}>{r.nombre}</Txt><Txt v="caption" c="muted">{[unidades(r.cantidad), r.tienda].filter(Boolean).join(' · ')}</Txt>{children}</span></Caja>;
}

const FilaRepuestos = ({ icono, titulo, items, children }) => items?.length > 0 && <div className="af-fila-repuestos"><p><Ico n={icono} s={20} c="var(--p)" /><Txt v="strong">{titulo}</Txt><Txt v="caption" w={700} c="primary">{items.length}</Txt></p><div className="af-desliza">{items.map(children)}</div></div>;
const Bloque = ({ icono, titulo, children }) => children && <div className="af-resumen"><i className="af-cuadro"><Ico n={icono} s={20} /></i><div><Txt v="strong" as="h4">{titulo}</Txt><Txt v="caption" c="muted" as="p">{children}</Txt></div></div>;

/** Un arreglo del historial: lo del taller se abre a pantalla completa; lo que anotó el dueño se despliega aquí mismo. */
export function ArregloCard({ item: r, auto, nombres, abierto }) {
  const [abierta, setAbierta] = useState(abierto);
  const [detalle, setDetalle] = useState(false);
  const deTaller = r.origen === 'TALLER';
  const [nombre, , icono, fuerte, fondo] = TIPOS[r.tipo] || TIPOS.NOTA;
  const titulo = r.titulo?.trim() && !GENERICO.test(r.titulo.trim()) ? r.titulo : nombre;
  const alDia = (r.itemsMantencion || []).map((c) => nombreCategoria(c, nombres));
  const hayDetalle = !!(r.diagnostico || r.detalle || r.observaciones || alDia.length || r.repuestos?.length || r.piezasCompradas?.length || r.repuestosSugeridos?.length);
  const desplegada = !deTaller && abierta && hayDetalle;
  const Cabecera = hayDetalle ? 'button' : 'div';
  return (
    <article className={`af-arreglo ${desplegada ? 'es-abierto' : ''}`} style={{ '--t': fuerte, '--f': fondo }}>
      <Cabecera className="af-arreglo-cabecera" {...(hayDetalle ? { type: 'button', 'aria-expanded': deTaller ? undefined : abierta, onClick: () => (deTaller ? setDetalle(true) : setAbierta((v) => !v)) } : {})}>
        <i><Ico n={icono} s={24} />{r.tallerImagenUrl && <Foto src={r.tallerImagenUrl} />}</i>
        <span>
          <span><Txt v="strong" l={2}>{titulo}</Txt>{r.costo != null && <Txt v="strong">{formatCLP(r.costo)}</Txt>}</span>
          <span>
            <Ico n={deTaller ? 'storefront-outline' : 'person-outline'} s={16} c="var(--gris)" /><Txt v="caption" c="muted" l={1}>{deTaller ? r.tallerNombre || 'Taller' : 'Registro propio'}</Txt>
            {r.verificado && <em role="img" aria-label="Taller verificado"><Ico n="shield-checkmark" s={12} /></em>}
            {r.tallerNota != null && r.tallerResenas > 0 && <span className="af-nota-visita"><Ico n="star" s={12} c="var(--ojo)" /><Txt v="label" w={700}>{r.tallerNota.toFixed(1).replace('.', ',')}</Txt><Txt v="label" c="muted">({r.tallerResenas})</Txt></span>}
          </span>
          <span className="af-cuando"><b /><Txt v="label">{nombre}</Txt><Txt v="label" c="subtle">·</Txt><Txt v="label" c="muted" l={1}>{[fechaRegistro(r.fecha), r.km != null && formatKm(r.km)].filter(Boolean).join(' · ')}</Txt></span>
        </span>
        {hayDetalle && <Ico n={desplegada ? 'chevron-up' : 'chevron-forward'} s={20} c="var(--p)" />}
      </Cabecera>
      {desplegada && (
        <div className="af-arreglo-detalle">
          <Bloque icono="clipboard-outline" titulo="Diagnóstico">{r.diagnostico}</Bloque>
          <Bloque icono="build-outline" titulo="Detalle">{r.detalle}</Bloque>
          <FilaRepuestos icono="medkit-outline" titulo="Repuestos sugeridos" items={r.repuestosSugeridos}>{(x, i) => { const [texto, tono] = ORIGEN[x.origen] || ['Pendiente', 'amber']; return <Repuesto key={i} r={x}><Txt v="caption" w={700} className={`af-valor es-${tono}`}>{texto}</Txt></Repuesto>; }}</FilaRepuestos>
          <FilaRepuestos icono="bag-check-outline" titulo="Repuestos instalados" items={r.piezasCompradas}>{(x, i) => <div key={i} className="af-instalado"><Repuesto r={x}>{x.precio != null && <Txt v="label" c="primary">{formatCLP(x.precio)}</Txt>}</Repuesto>{x.pedidoId != null && <Tocable className="af-ver" to={profileOrderPath(x.pedidoId)} aria-label={`Ver el pedido de ${x.nombre}`}>Ver pedido</Tocable>}</div>}</FilaRepuestos>
          <FilaRepuestos icono="cube-outline" titulo="Repuestos utilizados" items={r.repuestos}>{(x, i) => <Repuesto key={i} r={x} />}</FilaRepuestos>
          <Bloque icono="checkmark-done-outline" titulo="Mantenciones que quedaron al día">{alDia.join(', ')}</Bloque>
          <Bloque icono="chatbox-ellipses-outline" titulo="Observaciones">{r.observaciones}</Bloque>
        </div>
      )}
      {detalle && <DetalleServicio item={r} auto={auto} nombres={nombres} onCerrar={() => setDetalle(false)} />}
    </article>
  );
}

const ICONO_TONO = { bien: 'checkmark-circle', ojo: 'alert-circle', neutro: 'checkmark-circle' };

/** Las preguntas de la declaración como desplegables; al responder se abre la siguiente sin contestar. */
export function DeclaracionFormulario({ valor, onCambio }) {
  const [abierta, setAbierta] = useState(null);
  const elegir = (p, i, opcion) => {
    const nuevo = { ...valor, [p.campo]: valor[p.campo] === opcion ? null : opcion };
    onCambio(nuevo);
    if (nuevo[p.campo]) setAbierta(PREGUNTAS_DECLARACION.slice(i + 1).find((x) => !nuevo[x.campo])?.campo ?? null);
  };
  return (
    <div className="af-form">
      <div className="af-preguntas">
        {PREGUNTAS_DECLARACION.map((p, i) => {
          const ver = abierta === p.campo;
          const o = p.opciones.find((x) => x.valor === valor[p.campo]);
          return (
            <div key={p.campo} className={ver ? 'es-abierta' : ''} style={tinte(p.color)}>
              <button type="button" aria-expanded={ver} onClick={() => setAbierta(ver ? null : p.campo)}><i><Ico n={`m:${p.icono}`} s={20} /></i><span><Txt v="caption" w={700}>{p.titulo}</Txt>{o ? <Txt v="label" className={`af-respuesta es-${o.tono}`}><Ico n={ICONO_TONO[o.tono]} s={16} />{o.label}</Txt> : <Txt v="label" w={500} c="subtle">Toca para responder</Txt>}</span><Ico n={ver ? 'chevron-up' : 'chevron-down'} s={20} c={ver ? 'var(--t)' : 'var(--gris-luz)'} /></button>
              {ver && <div role="group" aria-label={p.titulo}>{p.opciones.map((x) => { const si = x.valor === valor[p.campo]; return <button key={x.valor} type="button" aria-pressed={si} className={`es-${x.tono}`} onClick={() => elegir(p, i, x.valor)}><Ico n={si ? ICONO_TONO[x.tono] : 'ellipse-outline'} s={20} /><Txt v="caption" w={si ? 700 : 500}>{x.label}</Txt></button>; })}</div>}
            </div>
          );
        })}
      </div>
      <Campo etiqueta="Modificaciones (opcional)"><textarea rows={2} value={valor.modificaciones || ''} maxLength={MAX_MODIFICACIONES} placeholder="Ej. llantas aro 17, láminas de seguridad, gancho de arrastre" onChange={(e) => onCambio({ ...valor, modificaciones: e.target.value || null })} /></Campo>
      <Campo etiqueta="Algo más que quieras dejar anotado (opcional)"><textarea rows={2} value={valor.notas || ''} maxLength={MAX_NOTAS} placeholder="Ej. cambié el embrague en la agencia y tengo la factura" onChange={(e) => onCambio({ ...valor, notas: e.target.value || null })} /></Campo>
    </div>
  );
}

/** Anotar un arreglo: qué fue (con atajos de los más comunes), hace cuánto y, si quiere, cuánto costó y dónde. */
export function FormArreglo({ ocupado, onAgregar }) {
  const [d, setD] = useState({ titulo: '', meses: '', costo: '', detalle: '' });
  const [comunes, setComunes] = useState(false);
  const [falta, setFalta] = useState('');
  const poner = (cambio) => { setD({ ...d, ...cambio }); setFalta(''); };
  const comun = ARREGLOS_COMUNES.find((a) => a.titulo === d.titulo);
  const enviar = (e) => {
    e.preventDefault();
    const problema = validarArreglo(d);
    if (problema) setFalta(problema); else onAgregar({ titulo: d.titulo.trim(), meses: Number(d.meses), costo: Number(soloDigitos(d.costo)) || null, detalle: d.detalle.trim() });
  };
  return (
    <form className="af-form" onSubmit={enviar}>
      <button type="button" className="af-comunes" aria-expanded={comunes} style={comun && tinte(comun.color)} onClick={() => setComunes((v) => !v)}><i><Ico n={`m:${comun?.icono || 'toolbox-outline'}`} s={20} /></i><span><Txt v="caption" w={700}>{comun?.titulo || 'Arreglos frecuentes'}</Txt><Txt v="label" w={500} c="muted">{comun ? 'Toca para cambiarlo' : 'Elige uno o escríbelo abajo'}</Txt></span><Ico n={comunes ? 'chevron-up' : 'chevron-down'} s={20} c="var(--p)" /></button>
      {comunes && <div className="af-frecuentes" role="group" aria-label="Arreglos frecuentes">{ARREGLOS_COMUNES.map((a) => { const si = a.titulo === d.titulo; return <button key={a.titulo} type="button" aria-pressed={si} style={tinte(a.color)} onClick={() => { poner({ titulo: si ? '' : a.titulo }); if (!si) setComunes(false); }}><i><Ico n={`m:${a.icono}`} s={16} /></i><Txt v="label" l={2}>{a.titulo}</Txt></button>; })}</div>}
      <Campo etiqueta="¿Qué se arregló?"><input value={d.titulo} maxLength={120} placeholder="Ej. embrague, caja de cambios, radiador" onChange={(e) => poner({ titulo: e.target.value })} /></Campo>
      <div className="af-pareja">
        <Campo etiqueta="¿Hace cuánto?"><select value={d.meses} onChange={(e) => poner({ meses: e.target.value })}><option value="" disabled>Elegir</option>{OPCIONES_HACE.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></Campo>
        <Campo etiqueta="Costo (opcional)"><input inputMode="numeric" value={d.costo && `$${d.costo}`} maxLength={13} placeholder="$" onChange={(e) => poner({ costo: conPuntos(e.target.value) })} /></Campo>
      </div>
      <Campo etiqueta="Dónde y qué se hizo (opcional)"><textarea rows={2} value={d.detalle} maxLength={500} placeholder="Ej. taller Los Aromos, kit de embrague completo" onChange={(e) => poner({ detalle: e.target.value })} /></Campo>
      {falta && <Txt v="caption" c="error" as="p" role="alert">{falta}</Txt>}
      <Boton type="submit" tipo="tonal" ancho icono="add" cargando={ocupado}>Guardar arreglo</Boton>
    </form>
  );
}
