import React from 'react';
import { BadgeCheck, Building2, CalendarDays, Fuel, Gauge, HandCoins, Heart, HeartPulse, MapPin, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { vehicleSalePath } from '../../routes/paths';
import { selloSalud } from '../../utils/automotora';
import { TONO } from '../../utils/garage/base';
import { kmTexto, precioAvisoTexto, precioTexto } from '../../utils/ventas';
import FotoAuto from '../garage/FotoAuto';
import { Estado, useInclinar } from '../vista';
import { EstadoAviso, SelloPrecio, mayuscula, useFavorito } from './comun';

export function Corazon({ venta, className = '' }) {
  const [marcado, alternar] = useFavorito(venta);
  return (
    <button type="button" className={`ve-corazon ${marcado ? 'is-puesto' : ''} ${className}`} aria-pressed={marcado} aria-label={marcado ? `Quitar ${venta.titulo} de guardados` : `Guardar ${venta.titulo}`} onClick={alternar}>
      <Heart size={21} fill={marcado ? 'currentColor' : 'none'} aria-hidden="true" />
    </button>
  );
}

/** Un auto a la venta. `conEstado` muestra si está publicado, pausado o vendido; `children` son los botones de su dueño. */
export default function TarjetaVehiculo({ venta, conEstado, orden = 0, children }) {
  const inclinar = useInclinar(3);
  const automotora = venta.vendedorTipo === 'AUTOMOTORA';
  const bajo = venta.precio != null && venta.precioAnterior > venta.precio;
  const salud = selloSalud(venta.sello?.salud ?? null);
  const datos = [[CalendarDays, venta.anio], [Gauge, kmTexto(venta.km)], [Fuel, mayuscula(venta.combustible)], [MapPin, venta.comuna]].filter(([, texto]) => texto);
  return (
    <article className={`ve-tarjeta ${automotora ? 'is-automotora' : ''} ${venta.estado === 'VENDIDO' ? 'is-vendido' : ''}`} style={{ '--i': Math.min(orden, 11) }} {...inclinar}>
      <div className="ve-tarjeta-foto">
        <FotoAuto auto={venta} cubrir={!venta.imagenGenerica} />
        <span className="ve-tipo">{automotora ? <Building2 size={15} aria-hidden="true" /> : <UserRound size={15} aria-hidden="true" />}{automotora ? 'Automotora' : 'Particular'}</span>
        {!venta.propio && <Corazon venta={venta} />}
        {venta.imagenGenerica && <small className="ve-referencial">Foto de referencia</small>}
      </div>
      <div className="ve-tarjeta-cuerpo">
        <h3><Link to={vehicleSalePath(venta.id)}>{venta.titulo}</Link></h3>
        {automotora && <p className="ve-de"><BadgeCheck size={16} aria-hidden="true" /> {venta.vendedor.nombre}</p>}
        <ul className="ve-datos">{datos.map(([Icono, texto]) => <li key={texto}><Icono size={15} aria-hidden="true" /> {texto}</li>)}</ul>
        <div className="ve-precio">
          <strong>{precioAvisoTexto(venta.precio)}</strong>
          {bajo && <s>{precioTexto(venta.precioAnterior)}</s>}
        </div>
        <div className="ve-sellos">
          {conEstado && <EstadoAviso estado={venta.estado} />}
          <SelloPrecio posicion={venta.sello?.posicion} />
          {salud && <Estado tono={TONO[salud.tone]} icono={HeartPulse}>Salud: {salud.label.toLowerCase()}</Estado>}
          {venta.modalidad === 'OFERTAS' && venta.precio != null && <Estado tono="morado" icono={HandCoins}>Recibe ofertas</Estado>}
        </div>
        {children && <div className="ve-tarjeta-acciones">{children}</div>}
      </div>
    </article>
  );
}
