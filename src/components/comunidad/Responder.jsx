import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { CarFront, MessageCircle, Package, Search, Stethoscope, Truck, Wrench, X } from 'lucide-react';
import { ROUTES } from '../../routes/paths';
import { resolveMediaUrl } from '../../services/api';
import { comentar, listarMisRepuestos } from '../../services/comunidadApi';
import { misVentas } from '../../services/ventasApi';
import { ETIQUETA_PERFIL, perfilPorDefecto } from '../../utils/comunidad';
import { precioAvisoTexto } from '../../utils/ventas';
import { Aviso, Cargando, FotoVista, HojaVista, Vacio } from '../vista';
import { Cara } from './Piezas';
import { useCuentaId } from './usarComunidad';
import useTieneGarage from '../../hooks/useTieneGarage';

const MODOS = {
  TIENDA: [
    { id: 'COMENTARIO', icono: MessageCircle, texto: 'Comentar' },
    { id: 'LO_TENGO', icono: Package, texto: 'Lo tengo' },
    { id: 'LO_PUEDO_TRAER', icono: Truck, texto: 'Lo puedo traer' },
  ],
  TALLER: [
    { id: 'COMENTARIO', icono: MessageCircle, texto: 'Comentar' },
    { id: 'DIAGNOSTICO', icono: Stethoscope, texto: 'Diagnóstico' },
    { id: 'RECOMENDACION', icono: Wrench, texto: 'Recomendación' },
  ],
};
const GUIA = {
  COMENTARIO: 'Escribe tu comentario', LO_TENGO: 'Cuéntale el precio y cómo se lo entregas', LO_PUEDO_TRAER: 'Cuéntale el precio y lo que necesite saber',
  DIAGNOSTICO: 'Qué crees que puede ser', RECOMENDACION: 'Qué le recomiendas hacer',
};
const DE_RESPALDO = { LO_TENGO: 'Lo tengo disponible.', LO_PUEDO_TRAER: 'Lo puedo traer.' };

function ElegirRepuesto({ sellerId, onElegir, onCerrar }) {
  const cuenta = useCuentaId();
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => { const t = setTimeout(() => setQ(texto.trim()), 300); return () => clearTimeout(t); }, [texto]);
  const { data, isPending, error } = useQuery({ queryKey: ['comunidad', cuenta, 'mis-repuestos', sellerId, q], queryFn: () => listarMisRepuestos(sellerId, q), placeholderData: (antes) => antes });
  return (
    <HojaVista titulo="¿Cuál repuesto tienes?" bajada="De los que publicaste en tu tienda." onCerrar={onCerrar}>
      <label className="vp-buscar-campo"><Search size={18} aria-hidden="true" /><input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar en mis repuestos" aria-label="Buscar en mis repuestos" /></label>
      {isPending ? <Cargando filas={3} /> : error ? <Aviso tono="rojo">{error.message}</Aviso> : !data.length ? <Vacio icono={Package} titulo="No encontramos ese repuesto">Prueba con otra palabra, o usa «Lo puedo traer».</Vacio> : (
        <ul className="co-elegir">{data.map((p) => (
          <li key={p.id}><button type="button" onClick={() => onElegir(p)}><span><FotoVista src={resolveMediaUrl(p.imagenUrl)} /></span><span><b>{p.nombre}</b><small>{p.stock > 0 ? `${p.stock} disponibles` : 'Sin unidades'}</small></span></button></li>
        ))}</ul>
      )}
    </HojaVista>
  );
}

function ElegirMiAuto({ onElegir, onCerrar }) {
  const cuenta = useCuentaId();
  const navegar = useNavigate();
  const { data, isPending, error } = useQuery({ queryKey: ['comunidad', cuenta, 'mis-avisos'], queryFn: misVentas });
  const activos = data?.filter((v) => v.estado === 'ACTIVO') || [];
  return (
    <HojaVista titulo="Ofrecer mi auto" bajada="Elige cuál de tus autos en venta quieres mostrar." onCerrar={onCerrar}>
      {isPending ? <Cargando filas={2} /> : error ? <Aviso tono="rojo">{error.message}</Aviso> : !activos.length ? (
        <Vacio icono={CarFront} titulo="Aún no tienes un auto en venta" accion={<button type="button" className="vp-boton" onClick={() => navegar(ROUTES.vehicles)}>Ir a Autos en venta</button>}>Publícalo en Autos en venta y podrás ofrecerlo aquí.</Vacio>
      ) : (
        <ul className="co-elegir">{activos.map((v) => (
          <li key={v.id}><button type="button" onClick={() => onElegir(v)}><span><FotoVista src={resolveMediaUrl(v.imagenUrl)} icono={CarFront} /></span><span><b>{v.titulo}</b><small>{precioAvisoTexto(v.precio)}</small></span></button></li>
        ))}</ul>
      )}
    </HojaVista>
  );
}

/** El cuadro para comentar. `respondeA` es el comentario al que se responde; la tienda y el taller tienen sus respuestas propias. */
export default function Responder({ yo, publicacionId, respondeA, sellerId, onCancelar, onEnviado, campoRef }) {
  const propio = useRef(null);
  const campo = campoRef || propio;
  const tieneGarage = useTieneGarage();
  const [perfil, setPerfil] = useState(() => perfilPorDefecto(yo.perfiles)?.perfil);
  const [elegido, setModo] = useState('COMENTARIO');
  const [texto, setTexto] = useState('');
  const [producto, setProducto] = useState(null);
  const [repuesto, setRepuesto] = useState('');
  const [dias, setDias] = useState('');
  const [auto, setAuto] = useState(null);
  const [hoja, setHoja] = useState(null);
  const modos = respondeA ? null : MODOS[perfil];
  const modo = modos ? elegido : 'COMENTARIO';
  const autor = yo.perfiles.find((p) => p.perfil === perfil);
  useEffect(() => { if (respondeA) campo.current?.focus(); }, [respondeA, campo]);

  const enviar = useMutation({
    mutationFn: () => comentar(publicacionId, {
      perfil, tipo: modo, respondeAId: respondeA?.id ?? null,
      texto: texto.trim() || (auto && modo === 'COMENTARIO' ? 'Te ofrezco mi vehículo.' : DE_RESPALDO[modo]) || '',
      ...(modo === 'LO_TENGO' ? { productoId: producto.id } : {}),
      ...(modo === 'LO_PUEDO_TRAER' ? { repuesto: repuesto.trim(), plazoDias: Number(dias) } : {}),
      ...(modo === 'COMENTARIO' && auto ? { ventaId: auto.id } : {}),
    }),
    onSuccess: (nuevo) => { setTexto(''); setProducto(null); setRepuesto(''); setDias(''); setAuto(null); setModo('COMENTARIO'); onEnviado(nuevo); },
  });
  const plazoBien = Number(dias) >= 1 && Number(dias) <= 90;
  const listo = modo === 'LO_TENGO' ? Boolean(producto) : modo === 'LO_PUEDO_TRAER' ? Boolean(repuesto.trim()) && plazoBien : Boolean(texto.trim() || (modo === 'COMENTARIO' && auto));

  return (
    <form className={`co-responder ${respondeA ? 'is-respuesta' : ''}`} onSubmit={(e) => { e.preventDefault(); if (listo && !enviar.isPending) enviar.mutate(); }}>
      {yo.perfiles.length > 1 && (
        <div className="co-como" role="group" aria-label="Comentar como">
          {yo.perfiles.map((p) => <button key={p.perfil} type="button" className="vp-chip" aria-pressed={perfil === p.perfil} onClick={() => { setPerfil(p.perfil); setModo('COMENTARIO'); }}>{p.nombre} · {ETIQUETA_PERFIL[p.perfil]}</button>)}
        </div>
      )}
      {modos && (
        <div className="co-modos" role="group" aria-label="Tipo de respuesta">
          {modos.map(({ id, icono: Icono, texto: nombre }) => <button key={id} type="button" aria-pressed={modo === id} onClick={() => setModo(id)}><Icono size={19} aria-hidden="true" /> {nombre}</button>)}
        </div>
      )}
      {modo === 'LO_TENGO' && (producto
        ? <div className="co-adjunto"><span><FotoVista src={resolveMediaUrl(producto.imagenUrl)} /></span><b>{producto.nombre}</b><button type="button" className="co-icono" onClick={() => setProducto(null)} aria-label="Quitar el repuesto"><X size={18} /></button></div>
        : <button type="button" className="vp-boton is-suave" onClick={() => setHoja('repuesto')}><Package size={18} aria-hidden="true" /> Elegir el repuesto</button>)}
      {modo === 'LO_PUEDO_TRAER' && (
        <div className="vp-campos">
          <label className="vp-campo">¿Qué repuesto?<input value={repuesto} maxLength={120} onChange={(e) => setRepuesto(e.target.value)} placeholder="Ej.: Alternador Yaris 2015" /></label>
          <label className="vp-campo">¿En cuántos días?<input value={dias} inputMode="numeric" maxLength={2} onChange={(e) => setDias(e.target.value.replace(/\D/g, ''))} placeholder="De 1 a 90" />{dias && !plazoBien && <small className="is-mal">Entre 1 y 90 días.</small>}</label>
        </div>
      )}
      {modo === 'COMENTARIO' && auto && <div className="co-adjunto"><span><FotoVista src={resolveMediaUrl(auto.imagenUrl)} icono={CarFront} /></span><b>{auto.titulo}</b><button type="button" className="co-icono" onClick={() => setAuto(null)} aria-label="Quitar el auto"><X size={18} /></button></div>}
      <div className="co-responder-fila">
        {autor && !respondeA && <Cara autor={autor} tamano={44} />}
        <textarea ref={campo} rows={2} maxLength={1000} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={respondeA ? `Responde a ${respondeA.autor.nombre}` : GUIA[modo]} aria-label={respondeA ? `Responde a ${respondeA.autor.nombre}` : GUIA[modo]} />
      </div>
      {enviar.isError && <Aviso tono="rojo">{enviar.error.message}</Aviso>}
      <div className="co-responder-pie">
        {tieneGarage && modo === 'COMENTARIO' && !auto && !respondeA && <button type="button" className="vp-enlace" onClick={() => setHoja('auto')}><CarFront size={18} aria-hidden="true" /> Ofrecer mi auto</button>}
        {onCancelar && <button type="button" className="vp-boton is-suave" onClick={onCancelar}>Cancelar</button>}
        <button type="submit" className="vp-boton" disabled={!listo || enviar.isPending}>{enviar.isPending ? 'Enviando…' : respondeA ? 'Responder' : 'Comentar'}</button>
      </div>
      {hoja === 'repuesto' && <ElegirRepuesto sellerId={sellerId} onCerrar={() => setHoja(null)} onElegir={(p) => { setProducto(p); setHoja(null); }} />}
      {hoja === 'auto' && <ElegirMiAuto onCerrar={() => setHoja(null)} onElegir={(v) => { setAuto(v); setHoja(null); }} />}
    </form>
  );
}
