import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { abrirChatDeVenta, enviarMensajeDeVenta, leerChatDeVenta } from '../../services/ventasApi';
import { useNormas, useYo } from './comun';

/** Una conversación por un auto: con `id` la retoma, con `ventaId` la abre. Se refresca cada 8 segundos solo mientras está a la vista. */
export default function useConversacion({ id: idInicial, ventaId }) {
  const cliente = useQueryClient();
  const { data: yo, isError: sinYo } = useYo();
  const { conNormas, hojaNormas } = useNormas();
  const [texto, setTexto] = useState('');
  const abierta = useQuery({ queryKey: ['ventas', 'abrir-chat', ventaId], queryFn: () => abrirChatDeVenta(Number(ventaId)), enabled: idInicial == null && (sinYo || Boolean(yo?.normasAceptadas)), staleTime: Infinity, gcTime: 0 });
  const id = idInicial ?? abierta.data?.chat.id;
  const clave = ['ventas', 'chat', Number(id)];
  const chat = useQuery({ queryKey: clave, queryFn: () => leerChatDeVenta(Number(id)), enabled: id != null, initialData: idInicial == null ? abierta.data : undefined, refetchInterval: 8000 });
  const d = chat.data;
  const cuantos = d?.mensajes.length ?? 0;

  // Leerla la deja al día: los contadores se vuelven a pedir.
  useEffect(() => {
    if (!d) return;
    cliente.invalidateQueries({ queryKey: ['ventas', 'chats'] });
    cliente.invalidateQueries({ queryKey: ['automotora', 'estado'] });
  }, [cuantos, Boolean(d)]); // eslint-disable-line react-hooks/exhaustive-deps

  const envio = useMutation({
    mutationFn: (mensaje) => enviarMensajeDeVenta(Number(id), mensaje),
    onSuccess: (creado) => { setTexto(''); cliente.setQueryData(clave, (antes) => antes && { ...antes, mensajes: [...antes.mensajes.filter((m) => m.id !== creado.id), creado] }); },
  });
  return {
    id, d, cuantos, texto, setTexto, conNormas, hojaNormas,
    yo, faltanNormas: idInicial == null && yo && !yo.normasAceptadas,
    fallo: abierta.error || (!d && chat.error) || null,
    refrescar: () => (abierta.isError ? abierta.refetch() : chat.refetch()),
    mandar: (event) => { event?.preventDefault(); if (texto.trim() && !envio.isPending) conNormas(() => envio.mutate(texto.trim())); },
    enviando: envio.isPending, error: envio.error,
  };
}
