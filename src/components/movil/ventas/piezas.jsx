import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { garagePath, offerGaragePath, vehicleSalePath } from '../../../routes/paths';
import { resolveMediaUrl } from '../../../services/api';
import { guardarMiComunidad } from '../../../services/comunidadApi';
import { NORMAS_COMUNIDAD } from '../../../utils/comunidad';
import { kmTexto, precioTexto } from '../../../utils/ventas';
import { ETIQUETA_POSICION, TONO_POSICION, escalaMedidor, frasePosicion, fuenteTexto, millones, proporcion } from '../../../utils/ventaValor';
import FotoAuto from '../../garage/FotoAuto';
import { Boton, Campo, Confirmar, Estado, Hoja, Ico, Tocable, Txt } from '../ui';
import '../../../styles/movil-ventas.css';

/** Piezas de la venta de vehículos en el celular. Los tonos (`av-azul`, `av-verde`…) son los de la app: fondo suave e icono. */

export const Foto = ({ auto, ancho, className = '' }) => <span className={`av-foto ${className}`} style={{ width: ancho }}><FotoAuto auto={auto} /></span>;

/** Cabecera de una tarjeta: cuadro de color con su icono, título y una línea que la explica. */
export function Encabezado({ icono, tono = 'azul', titulo, bajada, accion }) {
  return <header className="av-encabezado"><i className={`av-cuadro av-${tono}`}><Ico n={icono} s={20} /></i><div><Txt v="h3" as="h2" className="av-marino">{titulo}</Txt>{bajada && <Txt v="caption" c="muted" as="p">{bajada}</Txt>}</div>{accion}</header>;
}

/** Tarjeta que se abre y se cierra, para lo opcional. */
export function Plegable({ titulo, bajada, abierta: inicial = false, children }) {
  const [abierta, setAbierta] = useState(inicial);
  return (
    <section className="ap-carta av-carta">
      <button type="button" className="av-plegable" aria-expanded={abierta} onClick={() => setAbierta(!abierta)}><span><Txt v="h3" className="av-marino">{titulo}</Txt>{bajada && <Txt v="caption" c="muted">{bajada}</Txt>}</span><Ico n={abierta ? 'chevron-up' : 'chevron-down'} s={20} c="var(--gris)" /></button>
      {abierta && children}
    </section>
  );
}

/** El (i) que abre una explicación en una hoja. */
export function Info({ titulo, parrafos }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      <button type="button" className="av-info" aria-label={titulo} onClick={() => setAbierta(true)}><Ico n="information-circle-outline" s={20} /></button>
      {abierta && <Hoja titulo={titulo} onCerrar={() => setAbierta(false)} pie={<Boton ancho onClick={() => setAbierta(false)}>Entendido</Boton>}>{parrafos.map((p) => <Txt key={p} as="p">{p}</Txt>)}</Hoja>}
    </>
  );
}

/** Pausar, vender, aceptar una oferta…: la pregunta de los hooks del computador (`Pregunta`), dibujada como en la app. */
export const Pregunta = ({ title, message, confirmLabel, tone, isBusy, error, onCancel, onConfirm, children }) => (
  <Confirmar icono={tone === 'danger' ? 'alert-circle-outline' : 'checkmark-circle-outline'} peligro={tone === 'danger'} titulo={title} texto={<>{message}{children && <span className="av-nota">{children}</span>}</>} confirmar={confirmLabel} ocupado={isBusy} error={error} onCerrar={onCancel} onConfirmar={onConfirm} />
);

const ICONO_POSICION = { BAJO: 'trending-down', EN_RANGO: 'checkmark-circle', SOBRE: 'trending-up' };
/** "Bajo el promedio", "Precio justo" o "Sobre el promedio". Sin referencia no se dibuja. */
export const SelloPrecio = ({ posicion }) => (posicion ? <Estado chico tono={TONO_POSICION[posicion]} icono={ICONO_POSICION[posicion]}>{ETIQUETA_POSICION[posicion]}</Estado> : null);
export const BuenPrecio = ({ posicion }) => (posicion === 'BAJO' ? <i className="av-buen-precio av-verde" role="img" aria-label="Buen precio: bajo el precio de referencia"><Ico n="m:tag-check" s={16} /></i> : null);

const AYUDA_PRECIO = [
  'Comparamos el precio con el promedio de venta de vehículos iguales entre particulares, y su rango normal.',
  'Si no hay datos de mercado, usamos vehículos parecidos (mismo modelo y años cercanos) que están en el Garage de RepuesTop.',
  'Es una referencia: el estado, el kilometraje y el equipamiento también cuentan.',
];
/** El precio contra el promedio: la barra marca el rango normal y el punto, este precio. Sin referencia no se dibuja. */
export function Medidor({ precio, valor, posicion, diferencia, tipo }) {
  if (!valor || valor.minimo == null || valor.maximo == null || !valor.sugerido) return null;
  const escala = escalaMedidor(valor);
  const en = (n) => `${proporcion(n, escala) * 100}%`;
  return (
    <div className={`av-medidor es-${posicion ? TONO_POSICION[posicion] : 'neutral'}`}>
      <div className="av-linea"><Txt v="label" c="muted" className="av-crece">Promedio {fuenteTexto(valor)}: {precioTexto(valor.sugerido)}</Txt><SelloPrecio posicion={posicion} /></div>
      <div className="av-pista" role="img" aria-label={`Rango normal entre ${precioTexto(valor.minimo)} y ${precioTexto(valor.maximo)}${precio ? `. Este aviso: ${precioTexto(precio)}` : ''}`}>
        <i style={{ left: en(valor.minimo), width: `${Math.max(2, (proporcion(valor.maximo, escala) - proporcion(valor.minimo, escala)) * 100)}%` }} /><u style={{ left: en(valor.sugerido) }} />{precio > 0 && <b style={{ left: en(precio) }} />}
      </div>
      <div className="av-bordes" aria-hidden="true"><Txt v="overline" c="muted">{millones(valor.minimo)}</Txt><Txt v="overline" c="primary">Promedio {millones(valor.sugerido)}</Txt><Txt v="overline" c="muted">{millones(valor.maximo)}</Txt></div>
      <div className="av-linea"><Txt v="caption" c="muted" className="av-crece">{frasePosicion(posicion, diferencia, valor, tipo) || `Rango normal ${fuenteTexto(valor)}.`}</Txt><Info titulo="¿Cómo calculamos esto?" parrafos={AYUDA_PRECIO} /></div>
    </div>
  );
}

/** La cara de alguien: su foto (o la de su vehículo) y, si no hay, su inicial. */
export function Avatar({ autor, s = 40, fotoPrimero }) {
  const [rota, setRota] = useState(false);
  const vehiculo = autor.perfil === 'COMPRADOR' && autor.vehiculoImagenUrl && !(fotoPrimero && autor.fotoUrl);
  const foto = resolveMediaUrl(vehiculo ? autor.vehiculoImagenUrl : autor.fotoUrl);
  return <span className={`av-cara ${vehiculo ? 'es-vehiculo' : ''}`} style={{ width: s, height: s, fontSize: s * 0.42 }} aria-hidden="true">{foto && !rota ? <img src={foto} alt="" referrerPolicy="no-referrer" onError={() => setRota(true)} /> : (autor.nombre || '?').charAt(0).toUpperCase()}</span>;
}

/** Quién ofertó o quién vende, y si es particular o automotora. */
export function Quien({ autor, detalle, s = 40 }) {
  const automotora = autor.perfil === 'AUTOMOTORA';
  return <div className="av-quien"><Avatar autor={autor} s={s} fotoPrimero /><div><span><Txt v="strong" l={1}>{autor.nombre}</Txt><Estado chico tono={automotora ? 'blue' : 'neutral'} icono={automotora ? 'business' : 'person'}>{automotora ? 'Automotora' : 'Particular'}</Estado></span>{detalle && <Txt v="caption" c="subtle" l={1}>{detalle}</Txt>}</div></div>;
}

/** El auto que alguien sumó a su oferta: abre su aviso; si no está publicado, su ficha. `ofertaId`: cuando lo mira quien recibió la oferta. */
export function Adjunto({ vehiculo: v, etiqueta, ofertaId }) {
  const accion = v.ventaId != null ? 'Ver aviso' : 'Ver ficha del Garage';
  const ruta = v.ventaId != null ? vehicleSalePath(v.ventaId) : ofertaId != null ? offerGaragePath(ofertaId) : garagePath(v.garageVehiculoId);
  const datos = [v.anio, kmTexto(v.km), v.combustible].filter(Boolean).join(' · ');
  return (
    <Tocable to={ruta} className="av-adjunto">
      <Foto auto={v} ancho={64} />
      <span><Txt v="overline" c="primary">{etiqueta}</Txt><Txt v="strong" l={1}>{v.titulo}</Txt>{datos && <Txt v="caption" c="muted" l={1}>{datos}</Txt>}<Txt v="caption" c="primary" w={700}>{v.ventaId != null ? `Publicado${v.precio != null ? ` a ${precioTexto(v.precio)}` : ''} · ${accion}` : accion}</Txt></span>
      <Ico n="m:chevron-right" s={20} c="var(--p)" />
    </Tocable>
  );
}

/** Un texto citado: el mensaje de una oferta o lo que respondieron. */
export const Cita = ({ titulo, verde, children }) => <div className={`av-cita ${verde ? 'es-verde' : ''}`}>{titulo && <Txt v="overline" c="muted">{titulo}</Txt>}<Txt as="p">{children}</Txt></div>;

/** Antes de escribir por primera vez: las normas y, a quien participa como persona, su alias (opcional). */
export function Normas({ yo, onListo }) {
  const cliente = useQueryClient();
  const [apodo, setApodo] = useState(yo.apodo ?? '');
  const persona = yo.perfiles.length === 1 && yo.perfiles[0].perfil === 'COMPRADOR';
  const { mutate, isPending, error } = useMutation({
    mutationFn: () => guardarMiComunidad({ aceptaNormas: true, ...(persona && apodo.trim() ? { apodo: apodo.trim() } : {}) }),
    onSuccess: (nuevo) => { cliente.setQueryData(['ventas', 'yo'], nuevo); cliente.invalidateQueries({ queryKey: ['comunidad'] }); onListo?.(nuevo); },
  });
  return (
    <section className="av-normas">
      <Txt v="h3" as="h2">Normas de la comunidad</Txt>
      {NORMAS_COMUNIDAD.map((n) => <Txt key={n} v="caption" as="p">• {n}</Txt>)}
      {persona && <Campo etiqueta="Tu alias (opcional)" ayuda={`Es como te distinguen de otros con el mismo auto. Si lo dejas vacío apareces como "${yo.perfiles[0].nombre}".`}><input value={apodo} maxLength={30} placeholder={yo.perfiles[0].nombre} onChange={(e) => setApodo(e.target.value)} /></Campo>}
      {error && <Txt v="caption" c="error" role="alert">{error.message}</Txt>}
      <Boton ancho cargando={isPending} onClick={() => mutate()}>Acepto las normas</Boton>
    </section>
  );
}
