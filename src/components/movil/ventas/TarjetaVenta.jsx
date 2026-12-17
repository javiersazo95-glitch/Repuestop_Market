import React from 'react';
import { Link } from 'react-router-dom';
import { vehicleSalePath } from '../../../routes/paths';
import { kmTexto, precioAvisoTexto, precioTexto } from '../../../utils/ventas';
import FotoAuto from '../../garage/FotoAuto';
import { mayuscula, useFavorito } from '../../ventas/comun';
import { Boton, Estado, Ico, Txt } from '../ui';
import { BuenPrecio, SelloPrecio } from './piezas';

export const ESTADO_AVISO = { ACTIVO: ['Publicado', 'green'], PAUSADO: ['Pausado', 'amber'], VENDIDO: ['Vendido', 'neutral'] };

function Corazon({ venta }) {
  const [marcado, alternar] = useFavorito(venta);
  return <button type="button" className="av-corazon" aria-pressed={marcado} aria-label={marcado ? `Quitar ${venta.titulo} de favoritos` : `Guardar ${venta.titulo} en favoritos`} onClick={alternar}><Ico n={marcado ? 'heart' : 'heart-outline'} s={20} /></button>;
}
const Dato = ({ icono, children }) => <span className="av-dato"><Ico n={icono} s={16} /><Txt v="caption" c="muted" l={1}>{children}</Txt></span>;

/**
 * Un vehículo a la venta (`TarjetaVentaVehiculo` de la app). `mio`: { onEditar, onEstado(estado), ocupado } suma, para su dueño, en qué está el
 * aviso y los botones para editarlo, pausarlo o reactivarlo.
 */
export default function TarjetaVenta({ venta: v, mio }) {
  const automotora = v.vendedorTipo === 'AUTOMOTORA';
  const bajo = v.precio != null && v.precioAnterior > v.precio;
  const detalle = [mayuscula(v.carroceria), mayuscula(v.color)].filter(Boolean).join('  ·  ');
  const km = kmTexto(v.km);
  const [estado, tono] = ESTADO_AVISO[v.estado] || ESTADO_AVISO.ACTIVO;
  return (
    <article className="ap-carta av-venta">
      <div className="av-venta-arriba">
        <div className="av-venta-foto">
          <FotoAuto auto={v} cubrir={Boolean(v.imagenUrl) && !v.imagenGenerica} />
          <span className={`av-tipo ${automotora ? 'es-automotora' : ''}`}><Ico n={automotora ? 'm:storefront-outline' : 'm:account-outline'} s={12} /><Txt v="overline" w={700}>{automotora ? 'Automotora' : 'Particular'}</Txt></span>
          {v.imagenGenerica && <Txt v="overline" c="muted" className="av-referencial">Referencial</Txt>}
        </div>
        <div className="av-venta-datos">
          <div className="av-venta-titulo"><Txt v="strong" as="h3" l={2} className="av-marino"><Link to={vehicleSalePath(v.id)}>{v.titulo}</Link></Txt>{!v.propio && <Corazon key={v.favorito} venta={v} />}</div>
          {automotora ? <span className="av-dato es-automotora"><Ico n="m:check-decagram" s={16} /><Txt v="label" c="primary" l={1}>{v.vendedor.nombre}</Txt></span> : detalle && <Txt v="caption" c="muted" l={1}>{detalle}</Txt>}
          <div className="av-datos">{v.anio && <Dato icono="m:calendar-blank-outline">{v.anio}</Dato>}{km && <Dato icono="m:speedometer">{km}</Dato>}{v.combustible && <Dato icono="m:gas-station-outline">{v.combustible}</Dato>}</div>
          {v.comuna && <Dato icono="m:map-marker-outline">{v.comuna}</Dato>}
          {v.impulsado && <Estado chico tono="blue" icono="star">Destacado</Estado>}
        </div>
      </div>
      <div className="av-venta-pie">
        <div>
          <div className="av-precio"><Txt v="price" className="av-marino">{precioAvisoTexto(v.precio)}</Txt><BuenPrecio posicion={v.sello?.posicion} />{bajo && <Txt v="label" c="subtle" as="s">{precioTexto(v.precioAnterior)}</Txt>}</div>
          {(v.sello?.posicion || v.modalidad === 'OFERTAS') && <div className="av-sellos"><SelloPrecio posicion={v.sello?.posicion} />{v.modalidad === 'OFERTAS' && <Estado chico tono="blue" icono="pricetag-outline">Recibe ofertas</Estado>}</div>}
        </div>
        <Boton alto="sm" to={vehicleSalePath(v.id)} className="av-ver" aria-label={`Ver detalle de ${v.titulo}`}>Ver detalle <Ico n="chevron-forward" s={16} /></Boton>
      </div>
      {mio && (
        <div className="av-venta-mio">
          <Estado chico tono={tono}>{estado}</Estado>
          {v.estado !== 'VENDIDO' && <Boton tipo="borde" alto="sm" onClick={mio.onEditar}>Editar</Boton>}
          {v.estado === 'ACTIVO' && <Boton tipo="plano" alto="sm" cargando={mio.ocupado} onClick={() => mio.onEstado('PAUSADO')}>Pausar</Boton>}
          {v.estado === 'PAUSADO' && <Boton tipo="plano" alto="sm" cargando={mio.ocupado} onClick={() => mio.onEstado('ACTIVO')}>Reactivar</Boton>}
        </div>
      )}
    </article>
  );
}
