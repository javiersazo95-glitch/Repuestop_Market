import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { diagnosisPath, productPath, profileOrderPath } from '../../../routes/paths';
import { obtenerRecomendaciones } from '../../../services/garageApi';
import { claveCompra, estadoCompraLabel, fechaCompraLabel, MAX_REPUESTOS_CITA, packsDeCompras } from '../../../utils/garage/desgaste';
import { K } from '../../garage/comun';
import { Boton, Cargando, Estado, Ico, Pestanas, Txt } from '../ui';
import { citasDelAuto, diaCita, estadoDeCita, tipoDeCita } from './citas';
import { ESTADO_DIAGNOSTICO, ESTADO_PIEZA, piezaLista, porComprar } from './diagnosticos';
import { FilaTalleres, Foto, LogoTaller } from './repuestosPieza';

const ENVIO = { ENTREGADO: ['checkmark-circle', 'green'], FINALIZADO: ['checkmark-circle', 'green'], ENVIADO: ['car-outline', 'blue'], EN_MEDIACION: ['chatbubbles-outline', 'amber'] };
const Nada = ({ icono, titulo, children }) => <div className="af-nada"><i><Ico n={icono} s={24} /></i><Txt v="strong" centro>{titulo}</Txt><Txt v="caption" c="muted" centro>{children}</Txt></div>;
const Paso = ({ n, activo, children }) => <span className={activo ? 'es-activo' : ''} aria-current={activo ? 'step' : undefined}><b>{n}</b><Txt v="label" w={activo ? 800 : 600}>{children}</Txt></span>;

/** «Trabajo · Aceptada · 10 dic 10:00», con el color del estado de la cita. */
export function EstadoCita({ cita, prefijo }) {
  const e = estadoDeCita(cita);
  return <Estado tono={e.tono} icono={e.icono} chico borde>{[prefijo, e.texto, [diaCita(cita.date), cita.time?.split('-')[0]?.trim()].filter(Boolean).join(' ')].filter(Boolean).join(' · ')}</Estado>;
}

/** Lo comprado para el auto: se eligen repuestos y se agenda su instalación. */
function MisRepuestos({ id, compras, permisos, onAgendar }) {
  const [elegidas, setElegidas] = useState(new Set());
  const packs = packsDeCompras(compras);
  const todas = packs.flatMap((p) => p.compras);
  const seleccion = todas.filter((c) => elegidas.has(claveCompra(c)));
  const codigo = seleccion.find((c) => c.codigo)?.codigo;
  const reco = useQuery({ queryKey: K.de(id, `recomendaciones-${codigo}`), queryFn: () => obtenerRecomendaciones(id, codigo), enabled: Boolean(codigo), staleTime: 5 * 60_000 });
  const talleres = (codigo && reco.data?.talleres.filter((t) => t.puedeAgendar).slice(0, 5)) || [];
  const recibidas = todas.filter((c) => ['ENTREGADO', 'FINALIZADO'].includes(c.estado)).length;
  const alternar = (claves) => setElegidas((antes) => {
    const nuevas = new Set(antes);
    const quitar = claves.every((c) => nuevas.has(c));
    claves.forEach((c) => { if (quitar) nuevas.delete(c); else if (nuevas.size < MAX_REPUESTOS_CITA) nuevas.add(c); });
    return nuevas;
  });
  if (!packs.length) return <Nada icono="bag-handle-outline" titulo="Sin compras por instalar">Toca una pieza del auto para ver su estado y sus repuestos.</Nada>;
  return (
    <>
      <header className="af-mios"><i><Ico n="bag-handle" s={20} /></i><div><Txt v="h3" as="h2">Tus repuestos</Txt><Txt v="caption" c="muted">{todas.length} {todas.length === 1 ? 'repuesto' : 'repuestos'} · {recibidas} {recibidas === 1 ? 'recibido' : 'recibidos'}</Txt></div></header>
      {permisos.agendar && <div className="af-pasos"><Paso n={1} activo={!seleccion.length}>Elige qué instalar</Paso><Ico n="chevron-forward" s={16} c="var(--gris-luz)" /><Paso n={2} activo={seleccion.length > 0}>Elige el taller</Paso></div>}
      {packs.map((pack) => {
        const claves = pack.compras.map(claveCompra);
        const completo = claves.every((c) => elegidas.has(c));
        return (
          <section key={pack.pedidoId} className={`af-pack ${completo ? 'es-elegido' : ''}`}>
            <header><Ico n="receipt-outline" s={16} c="var(--p)" /><div><Txt v="caption" as="h3" w={800}>Compra del {fechaCompraLabel(pack.fecha)}</Txt><Link to={profileOrderPath(pack.pedidoId)} className="af-toque"><Txt v="label" c="primary">Ver pedido</Txt></Link></div>
              {permisos.agendar && claves.length > 1 && <button type="button" role="checkbox" aria-checked={completo} aria-label={`Elegir la compra del ${fechaCompraLabel(pack.fecha)}`} onClick={() => alternar(claves)}><Ico n={completo ? 'checkmark-done' : 'layers-outline'} s={16} />{completo ? 'Pack elegido' : `Pack de ${claves.length}`}</button>}</header>
            {pack.compras.map((c) => {
              const marcada = elegidas.has(claveCompra(c));
              const [icono, tono] = ENVIO[c.estado] || ['cube-outline', 'amber'];
              return (
                <div key={claveCompra(c)} className={`af-comprada ${marcada ? 'es-elegida' : ''}`}>
                  {permisos.agendar && <button type="button" className="af-cubre" role="checkbox" aria-checked={marcada} aria-label={`Elegir ${c.nombre}`} onClick={() => alternar([claveCompra(c)])} />}
                  <span className="af-comprada-foto"><Foto src={c.imagenUrl}><Ico n="cube-outline" s={24} c="var(--gris)" /></Foto>{c.cantidad > 1 && <b>×{c.cantidad}</b>}</span>
                  <span><Txt v="caption" w={700}>{c.nombre}</Txt>{c.tienda && <Txt v="label" c="muted">{c.tienda}</Txt>}<Estado tono={tono} icono={icono} chico>{estadoCompraLabel(c)}</Estado></span>
                  {permisos.agendar && <Ico n={marcada ? 'checkmark-circle' : 'ellipse-outline'} s={24} c={marcada ? 'var(--p)' : 'var(--borde-osc)'} />}
                  <Link to={productPath({ id: c.proveedorProductoId, titulo: c.nombre })} aria-label={`Ver detalle de ${c.nombre}`}><Ico n="chevron-forward" s={20} /></Link>
                </div>
              );
            })}
          </section>
        );
      })}
      {seleccion.length > 0 && (
        <section className="af-agendar">
          <header><Ico n="construct" s={20} c="var(--p)" /><Txt v="strong" as="h3">{seleccion.length === 1 ? 'Instalar 1 repuesto' : `Instalar ${seleccion.length} repuestos`}</Txt></header>
          {talleres.length > 0 && <FilaTalleres talleres={talleres} onElegir={(t) => onAgendar(seleccion, t.id)} />}
          <Boton ancho icono="calendar-outline" onClick={() => onAgendar(seleccion, null)}>{talleres.length ? 'Ver todos los talleres' : 'Elegir taller'}</Boton>
        </section>
      )}
    </>
  );
}

function Pedido({ d, logo, cita, onCita, urgente }) {
  const estado = ESTADO_DIAGNOSTICO[d.estado] || ESTADO_DIAGNOSTICO.ABIERTO;
  const faltan = d.items.filter((i) => !piezaLista(i)).length;
  return (
    <article className={`af-pedido ${urgente ? 'es-urgente' : ''}`}>
      <Link className="af-cubre" to={diagnosisPath(d.id)} aria-label={`Pedido de ${d.tallerNombre || 'un taller'}`} />
      <header><LogoTaller src={logo} nombre={d.tallerNombre} /><div><Txt v="caption" as="h3" w={800}>{d.tallerNombre || 'Taller'}</Txt><Txt v="label" c="muted">{[d.fecha ? `Diagnóstico del ${fechaCompraLabel(d.fecha)}` : 'Diagnóstico', faltan > 0 && d.estado !== 'CERRADO' && `faltan ${faltan}`].filter(Boolean).join(' · ')}</Txt><Estado tono={estado.tono} chico>{estado.texto}</Estado></div><Ico n="chevron-forward" s={20} c="var(--p)" /></header>
      {cita && <button type="button" className="af-pedido-cita" aria-label="Ver la cita del trabajo" onClick={() => onCita(cita)}><Ico n="calendar" s={16} c="var(--p)" /><EstadoCita cita={cita} prefijo="Trabajo" /></button>}
      <ul>{d.items.map((i) => { const e = ESTADO_PIEZA[i.estado] || ESTADO_PIEZA.PENDIENTE; return <li key={i.id}><Ico n={piezaLista(i) ? 'checkmark-circle' : 'ellipse-outline'} s={16} c={piezaLista(i) ? 'var(--bien)' : 'var(--borde-osc)'} /><Txt v="caption">{i.cantidad > 1 ? `${i.cantidad} × ${i.nombre}` : i.nombre}</Txt><Estado tono={e.tono} chico>{e.texto}</Estado></li>; })}</ul>
    </article>
  );
}

/** Los repuestos que pidieron los talleres: primero lo que falta comprar, después el historial. */
function PideElTaller({ diagnosticos, logos, citas, onCita }) {
  if (!diagnosticos.length) return <Nada icono="construct-outline" titulo="Ningún taller ha pedido repuestos">Cuando un taller diagnostique tu auto, los repuestos que pida aparecen aquí.</Nada>;
  const orden = [...diagnosticos].sort((a, b) => String(b.fecha ?? '').localeCompare(String(a.fecha ?? '')));
  const falta = (d) => d.estado !== 'CERRADO' && d.items.some((i) => !piezaLista(i));
  const grupos = [['Por comprar', 'alert-circle', 'es-error', orden.filter(falta)], ['Historial', 'time-outline', 'es-muted', orden.filter((d) => !falta(d))]];
  return grupos.filter(([, , , lista]) => lista.length).map(([texto, icono, tono, lista]) => (
    <React.Fragment key={texto}>
      <h2 className={`af-titulo-grupo ap-t is-label ${tono}`}><Ico n={icono} s={16} /> {texto.toUpperCase()}</h2>
      {lista.map((d) => <Pedido key={d.id} d={d} logo={logos[d.tallerId]} cita={citas.find((c) => c.id === String(d.citaArregloId ?? ''))} onCita={onCita} urgente={tono === 'es-error'} />)}
    </React.Fragment>
  ));
}

function MisCitas({ citas, diagnosticos, logos, onCita }) {
  if (!citas.length) return <Nada icono="calendar-outline" titulo="Aún no agendas con un taller">Elige tus repuestos en «Mis repuestos» y agenda su instalación.</Nada>;
  return citas.map((c) => {
    const tipo = tipoDeCita(c, diagnosticos);
    return (
      <button key={c.id} type="button" className={`af-cita es-${estadoDeCita(c).tono}`} aria-label={`${tipo.titulo} en ${c.tallerName}`} onClick={() => onCita(c)}>
        <span className="af-cita-tipo"><Ico n={tipo.icono} s={16} /><Txt v="label" w={800}>{tipo.titulo.toUpperCase()}</Txt>{c.unreadMessages > 0 && <em><Ico n="chatbubble" s={12} />{c.unreadMessages}</em>}</span>
        <span className="af-cita-taller"><LogoTaller src={logos[c.tallerId]} nombre={c.tallerName} /><span><Txt v="caption" w={800}>{c.tallerName || 'Taller'}</Txt><EstadoCita cita={c} /></span><Ico n="chevron-forward" s={20} c="var(--p)" /></span>
        {c.notes && <Txt v="caption" c="muted" className="af-cita-nota">{c.notes}</Txt>}
      </button>
    );
  });
}

/** Sin una pieza elegida: los repuestos comprados, lo que pide el taller y las citas de este auto. */
export default function ResumenAuto({ auto, compras, diagnosticos, citas: todas, logos, permisos, ejecutar, onCita }) {
  const [pestana, setPestana] = useState('compras');
  const citas = citasDelAuto(todas.data || [], auto.patente);
  const lista = diagnosticos.data?.filter((d) => d.esCliente) || [];
  const agendar = (elegidas, tallerId) => {
    const cosas = elegidas.map((c) => (c.cantidad > 1 ? `${c.cantidad} × ${c.nombre}` : c.nombre)).join(', ');
    const texto = `Quiero instalar en mi ${[auto.marca, auto.modelo, auto.anio].filter(Boolean).join(' ') || 'vehículo'}: ${cosas}. Ya ${elegidas.length === 1 ? 'lo compré' : 'los compré'} en RepuesTop.`;
    ejecutar(tallerId ? { tipo: 'agendar', tallerId, notas: texto.length > 300 ? `${texto.slice(0, 299)}…` : texto } : { tipo: 'talleres' });
  };
  return (
    <div className="af-ficha">
      <Pestanas delimitado etiqueta="Resumen de tu auto" activa={pestana} onElegir={setPestana} items={[
        { id: 'compras', texto: 'Mis repuestos', icono: 'bag-handle-outline' },
        { id: 'taller', texto: 'Pide el taller', icono: 'construct-outline', aviso: porComprar(lista) },
        { id: 'citas', texto: 'Mis citas', icono: 'calendar-outline', cuantos: citas.length || undefined, aviso: citas.reduce((n, c) => n + (c.unreadMessages || 0), 0) },
      ]} />
      {pestana === 'compras' && (compras.isPending ? <Cargando filas={2} /> : <MisRepuestos id={auto.id} compras={compras.data || []} permisos={permisos} onAgendar={agendar} />)}
      {pestana === 'taller' && (diagnosticos.isPending ? <Cargando filas={2} /> : <PideElTaller diagnosticos={lista} logos={logos} citas={citas} onCita={onCita} />)}
      {pestana === 'citas' && (todas.isPending ? <Cargando filas={2} /> : <MisCitas citas={citas} diagnosticos={lista} logos={logos} onCita={onCita} />)}
    </div>
  );
}
