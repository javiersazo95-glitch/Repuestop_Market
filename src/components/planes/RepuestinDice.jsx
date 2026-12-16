import React from 'react';
import { RepuestinAvatar } from '../assistant/AssistantBits';

/** Repuestín con su globo. Al cambiar el texto, el globo vuelve a aparecer. `anuncia`: lo lee el lector de pantalla al cambiar. */
export default function RepuestinDice({ texto, size = 104, anuncia = false, className = '', children }) {
  return (
    <div className={`pl-dice ${className}`.trim()}>
      <span className="pl-cara"><RepuestinAvatar size={size} /></span>
      <div className="pl-globo">
        <small>Repuestín</small>
        <div role={anuncia ? 'status' : undefined}><p key={texto}>{texto}</p></div>
        {children}
      </div>
    </div>
  );
}
