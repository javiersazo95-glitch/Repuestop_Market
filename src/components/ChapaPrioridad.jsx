import React from 'react';
import { Flame } from 'lucide-react';
import '../styles/chapa-prioridad.css';

/** El encargo o la falla que pagó en la Tiendita por ir primero: se dice, para que se entienda por qué va arriba. */
export default function ChapaPrioridad({ texto = 'Prioritario' }) {
  return <span className="chapa-prioridad"><Flame size={12} aria-hidden="true" /> {texto}</span>;
}
