import React from 'react';
import { PALABRAS } from '../../data/guiasPerfil';
import { RepuestinAvatar } from '../assistant/AssistantBits';
import HojaVista from './HojaVista';

/** «¿Qué es esto?»: para qué sirve la vista, sus pasos y qué significan sus palabras. */
export default function GuiaVista({ guia, onCerrar }) {
  const palabras = (guia.palabras || []).map((id) => PALABRAS[id]).filter(Boolean);
  return (
    <HojaVista titulo={guia.nombre} icono={<RepuestinAvatar size={46} />} onCerrar={onCerrar} pie={<button type="button" className="vp-boton" onClick={onCerrar}>Entendido</button>}>
      <p className="vp-hoja-para">{guia.para}</p>
      {guia.pasos?.length > 0 && (
        <>
          <h4>Cómo se usa</h4>
          <ol className="vp-pasos">{guia.pasos.map((paso) => <li key={paso}>{paso}</li>)}</ol>
        </>
      )}
      {palabras.length > 0 && (
        <>
          <h4>Palabras que vas a ver</h4>
          <dl className="vp-palabras">{palabras.map(([palabra, significa]) => <div key={palabra}><dt>{palabra}</dt><dd>{significa}</dd></div>)}</dl>
        </>
      )}
    </HojaVista>
  );
}
