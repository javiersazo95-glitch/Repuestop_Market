// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { useAbrirVisita, useVisitaVenta } from './useVisitaVenta';

const leer = vi.hoisted(() => vi.fn());
vi.mock('../services/ventasApi', () => ({ informeDeVenta: leer }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 1 } }) }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

it('mirar el Garage de un aviso lo lee una sola vez, aunque se refresquen las ventas o se baje su informe', async () => {
  leer.mockResolvedValue({ acceso: true, ficha: { id: 9 } });
  let abrir;
  const Visita = () => { abrir = useAbrirVisita(); return String(Boolean(useVisitaVenta(4).data?.ficha)); };
  const cliente = new QueryClient();
  const nodo = document.createElement('div');
  await act(async () => createRoot(nodo).render(h(QueryClientProvider, { client: cliente }, h(Visita))));
  await vi.waitFor(() => expect(leer).toHaveBeenCalledTimes(1));
  await act(async () => { await cliente.invalidateQueries({ queryKey: ['ventas'] }); window.dispatchEvent(new Event('online')); await abrir(4); });
  expect(leer).toHaveBeenCalledTimes(1);
  // Cerrado no se guarda: al volver a pedirlo se pregunta de nuevo.
  leer.mockResolvedValue({ acceso: false, ficha: null });
  await abrir(5);
  await abrir(5);
  expect(leer).toHaveBeenCalledTimes(3);
});
