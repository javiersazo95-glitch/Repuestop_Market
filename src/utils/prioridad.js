/** «Los más nuevos», con los que pagaron en la Tiendita por ir primero arriba. `de` saca el encargo o la falla de cada fila. */
export const recientesConPrioridad = (de = (x) => x) => (a, b) => {
  const x = de(a);
  const y = de(b);
  return Number(Boolean(y.prioritario || y.prioritaria)) - Number(Boolean(x.prioritario || x.prioritaria)) || new Date(y.createdAt) - new Date(x.createdAt);
};
