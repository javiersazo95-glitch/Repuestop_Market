import React from 'react';
import { FiltroOpciones } from '../vista';

/** Filtro de varias opciones con su cuenta. Lo elegido sigue a la vista aunque ya no tenga resultados. */
export default function Casillas({ titulo, valores, elegidas, onCambio }) {
  const opciones = [...valores.map(({ value, label = value, count }) => ({ id: value, texto: `${label} (${count})` })),
    ...elegidas.filter((id) => !valores.some(({ value }) => value === id)).map((id) => ({ id, texto: id }))];
  return <FiltroOpciones titulo={titulo} opciones={opciones} elegidas={elegidas} onElegir={(id) => onCambio(elegidas.includes(id) ? elegidas.filter((x) => x !== id) : [...elegidas, id])} />;
}
