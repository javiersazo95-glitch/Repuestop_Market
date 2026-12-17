import React from 'react';
import { Menu } from 'lucide-react';

/** «Más» en la barra de arriba de la cuenta, en el celular: abre el menú con todas las secciones. */
export default function BotonMas({ abierto, avisos = 0, onAbrir }) {
  return (
    <button type="button" className="profile-mobile-mas" aria-label={avisos > 0 ? `Más, ${avisos} preguntas de disponibilidad nuevas` : 'Más'} aria-expanded={abierto} aria-controls="profile-more-sheet" onClick={onAbrir}>
      <Menu size={24} aria-hidden="true" />{avisos > 0 && <em className="inq-tab-count" aria-hidden="true">{avisos > 99 ? '99+' : avisos}</em>}
    </button>
  );
}
