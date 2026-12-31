import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Building2, CheckCircle2, Info, Loader2, PauseCircle, Tag, TrendingDown, UserRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { createContextualReportApi, getComunasApi, getPaisesApi, getRegionesApi, resolveMediaUrl } from '../../services/api';
import { marcarFavoritoVenta } from '../../services/ventasApi';
import { guardarMiComunidad, obtenerMiComunidad } from '../../services/comunidadApi';
import { useAuth } from '../../context/AuthContext';
import { garagePath, personPath, vehicleSalePath } from '../../routes/paths';
import { mensajeCupo } from '../../utils/automotora';
import { NORMAS_COMUNIDAD } from '../../utils/comunidad';
import { TONO } from '../../utils/garage/base';
import { kmTexto, precioTexto } from '../../utils/ventas';
import { ETIQUETA_POSICION, TONO_POSICION, escalaMedidor, frasePosicion, fuenteTexto, millones, proporcion } from '../../utils/ventaValor';
import FotoAuto from '../garage/FotoAuto';
import { Aviso, Estado, HojaVista } from '../vista';
import '../../styles/ventas.css';

export const mayuscula = (texto) => (!texto ? '' : /^suv$/i.test(texto) ? 'SUV' : texto.charAt(0).toUpperCase() + texto.slice(1));
/** "Toyota Yaris" → el verbo y el número en su lugar: `plural(1, 'oferta')` → "1 oferta". */
export const plural = (n, uno, varios = `${uno}s`) => `${n.toLocaleString('es-CL')} ${n === 1 ? uno : varios}`;
export const soloDigitos = (texto, largo = 10) => String(texto ?? '').replace(/\D/g, '').replace(/^0+/, '').slice(0, largo);
export const conPuntos = (digitos) => (digitos ? Number(digitos).toLocaleString('es-CL') : '');

export const ESTADO_AVISO = {
  ACTIVO: { tono: 'verde', texto: 'Publicado', icono: CheckCircle2 },
  PAUSADO: { tono: 'ambar', texto: 'Pausado', icono: PauseCircle },
  VENDIDO: { tono: 'gris', texto: 'Vendido', icono: Tag },
};
export function EstadoAviso({ estado }) {
  const e = ESTADO_AVISO[estado];
  return e ? <Estado tono={e.tono} icono={e.icono}>{e.texto}</Estado> : null;
}

/** "Bajo el promedio", "Precio justo"… Sin referencia no se dibuja. */
export function SelloPrecio({ posicion }) {
  if (!posicion) return null;
  return <Estado tono={TONO[TONO_POSICION[posicion]]} icono={posicion === 'BAJO' ? TrendingDown : posicion === 'EN_RANGO' ? BadgeCheck : Info}>{ETIQUETA_POSICION[posicion]}</Estado>;
}

/** El precio contra lo que se pide por autos iguales: la franja es lo normal y la aguja, este precio. */
export function MedidorPrecio({ precio, valor, posicion, diferencia, tipo }) {
  const [ayuda, setAyuda] = useState(false);
  if (!valor || valor.minimo == null || valor.maximo == null || !valor.sugerido) {
    return <p className="ve-sin-referencia"><Info size={18} aria-hidden="true" /> Aún no tenemos un precio de referencia para este modelo.</p>;
  }
  const escala = escalaMedidor(valor);
  const en = (n) => `${proporcion(n, escala) * 100}%`;
  const inicio = proporcion(valor.minimo, escala) * 100;
  const ancho = Math.max(2, proporcion(valor.maximo, escala) * 100 - inicio);
  return (
    <div className={`ve-medidor is-${posicion ? TONO[TONO_POSICION[posicion]] : 'gris'}`}>
      <div className="ve-medidor-cabeza"><span>Lo normal {fuenteTexto(valor)}</span><SelloPrecio posicion={posicion} /></div>
      <div className="ve-medidor-pista" role="img" aria-label={`Lo normal es entre ${precioTexto(valor.minimo)} y ${precioTexto(valor.maximo)}${precio ? `. Este precio: ${precioTexto(precio)}` : ''}`}>
        <i className="es-rango" style={{ left: `${inicio}%`, width: `${ancho}%` }} />
        <i className="es-medio" style={{ left: en(valor.sugerido) }} />
        {precio > 0 && <b style={{ left: en(precio) }}><span>{millones(precio)}</span></b>}
      </div>
      <div className="ve-medidor-pie" aria-hidden="true"><span>{millones(valor.minimo)}</span><span>Promedio {millones(valor.sugerido)}</span><span>{millones(valor.maximo)}</span></div>
      <p>{frasePosicion(posicion, diferencia, valor, tipo) || 'Escribe tu precio y te mostramos dónde queda.'}</p>
      <button type="button" className="vp-enlace" aria-expanded={ayuda} onClick={() => setAyuda((a) => !a)}><Info size={16} aria-hidden="true" /> ¿De dónde sale?</button>
      {ayuda && <p className="ve-medidor-ayuda">Comparamos con autos iguales vendidos entre personas o, si no hay datos, con autos parecidos del Garage de RepuesTop. Es una referencia: el estado y los kilómetros también cuentan.</p>}
    </div>
  );
}

/** La cara de alguien: su foto o un ícono. `autor`: { usuarioId, perfil, nombre, fotoUrl }. */
export function Cara({ autor, tamano = 44 }) {
  const [rota, setRota] = useState(false);
  const foto = resolveMediaUrl(autor?.fotoUrl);
  const Icono = autor?.perfil === 'AUTOMOTORA' ? Building2 : UserRound;
  return (
    <span className={`ve-cara ${autor?.perfil === 'AUTOMOTORA' ? 'is-automotora' : ''}`} style={{ width: tamano, height: tamano }}>
      {foto && !rota ? <img src={foto} alt="" referrerPolicy="no-referrer" onError={() => setRota(true)} /> : <Icono size={tamano * 0.5} aria-hidden="true" />}
    </span>
  );
}

/** Alguien con su nombre; al tocarlo se abre su perfil. */
export function Quien({ autor, detalle }) {
  const navigate = useNavigate();
  return (
    <button type="button" className="ve-quien" onClick={() => navigate(personPath(autor.usuarioId))} aria-label={`Ver el perfil de ${autor.nombre}`}>
      <Cara autor={autor} />
      <span><b>{autor.nombre}{autor.perfil === 'AUTOMOTORA' && <BadgeCheck size={16} aria-hidden="true" />}</b>{detalle && <small>{detalle}</small>}</span>
    </button>
  );
}

/** El auto que alguien ofrece junto a su oferta. Con `ofertaId` lo mira quien la recibió; sin él, su dueño. */
export function AutoAdjunto({ vehiculo, etiqueta, ofertaId, onVerFicha }) {
  const navigate = useNavigate();
  const abrir = () => {
    if (vehiculo.ventaId != null) navigate(vehicleSalePath(vehiculo.ventaId));
    else if (ofertaId != null) onVerFicha?.(ofertaId);
    else navigate(garagePath(vehiculo.garageVehiculoId));
  };
  return (
    <button type="button" className="ve-adjunto" onClick={abrir}>
      <FotoAuto auto={vehiculo} />
      <span><small>{etiqueta}</small><b>{vehiculo.titulo}</b><small>{[vehiculo.anio, kmTexto(vehiculo.km), vehiculo.precio ? precioTexto(vehiculo.precio) : ''].filter(Boolean).join(' · ')}</small></span>
    </button>
  );
}

/** Guardar o quitar un auto de los favoritos: cambia al tiro y, si falla, vuelve. */
export function useFavorito(venta) {
  const cliente = useQueryClient();
  const [marcado, setMarcado] = useState(Boolean(venta?.favorito));
  const { mutate } = useMutation({
    mutationFn: (nuevo) => marcarFavoritoVenta(venta.id, nuevo),
    onError: (_, nuevo) => setMarcado(!nuevo),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['ventas', 'guardados'] }),
  });
  return [marcado, () => { setMarcado(!marcado); mutate(!marcado); }];
}

/** Todo lo que muestra ventas, ofertas o la flota se vuelve a pedir. */
export function useRefrescarVentas() {
  const cliente = useQueryClient();
  return () => Promise.all([cliente.invalidateQueries({ queryKey: ['ventas'] }), cliente.invalidateQueries({ queryKey: ['automotora'] })]);
}

/** Mi lado de la Comunidad: si acepté las normas y con qué nombre escribo. */
export const useYo = (activo = true) => useQuery({ queryKey: ['ventas', 'yo'], queryFn: obtenerMiComunidad, enabled: activo, staleTime: 60_000 });

/** Las regiones de Chile y las comunas de la elegida (compartidas con los datos de la automotora). */
export function useGeografia(regionId) {
  const regiones = useQuery({
    queryKey: ['geografia', 'regiones', 'chile'], staleTime: Infinity,
    queryFn: async () => {
      const paises = await getPaisesApi();
      return getRegionesApi((paises.find((p) => /chile/i.test(p.nombre)) || paises[0]).id);
    },
  });
  const comunas = useQuery({ queryKey: ['geografia', 'comunas', String(regionId)], queryFn: () => getComunasApi(regionId), enabled: Boolean(regionId), staleTime: Infinity });
  return { regiones, comunas };
}

/** Antes de publicar o escribir por primera vez. */
export function AceptarNormas({ onListo }) {
  const cliente = useQueryClient();
  const { mutate, isPending, error } = useMutation({
    mutationFn: () => guardarMiComunidad({ aceptaNormas: true }),
    onSuccess: (yo) => { cliente.setQueryData(['ventas', 'yo'], yo); cliente.invalidateQueries({ queryKey: ['comunidad'] }); onListo?.(yo); },
  });
  return (
    <section className="ve-normas">
      <h3>Antes de partir, las normas</h3>
      <ul>{NORMAS_COMUNIDAD.map((norma) => <li key={norma}><CheckCircle2 size={18} aria-hidden="true" /> {norma}</li>)}</ul>
      {error && <Aviso tono="rojo">{error.message}</Aviso>}
      <button type="button" className="vp-boton" disabled={isPending} onClick={() => mutate()}>{isPending && <Loader2 className="spin" size={18} aria-hidden="true" />} Acepto las normas</button>
    </section>
  );
}

/** Todo lo que se escribe pide las normas aceptadas: `conNormas(hacer)` las muestra antes si faltan, y después sigue. */
export function useNormas() {
  const { data: yo } = useYo();
  const [pendiente, setPendiente] = useState(null);
  return {
    conNormas: (hacer) => { if (yo && !yo.normasAceptadas) setPendiente(() => hacer); else hacer(); },
    hojaNormas: pendiente && <HojaVista titulo="Normas de la comunidad" onCerrar={() => setPendiente(null)}><AceptarNormas onListo={() => { setPendiente(null); pendiente(); }} /></HojaVista>,
  };
}

const MOTIVOS = ['Spam o publicidad', 'Información falsa o engañosa', 'Vehículo que no existe o ya se vendió', 'Datos personales', 'Otro'];
/** Reportar un aviso (`COMUNIDAD_VENTA`) o un comentario (`COMUNIDAD_VENTA_COMENTARIO`). */
export function Reportar({ tipo, id, titulo, onCerrar }) {
  const { user } = useAuth();
  const [motivo, setMotivo] = useState('');
  const [detalle, setDetalle] = useState('');
  const { mutate, isPending, error, isSuccess } = useMutation({
    mutationFn: () => createContextualReportApi(user?.userId ?? user?.id, { tipoObjeto: tipo, objetoId: id, motivo, descripcion: detalle.trim() || motivo }),
  });
  return (
    <HojaVista titulo={isSuccess ? 'Gracias por avisar' : 'Reportar'} bajada={titulo} onCerrar={onCerrar} fijo={isPending}
      pie={isSuccess ? <button type="button" className="vp-boton" onClick={onCerrar}>Listo</button> : <button type="button" className="vp-boton" disabled={!motivo || isPending} onClick={() => mutate()}>{isPending && <Loader2 className="spin" size={18} aria-hidden="true" />} Enviar reporte</button>}>
      {isSuccess ? <Aviso tono="verde" icono={CheckCircle2} titulo="Recibimos tu reporte">Lo revisaremos. Nadie sabrá que fuiste tú.</Aviso> : (
        <>
          <fieldset className="vp-filtro"><legend>¿Qué pasa?</legend>{(tipo === 'COMUNIDAD_VENTA' ? MOTIVOS : MOTIVOS.filter((m) => !m.startsWith('Vehículo'))).map((m) => <button key={m} type="button" className="vp-chip" aria-pressed={motivo === m} onClick={() => setMotivo(m)}>{m}</button>)}</fieldset>
          <label className="vp-campo">Cuéntanos más (opcional)<textarea value={detalle} maxLength={500} onChange={(e) => setDetalle(e.target.value)} /></label>
          {error && <Aviso tono="rojo">{error.message}</Aviso>}
        </>
      )}
    </HojaVista>
  );
}

/** Con los avisos llenos, lo que dice la ventana de planes a una automotora. */
export const topeDeAvisos = (clave, borrador) => (clave === 'automotora' ? mensajeCupo(borrador.avisosMax, 'a la venta') : undefined);
