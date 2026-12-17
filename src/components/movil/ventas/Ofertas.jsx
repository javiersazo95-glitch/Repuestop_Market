import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { profilePath, vehicleSalePath } from '../../../routes/paths';
import { ofertasRecibidasDeVenta } from '../../../services/ventasApi';
import { haceCuanto } from '../../../utils/comunidad';
import { kmTexto, precioTexto } from '../../../utils/ventas';
import { vehiculoTitulo } from '../../../utils/garage/garage';
import { useDecidir } from '../../ventas/Ofertas';
import { conPuntos, mayuscula, soloDigitos } from '../../ventas/comun';
import useMiOferta from '../../ventas/useMiOferta';
import { Boton, Campo, Cargando, Confirmar, Estado, Fallo, Ico, Tocable, Txt } from '../ui';
import { Adjunto, Cita, Foto, Pregunta, Quien } from './piezas';

export const ESTADO_RECIBIDA = { ACTIVA: ['Por responder', 'amber'], ACEPTADA: ['Aceptada', 'green'], RECHAZADA: ['Rechazada', 'neutral'] };
const ESTADO_ENVIADA = { ACTIVA: ['Enviada', 'blue'], ACEPTADA: ['Aceptada', 'green'], RECHAZADA: ['No aceptada', 'neutral'] };

const contraMiPrecio = (monto, precio) => {
  if (!precio) return 'Tu aviso recibe solo ofertas';
  const pct = Math.round(((monto - precio) / precio) * 100);
  return `${pct === 0 ? 'Igual a tu precio' : `${Math.abs(pct)} % ${pct < 0 ? 'bajo' : 'sobre'} tu precio`} · pides ${precioTexto(precio)}`;
};

/** Rechazar y Aceptar, lado a lado. */
export const Decidir = ({ ocupado, onDecidir, aceptar = 'Aceptar' }) => <div className="av-par"><Boton tipo="borde" alto="sm" disabled={ocupado} onClick={() => onDecidir('RECHAZADA')}>Rechazar</Boton><Boton alto="sm" cargando={ocupado} onClick={() => onDecidir('ACEPTADA')}>{aceptar}</Boton></div>;

/** De qué aviso se trata y en qué está, arriba de una oferta o de una pregunta. */
export const LineaAviso = ({ aviso, seccion, estado: [texto, tono] }) => <Tocable to={vehicleSalePath(aviso.id, seccion ? { seccion } : undefined)} className="av-linea av-linea-aviso" aria-label={`Ver aviso de ${aviso.titulo}`}><Ico n="m:car-side" s={16} c="var(--p)" /><Txt v="label" c="primary" l={1} className="av-crece">{aviso.titulo}</Txt><Estado chico tono={tono}>{texto}</Estado></Tocable>;

/**
 * Una oferta que me hicieron (`TarjetaOferta`). `onDecidir({ oferta, titulo }, 'ACEPTADA' | 'RECHAZADA')` es el `pedir` de `useDecidir(Pregunta)`;
 * `ocupado`: se está guardando.
 */
export function TarjetaOferta({ oferta: o, aviso, ocupado, onDecidir }) {
  const estado = o.estado ?? 'ACTIVA';
  return (
    <article className="ap-carta av-carta">
      <LineaAviso aviso={aviso} estado={ESTADO_RECIBIDA[estado]} />
      <div><Txt v="price" as="p">{precioTexto(o.monto)}</Txt><Txt v="caption" c="muted">{contraMiPrecio(o.monto, aviso.precio)}</Txt></div>
      <Quien autor={o.ofertante} detalle={haceCuanto(o.actualizadaEn)} />
      {o.mensaje && <Txt as="p">{o.mensaje}</Txt>}
      {o.vehiculo && <Adjunto vehiculo={o.vehiculo} etiqueta="Adjuntó su vehículo" ofertaId={o.id} />}
      {estado === 'ACTIVA' && aviso.estado !== 'VENDIDO' && <Decidir ocupado={ocupado} onDecidir={(decision) => onDecidir({ oferta: o, titulo: aviso.titulo }, decision)} />}
    </article>
  );
}

/** Una oferta que hice (`TarjetaOfertaEnviada`): cuánto ofrecí frente a lo que piden y qué me respondieron. `onChat(conversacionId)`. */
export function TarjetaOfertaEnviada({ oferta: o, onChat }) {
  const [texto, tono] = o.estadoAviso === 'VENDIDO' && o.estado !== 'ACEPTADA' ? ['Ya se vendió', 'neutral'] : ESTADO_ENVIADA[o.estado ?? 'ACTIVA'];
  return (
    <article className="ap-carta av-carta">
      {o.vendedor && <Quien autor={o.vendedor} detalle="Vende" s={34} />}
      <Tocable to={vehicleSalePath(o.ventaId)} className="av-ficha" aria-label={`Ver aviso de ${o.titulo}`}>
        <Foto auto={o} ancho={72} />
        <span><Txt v="strong" l={1}>{o.titulo}</Txt><Txt v="caption" c="muted" l={1}>{o.precio == null ? 'Sin precio publicado' : `Piden ${precioTexto(o.precio)}`}{o.vendedor ? '' : ` · ${o.vendedorTipo === 'AUTOMOTORA' ? 'Automotora' : 'Particular'}`}</Txt><span className="av-sellos"><Txt v="price">{precioTexto(o.monto)}</Txt><Estado chico tono={tono}>{texto}</Estado></span></span>
      </Tocable>
      {o.vehiculo && <Adjunto vehiculo={o.vehiculo} etiqueta="Adjuntaste tu vehículo" />}
      {o.respuesta && <Cita titulo="Te respondieron">{o.respuesta}</Cita>}
      <div className="av-linea"><Txt v="caption" c="subtle" className="av-crece">{haceCuanto(o.actualizadaEn)}</Txt>{o.conversacionId && <Boton alto="sm" tipo={o.estado === 'ACEPTADA' ? 'primario' : 'tonal'} onClick={() => onChat(o.conversacionId)}>Abrir chat</Boton>}</div>
    </article>
  );
}

/** Desplegable para sumar uno de mis vehículos a una oferta. */
function ElegirAdjunto({ autos, elegido, onElegir }) {
  const [abierto, setAbierto] = useState(false);
  const auto = autos.find((a) => a.id === elegido);
  const fila = (a) => <><Foto auto={a} ancho={56} /><span><Txt v="strong" l={1}>{[vehiculoTitulo(a), a.anio].filter(Boolean).join(' ')}</Txt><Txt v="caption" c="muted" l={1}>{[a.version, kmTexto(a.kmActual), a.combustible].filter(Boolean).join(' · ')}</Txt></span></>;
  const elegir = (id) => { onElegir(id); setAbierto(false); };
  return (
    <div className="av-elegir">
      <button type="button" aria-expanded={abierto} aria-label={`Vehículo adjunto: ${auto ? vehiculoTitulo(auto) : 'ninguno'}`} onClick={() => setAbierto(!abierto)}>{auto ? fila(auto) : <><i><Ico n="car-outline" s={24} /></i><Txt c="muted" className="av-crece">Ninguno</Txt></>}<Ico n={abierto ? 'chevron-up' : 'chevron-down'} s={20} c="var(--p)" /></button>
      {abierto && <div><button type="button" aria-pressed={elegido == null} onClick={() => elegir(null)}><Txt c="muted" className="av-crece">No adjuntar ninguno</Txt></button>{autos.map((a) => <button key={a.id} type="button" aria-pressed={elegido === a.id} onClick={() => elegir(a.id)}>{fila(a)}{elegido === a.id && <Ico n="checkmark-circle" s={20} c="var(--p)" />}</button>)}</div>}
    </div>
  );
}

const Bloque = ({ titulo, nota, children }) => <section className="av-bloque"><h2><Ico n="lock-closed-outline" s={16} c="var(--p)" /><Txt v="h3" as="span" w={800}>{titulo}</Txt></h2><Txt v="caption" c="muted" as="p">{nota}</Txt>{children}</section>;

/** Las ofertas por un aviso mío, dentro del aviso. */
function Recibidas({ venta: r }) {
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['ventas', 'ofertas', 'aviso', r.id], queryFn: () => ofertasRecibidasDeVenta(r.id) });
  const { pedir, ocupado, dialogo } = useDecidir(Pregunta);
  return (
    <Bloque titulo="Ofertas recibidas" nota="Son privadas: solo las ves tú y quien la hizo.">
      {isPending ? <Cargando filas={1} /> : isError ? <Fallo titulo="No pudimos cargar las ofertas" onReintentar={refetch} /> : !data.length ? <Txt c="muted" as="p">Aún no recibes ofertas.</Txt> : data.map((o) => {
        const estado = o.estado ?? 'ACTIVA';
        return (
          <article key={o.id} className="av-recibida">
            <div className="av-linea"><div className="av-crece"><Quien autor={o.ofertante} detalle={haceCuanto(o.actualizadaEn)} /></div><Txt w={800} c="primary">{precioTexto(o.monto)}</Txt></div>
            {o.mensaje && <Txt v="caption" c="muted" as="p">{o.mensaje}</Txt>}
            {o.vehiculo && <Adjunto vehiculo={o.vehiculo} etiqueta="Adjuntó su vehículo" ofertaId={o.id} />}
            {estado !== 'ACTIVA' ? <Estado chico tono={ESTADO_RECIBIDA[estado][1]}>{ESTADO_RECIBIDA[estado][0]}</Estado> : r.estado !== 'VENDIDO' && <Decidir ocupado={ocupado === o.id} onDecidir={(decision) => pedir({ oferta: o, titulo: r.titulo }, decision)} />}
          </article>
        );
      })}
      {dialogo}
    </Bloque>
  );
}

/** Hacer, cambiar o retirar mi oferta. */
function Mia({ venta: r, onChat }) {
  const quien = r.vendedorTipo === 'AUTOMOTORA' ? 'la automotora' : 'quien vende';
  const o = useMiOferta(r.id);
  const { mia } = o;
  let cuerpo;
  if (o.isPending) cuerpo = <Cargando filas={1} />;
  else if (o.isError) cuerpo = <Fallo titulo="No pudimos cargar tu oferta" onReintentar={o.refetch} />;
  else if (o.formulario) {
    cuerpo = (
      <form className="av-form" noValidate onSubmit={o.mandar}>
        <Campo etiqueta="Monto (CLP)" error={o.falta && 'Indica el monto de tu oferta.'}><input inputMode="numeric" autoComplete="off" value={conPuntos(o.monto)} onChange={(e) => o.ponerMonto(soloDigitos(e.target.value))} /></Campo>
        <Campo etiqueta="Mensaje (opcional)"><textarea rows={2} maxLength={300} value={o.mensaje} onChange={(e) => o.setMensaje(e.target.value)} /></Campo>
        {o.autos.length > 0 && <div className="av-grupo"><Txt v="label">Adjuntar uno de tus vehículos (opcional)</Txt><Txt v="caption" c="muted">Por ejemplo, para dejarlo en parte de pago. Quien vende verá su ficha del Garage (sin lo legal) o su aviso si lo tienes publicado.</Txt><ElegirAdjunto autos={o.autos} elegido={o.autoId} onElegir={o.setAutoId} /></div>}
        {o.enviar.error && <Txt v="caption" c="error" role="alert">{o.enviar.error.message}</Txt>}
        <Boton type="submit" cargando={o.enviar.isPending}>{mia ? 'Guardar oferta' : 'Enviar oferta'}</Boton>
        {mia && <Boton tipo="plano" alto="sm" onClick={() => o.setEditando(false)}>Cancelar</Boton>}
      </form>
    );
  } else if (o.decidida) {
    const acepto = mia.estado === 'ACEPTADA';
    cuerpo = (
      <>
        <div className="av-linea"><div className="av-crece"><Txt w={800} c="primary" as="p">{precioTexto(mia.monto)}</Txt><Txt v="caption" c="muted" as="p">{mayuscula(quien)} {acepto ? 'aceptó tu oferta. Coordinen por el chat.' : 'no aceptó esta oferta. Puedes hacer otra.'}</Txt>{mia.respuesta && <Txt v="caption" as="p">{mia.respuesta}</Txt>}</div><Estado chico tono={acepto ? 'green' : 'neutral'}>{acepto ? 'Aceptada' : 'No aceptada'}</Estado></div>
        <div className="av-par">{mia.conversacionId && <Boton alto="sm" onClick={() => onChat(mia.conversacionId)}>Abrir chat</Boton>}<Boton tipo="borde" alto="sm" onClick={() => o.editar(false)}>Hacer otra oferta</Boton></div>
      </>
    );
  } else cuerpo = <div className="av-linea"><div className="av-crece"><Txt w={800} c="primary" as="p">{precioTexto(mia.monto)}</Txt>{mia.mensaje && <Txt v="caption" c="muted" as="p">{mia.mensaje}</Txt>}</div><Boton tipo="borde" alto="sm" onClick={() => o.editar(true)}>Cambiar</Boton><Boton tipo="plano" alto="sm" onClick={() => o.setRetirando(true)}>Retirar</Boton></div>;
  return (
    <Bloque titulo="Tu oferta" nota={`Es privada: solo la ven ${quien} y tú. Te avisamos cuando la responda.`}>
      {cuerpo}
      {mia?.vehiculo && !o.formulario && <Adjunto vehiculo={mia.vehiculo} etiqueta="Adjuntaste tu vehículo" />}
      {o.retirando && <Confirmar peligro icono="trash-outline" titulo="Retirar oferta" texto="¿Quieres retirar tu oferta?" confirmar="Retirar" ocupado={o.retirar.isPending} error={o.retirar.error?.message} onCerrar={() => o.setRetirando(false)} onConfirmar={() => o.retirar.mutate()} />}
      {o.hojaNormas}
    </Bloque>
  );
}

/** Las ofertas de un aviso: el dueño ve todas; los demás, solo la suya. `onChat(conversacionId)`. */
export default function Ofertas({ venta, onChat }) {
  if (venta.propio) return <Recibidas venta={venta} />;
  return venta.estado === 'ACTIVO' ? <Mia venta={venta} onChat={onChat} /> : null;
}

/** Donde el dueño lee los mensajes de sus avisos. */
export const rutaMensajes = (automotora) => `${profilePath(automotora ? 'bandeja' : 'mis_ventas')}?ver=chats`;
