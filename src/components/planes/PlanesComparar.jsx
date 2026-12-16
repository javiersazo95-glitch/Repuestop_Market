import React from 'react';
import { Check, ChevronDown, Minus } from 'lucide-react';

/** Las mismas filas para los tres planes, para compararlos de un vistazo. */
export default function PlanesComparar({ planes, vista }) {
  const columnas = planes.map((p) => vista.incluye(p.beneficios));
  return (
    <details className="pl-comparar">
      <summary>Comparar los planes punto por punto <ChevronDown size={20} aria-hidden="true" /></summary>
      <table>
        <thead>
          <tr><th scope="col"><span className="pl-oculto">Beneficio</span></th>{planes.map((p) => <th key={p.codigo} scope="col">{p.nombre}</th>)}</tr>
        </thead>
        <tbody>
          {vista.filas.map((fila, i) => (
            <tr key={fila}>
              <th scope="row">{fila}</th>
              {columnas.map((valores, j) => (
                <td key={planes[j].codigo}>
                  {valores[i] === null && <><Minus size={18} aria-hidden="true" /><span className="pl-oculto">No incluido</span></>}
                  {valores[i] === true && <><Check size={20} strokeWidth={3} aria-hidden="true" /><span className="pl-oculto">Incluido</span></>}
                  {typeof valores[i] === 'string' && valores[i]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
