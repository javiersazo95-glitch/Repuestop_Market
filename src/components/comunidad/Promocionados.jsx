import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MapPin, Megaphone } from 'lucide-react';
import { personPath, storePath, tallerPath } from '../../routes/paths';
import { resolveMediaUrl } from '../../services/api';
import { listarPromocionados } from '../../services/comunidadApi';
import { Cara } from './Piezas';
import { PORTADAS } from './Social';
import { useCuentaId } from './usarComunidad';
import '../../styles/vista-perfil.css';
import '../../styles/comunidad-promocionados.css';

const DE = {
  TIENDA: { palabra: 'Promocionada', rubro: 'Casa de repuestos', boton: 'Ver tienda', a: (n) => storePath({ id: n.tiendaId, nombre: n.nombre }) },
  TALLER: { palabra: 'Promocionado', rubro: 'Taller', boton: 'Ver taller', a: (n) => tallerPath({ id: n.tallerId, name: n.nombre }) },
  AUTOMOTORA: { palabra: 'Promocionada', rubro: 'Automotora', boton: 'Ver autos', a: (n) => personPath(n.usuarioId) },
};

/** Los negocios que pagan por salir en este lugar y les toca ahora. Si falla, no sale ninguno: no estorba a la Comunidad. */
export function usePromocionados(lugar) {
  const cuenta = useCuentaId();
  const { data } = useQuery({ queryKey: ['comunidad', cuenta, 'promocionados', lugar], queryFn: () => listarPromocionados(lugar), staleTime: 60_000, retry: false });
  return (data || []).filter((p) => DE[p.autor.perfil]);
}

/** Dice que es un lugar pagado. */
export function EtiquetaPromocionado({ perfil }) {
  return <span className="cp-etiqueta" title="Paga por aparecer aquí"><Megaphone size={13} aria-hidden="true" /> {DE[perfil]?.palabra}</span>;
}

/**
 * El negocio que va después de la publicación `indice`: uno cada 6; con menos publicaciones, el primero queda al final. `que` es la
 * lista de tarjetas por intercalar.
 */
const CADA = 6;
export const trasPublicacion = (que, indice, total) =>
  ((indice + 1) % CADA === 0 ? que[(indice + 1) / CADA - 1] : indice === total - 1 && total < CADA ? que[0] : null) ?? null;

/** La portada del negocio; si no tiene o no carga, la de su tipo. */
export const portadaDe = (p) => (p.portadaUrl ? resolveMediaUrl(p.portadaUrl) : PORTADAS[p.autor.perfil]);

/** Tarjeta de un negocio promocionado: a los lados en escritorio y entre las publicaciones en el celular. */
export function NegocioPromocionado({ negocio }) {
  const { autor, comuna, lema } = negocio;
  const de = DE[autor.perfil];
  return (
    <section className="cp" aria-label={`${de.palabra}: ${autor.nombre}`}>
      <div className="cp-portada">
        <img src={portadaDe(negocio)} alt="" loading="lazy" referrerPolicy="no-referrer"
          onError={(e) => { if (!e.target.dataset.otra) { e.target.dataset.otra = '1'; e.target.src = PORTADAS[autor.perfil]; } }} />
        <EtiquetaPromocionado perfil={autor.perfil} />
      </div>
      <div className="cp-quien">
        <Cara autor={autor} tamano={46} />
        <span><b>{autor.nombre}</b><small>{comuna && <MapPin size={13} aria-hidden="true" />} {[de.rubro, comuna].filter(Boolean).join(', ')}</small></span>
      </div>
      {lema && <p>{lema}</p>}
      <Link className="vp-boton" to={de.a(autor)} aria-label={`${de.boton}: ${autor.nombre}`}>{de.boton}</Link>
    </section>
  );
}
