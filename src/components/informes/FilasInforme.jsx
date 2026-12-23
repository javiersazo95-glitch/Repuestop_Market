import React from 'react';
import { AlertCircle, CheckCircle2, ChevronDown, HelpCircle } from 'lucide-react';
import { fechaInforme } from '../../utils/informes';
import FotoAuto from '../garage/FotoAuto';
import '../../styles/informes.css';

const TONO = { ALERTA: ['rojo', AlertCircle, 'Por revisar'], OK: ['verde', CheckCircle2, 'En orden'], SIN_DATO: ['gris', HelpCircle, 'Sin información'] };

/** Un dato del informe. Si trae detalle (cada multa, cada revisión), se abre al tocarlo. */
function Fila({ fila }) {
  const [color, Icono, dice] = TONO[fila.tono] || TONO.SIN_DATO;
  const cabeza = <><Icono size={22} role="img" aria-label={dice} /><span><strong>{fila.titulo}</strong>{fila.detalle && <small>{fila.detalle}</small>}</span></>;
  if (!fila.items?.length) return <li className={`inf-fila is-${color}`}><div>{cabeza}</div></li>;
  return (
    <li className={`inf-fila is-${color}`}>
      <details>
        <summary>{cabeza}<ChevronDown size={18} aria-hidden="true" /></summary>
        <ul>{fila.items.map((texto, i) => <li key={`${i}-${texto}`}>{texto}</li>)}</ul>
        {fila.consultadoAt && <small>Consultado el {fechaInforme(fila.consultadoAt)}</small>}
      </details>
    </li>
  );
}

export default function FilasInforme({ filas }) {
  return <ul className="inf-filas">{filas.map((f) => <Fila key={f.seccion} fila={f} />)}</ul>;
}

/** La imagen ilustrativa del auto, igual en la lista, la hoja y el informe. */
export const AutoInforme = ({ imagenUrl, grande }) => <span className={`inf-auto ${grande ? 'is-grande' : ''}`}><FotoAuto auto={{ imagenUrl }} alt="" perezosa={false} /></span>;
