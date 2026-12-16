import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, CheckCircle2, Store, User, Wrench } from 'lucide-react';
import { personPath } from '../../routes/paths';
import { resolveMediaUrl } from '../../services/api';
import { ETIQUETA_PERFIL } from '../../utils/comunidad';
import { Estado } from '../vista';
import '../../styles/comunidad.css';

const ICONO_PERFIL = { COMPRADOR: User, TIENDA: Store, TALLER: Wrench, AUTOMOTORA: Building2 };
const TONO_PERFIL = { COMPRADOR: 'azul', TIENDA: 'ambar', TALLER: 'verde', AUTOMOTORA: 'rojo' };

/** La cara de alguien: una persona se muestra con su auto; si no, con su foto; si no, con su inicial. */
export function Cara({ autor, tamano = 46 }) {
  const [rota, setRota] = useState(null);
  const src = resolveMediaUrl((autor.perfil === 'COMPRADOR' && autor.vehiculoImagenUrl) || autor.fotoUrl);
  return (
    <span className={`co-cara is-${autor.perfil.toLowerCase()} ${src && src === resolveMediaUrl(autor.vehiculoImagenUrl) ? 'es-auto' : ''}`} style={{ width: tamano, height: tamano }} aria-hidden="true">
      {src && rota !== src ? <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setRota(src)} /> : (autor.nombre || '?').trim().charAt(0).toUpperCase()}
    </span>
  );
}

export function EtiquetaPerfil({ perfil }) {
  return <Estado tono={TONO_PERFIL[perfil]} icono={ICONO_PERFIL[perfil]}>{ETIQUETA_PERFIL[perfil]}</Estado>;
}

/** Cara, nombre y qué es. Lleva a su perfil. */
export function Firma({ autor, detalle, tamano }) {
  return (
    <Link className="co-firma" to={personPath(autor.usuarioId)}>
      <Cara autor={autor} tamano={tamano} />
      <span><b>{autor.nombre}</b><small><EtiquetaPerfil perfil={autor.perfil} />{detalle && <i>{detalle}</i>}</small></span>
    </Link>
  );
}

/** La imagen del premio; si no tiene o no carga, el trofeo. */
export function FotoPremio({ src }) {
  const [rota, setRota] = useState(null);
  const url = resolveMediaUrl(src);
  return url && rota !== url
    ? <img src={url} alt="" referrerPolicy="no-referrer" onError={() => setRota(url)} />
    : <img src="/iconos/premios.png" className="es-icono" alt="" />;
}

/** Mensaje corto que aparece abajo y se va solo. `decir('Listo')` lo muestra; `nodo` se pone en la vista. */
export function useDecir() {
  const [mensaje, setMensaje] = useState(null);
  const reloj = useRef();
  useEffect(() => () => clearTimeout(reloj.current), []);
  const decir = useCallback((texto) => {
    clearTimeout(reloj.current);
    setMensaje(texto);
    reloj.current = setTimeout(() => setMensaje(null), 4200);
  }, []);
  return { decir, nodo: <div className="co-dicho" role="status">{mensaje && <p key={mensaje}><CheckCircle2 size={19} aria-hidden="true" /> {mensaje}</p>}</div> };
}
