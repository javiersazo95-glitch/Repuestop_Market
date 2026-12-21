import React from 'react';
import { CalendarClock, FileText, Package, PackageCheck, PackageSearch, Wrench } from 'lucide-react';
import { resolveMediaUrl } from '../../services/api';
import { dinero } from '../../utils/encargos';
import { Estado, FotoVista } from '../vista';

export const ICONO = { cita: CalendarClock, compra: Package, documento: FileText, mantencion: Wrench, encargo: PackageSearch };

/** El cuadrito de color con que cada tipo marca el mes. */
export const Marca = ({ tipo, tam = 11 }) => { const Icono = ICONO[tipo]; return <i className={`ca-marca es-${tipo}`}><Icono size={tam} strokeWidth={2.6} aria-hidden="true" /></i>; };

/** Una cosa del día en la línea de tiempo: a la izquierda la hora y su color, a la derecha qué es, cómo va y qué se puede hacer. */
export default function Evento({ evento, children }) {
  const { tipo, clase, hora, titulo, detalle, tiendas, frase, estado, tono, foto, total, apagado } = evento;
  const Icono = clase === 'recibida' ? PackageCheck : ICONO[tipo];
  const que = { pedido: 'Hiciste esta compra', recibida: 'Recibiste esta compra' }[clase];
  return (
    <li className={`ca-evento es-${tipo} ${apagado ? 'es-apagado' : ''}`}>
      <div className="ca-evento-hora"><i><Icono size={18} aria-hidden="true" /></i>{hora && <time>{hora}</time>}</div>
      <div className="ca-evento-caja">
        <div className="ca-evento-fila">
          {tipo === 'compra' && <span className="ca-evento-foto"><FotoVista src={resolveMediaUrl(foto)} /></span>}
          <div className="ca-evento-texto">
            {que && <small>{que}</small>}
            <h4>{titulo}</h4>
            {(detalle || tiendas) && <p>{detalle || tiendas}</p>}
            {frase && <p>{frase}</p>}
          </div>
          <div className="ca-evento-lado"><Estado tono={tono}>{estado}</Estado>{total > 0 && <strong>{dinero(total)}</strong>}</div>
        </div>
        {children && <div className="ca-evento-acciones">{children}</div>}
      </div>
    </li>
  );
}
