import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { personPath } from '../../../routes/paths';
import { resolveMediaUrl } from '../../../services/api';
import { bloquearUsuario } from '../../../services/comunidadApi';
import { HojaReporte } from '../../comunidad/MenuContenido';
import { Confirmar, Hoja, Ico, Txt } from '../ui';
import '../../../styles/movil-comunidad.css';

const PERFIL = { COMPRADOR: ['person', 'Comprador'], TIENDA: ['storefront', 'Tienda'], TALLER: ['construct', 'Taller'], AUTOMOTORA: ['business', 'Automotora'] };

/** La cara de quien escribe: una persona, su auto; si no, su foto; si no, su inicial. */
export function Cara({ autor, s = 46, className = '' }) {
  const [rota, setRota] = useState(null);
  const auto = autor.perfil === 'COMPRADOR' && autor.vehiculoImagenUrl;
  const src = resolveMediaUrl(auto || autor.fotoUrl);
  const bien = src && rota !== src;
  return (
    <span className={`ac-cara ${bien ? (auto ? 'es-auto' : 'es-foto') : ''} ${className}`} style={{ width: s, height: s, fontSize: s * 0.42 }} aria-hidden="true">
      {bien ? <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setRota(src)} /> : (autor.nombre || '?').trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** "Comprador", "Tienda", "Taller" o "Automotora". */
export function Etiqueta({ perfil }) {
  const [icono, texto] = PERFIL[perfil] || PERFIL.COMPRADOR;
  return <span className={`ac-etiqueta es-${perfil.toLowerCase()}`}><Ico n={icono} s={11} />{texto}</span>;
}

/** La primera línea de una publicación o un comentario: nombre, qué es, hace cuánto y su menú. */
export function Cabecera({ autor, hace, chica, children }) {
  return (
    <header className={`ac-cabecera ${chica ? 'es-chica' : ''}`}>
      <Link to={personPath(autor.usuarioId)} className="ac-nombre">{autor.nombre}</Link>
      <Etiqueta perfil={autor.perfil} /><time>· {hace}</time>{children}
    </header>
  );
}

const QUE = { COMUNIDAD_PUBLICACION: 'publicación', COMUNIDAD_COMENTARIO: 'comentario' };

/** Los tres puntos: eliminar lo propio; reportar o bloquear lo ajeno. `onListo(texto, que)` avisa lo que pasó. */
export function MenuDe({ tipo, id, autor, propio, eliminar, onListo }) {
  const [hoja, setHoja] = useState(null);
  const cliente = useQueryClient();
  const que = QUE[tipo];
  const cerrar = () => setHoja(null);
  const borrar = useMutation({
    mutationFn: eliminar,
    onSuccess: () => {
      cerrar();
      cliente.invalidateQueries({ queryKey: ['comunidad'], predicate: ({ queryKey }) => queryKey[2] !== 'publicacion' });
      onListo?.(tipo === 'COMUNIDAD_PUBLICACION' ? 'Publicación eliminada' : 'Comentario eliminado', 'eliminado');
    },
  });
  const opciones = [
    propio && ['trash-outline', `Eliminar ${que}`, 'eliminar'],
    !propio && ['flag-outline', `Reportar ${que}`, 'reportar'],
    !propio && ['ban-outline', `Bloquear a ${autor.nombre}`, 'bloquear'],
    ['close', 'Cancelar', null],
  ].filter(Boolean);
  return (
    <>
      <button type="button" className="ac-puntos" aria-haspopup="dialog" aria-label={`Opciones de ${que} de ${autor.nombre}`} onClick={() => setHoja('menu')}><Ico n="ellipsis-horizontal" s={18} /></button>
      {hoja === 'menu' && (
        <Hoja titulo={`Opciones de ${que}`} className="ac-menu" onCerrar={cerrar}>
          {opciones.map(([icono, texto, a]) => <button key={texto} type="button" onClick={() => setHoja(a)}><Ico n={icono} s={20} /><Txt v="strong" l={1}>{texto}</Txt></button>)}
        </Hoja>
      )}
      {hoja === 'reportar' && <HojaReporte tipoObjeto={tipo} objetoId={id} que={que} onCerrar={cerrar} />}
      {hoja === 'bloquear' && <Bloquear autor={autor} onCerrar={cerrar} onListo={() => onListo?.(`Bloqueaste a ${autor.nombre}`, 'bloqueado')} />}
      {hoja === 'eliminar' && <Confirmar peligro icono="trash-outline" titulo={`Eliminar ${que}`} texto="No se puede deshacer." confirmar="Eliminar" ocupado={borrar.isPending} error={borrar.error?.message} onConfirmar={() => borrar.mutate()} onCerrar={cerrar} />}
    </>
  );
}

/** Bloquear (o desbloquear) a alguien, con su pregunta. */
export function Bloquear({ autor, bloqueado, onCerrar, onListo }) {
  const cliente = useQueryClient();
  const cambiar = useMutation({
    mutationFn: () => bloquearUsuario(autor.usuarioId, !bloqueado),
    onSuccess: () => { cliente.invalidateQueries({ queryKey: ['comunidad'] }); onCerrar(); onListo?.(); },
  });
  return (
    <Confirmar
      peligro={!bloqueado} icono={bloqueado ? 'people-outline' : 'ban-outline'} titulo={`${bloqueado ? 'Desbloquear' : 'Bloquear'} a ${autor.nombre}`}
      texto={bloqueado ? 'Volverán a verse en la comunidad.' : 'Dejarán de verse mutuamente en la comunidad.'} confirmar={bloqueado ? 'Desbloquear' : 'Bloquear'}
      ocupado={cambiar.isPending} error={cambiar.error?.message} onConfirmar={() => cambiar.mutate()} onCerrar={onCerrar}
    />
  );
}
