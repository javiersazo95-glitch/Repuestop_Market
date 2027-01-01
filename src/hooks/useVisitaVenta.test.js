// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { useAbrirVisita, useVisitaVenta } from './useVisitaVenta';

const leer = vi.hoisted(() => vi.fn());
const consultas = vi.hoisted(() => ({ seCuentan: false, sabido: true }));
vi.mock('./useConsultaGarage', () => ({ default: () => consultas }));
vi.mock('../services/ventasApi', () => ({ informeDeVenta: leer }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 1 } }) }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

it('mirar el Garage de un aviso lo lee una sola vez, aunque se refresquen las ventas o se baje su informe', async () => {
  leer.mockResolvedValue({ acceso: true, ficha: { id: 9 } });
  let abrir;
  const Visita = () => { abrir = useAbrirVisita(); return String(Boolean(useVisitaVenta(4, { isPending: false }).data?.ficha)); };
  const cliente = new QueryClient();
  const nodo = document.createElement('div');
  await act(async () => createRoot(nodo).render(h(MemoryRouter, null, h(QueryClientProvider, { client: cliente }, h(Visita)))));
  await vi.waitFor(() => expect(leer).toHaveBeenCalledTimes(1));
  await act(async () => { await cliente.invalidateQueries({ queryKey: ['ventas'] }); window.dispatchEvent(new Event('online')); await abrir(4); });
  expect(leer).toHaveBeenCalledTimes(1);
  // Cerrado no se guarda: al volver a pedirlo se pregunta de nuevo.
  leer.mockResolvedValue({ acceso: false, ficha: null });
  await abrir(5);
  await abrir(5);
  expect(leer).toHaveBeenCalledTimes(3);
});

it('a una automotora se le avisa antes de gastarle una consulta; el que ya vio este mes se abre directo', async () => {
  Object.assign(consultas, { seCuentan: true });
  leer.mockClear();
  leer.mockResolvedValue({ acceso: true, ficha: { id: 9 } });
  let visita;
  const Visita = ({ id, venta }) => { visita = useVisitaVenta(id, venta); return null; };
  const ver = async (props) => act(async () => createRoot(document.createElement('div')).render(h(MemoryRouter, null, h(QueryClientProvider, { client: new QueryClient() }, h(Visita, props)))));
  await ver({ id: 4, venta: { isPending: false, data: { garageDescuenta: true } } });
  expect(visita.porAvisar).toBe(true);
  expect(leer).not.toHaveBeenCalled();
  await act(async () => visita.abrir());
  await vi.waitFor(() => expect(leer).toHaveBeenCalledTimes(1));
  await ver({ id: 5, venta: { isPending: false, data: { garageDescuenta: false } } });
  await vi.waitFor(() => expect(leer).toHaveBeenCalledTimes(2));
  expect(visita.porAvisar).toBe(false);
});
