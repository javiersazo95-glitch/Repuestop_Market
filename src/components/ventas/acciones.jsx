import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import ConfirmDialog from '../ConfirmDialog';
import { cambiarEstadoVenta, eliminarVenta } from '../../services/ventasApi';
import { Aviso, Confeti } from '../vista';
import { useRefrescarVentas } from './comun';

const PREGUNTAS = {
  VENDIDO: { titulo: '¿Lo vendiste?', texto: 'El aviso queda como vendido y deja de recibir mensajes y ofertas. Esto no se puede deshacer.', si: 'Sí, lo vendí', tono: 'success' },
  ELIMINAR: { titulo: '¿Eliminar este aviso?', texto: 'Dejará de verse para todos. Tu auto sigue en el Garage.', si: 'Sí, eliminar', tono: 'danger' },
};

/** Pausar, reactivar, marcar vendido o eliminar mis avisos. `hacer(ventaId, 'PAUSADO')`; vendido y eliminar preguntan antes. `Pregunta`: otra ventana con las mismas propiedades. */
export function useAccionesAviso({ alEliminar, Pregunta = ConfirmDialog } = {}) {
  const refrescar = useRefrescarVentas();
  const [pregunta, setPregunta] = useState(null);
  const [fiesta, setFiesta] = useState(null);
  const { mutate, isPending, variables, error } = useMutation({
    mutationFn: ({ id, accion }) => (accion === 'ELIMINAR' ? eliminarVenta(id) : cambiarEstadoVenta(id, accion)),
    onSuccess: async (_, { id, accion }) => {
      setPregunta(null);
      if (accion === 'VENDIDO') setFiesta(`vendido-${id}`);
      if (accion === 'ELIMINAR') alEliminar?.();
      await refrescar();
    },
  });
  const p = pregunta && PREGUNTAS[pregunta.accion];
  return {
    ocupado: isPending ? variables.id : null,
    hacer: (id, accion) => (PREGUNTAS[accion] ? setPregunta({ id, accion }) : mutate({ id, accion })),
    dialogo: (
      <>
        <Confeti clave={fiesta} />
        {error && !pregunta && <Aviso tono="rojo" titulo="No pudimos cambiar el aviso">{error.message}</Aviso>}
        {p && <Pregunta isOpen title={p.titulo} message={p.texto} confirmLabel={p.si} cancelLabel="Volver" tone={p.tono} isBusy={isPending} error={error?.message} onCancel={() => setPregunta(null)} onConfirm={() => mutate(pregunta)} />}
      </>
    ),
  };
}
