// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, it, vi } from 'vitest';
import AppointmentDetailDialog from '../talleres/AppointmentDetailDialog';

const falso = vi.hoisted(() => ({ registrar: vi.fn(), permitido: false }));
vi.mock('../../services/talleresStorage', async (original) => ({ ...(await original()), registerAppointmentResult: falso.registrar }));
vi.mock('../../hooks/usePermisosCuenta', () => ({ usePermisosCuenta: () => ({ permitido: () => falso.permitido }) }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const cita = { id: '7', status: 'accepted', stage: 'DIAGNOSTICO', date: '2026-12-01', time: '10:00', customerName: 'Ana Soto', vehicleModel: 'Toyota Yaris', resultPending: true, parts: [] };
const pintar = async (extra) => {
  const raiz = createRoot(document.body.appendChild(document.createElement('div')));
  const cliente = new QueryClient({ defaultOptions: { queries: { enabled: false } } });
  await act(async () => raiz.render(h(QueryClientProvider, { client: cliente }, h(MemoryRouter, null, h(AppointmentDetailDialog, { appointment: { ...cita, ...extra }, viewer: 'provider', ahora: new Date('2026-12-02T12:00:00'), onClose: () => {} })))));
};
const boton = (nombre) => [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') || b.textContent).trim().startsWith(nombre));
const tocar = (nombre) => act(async () => boton(nombre).click());

beforeEach(() => { document.body.innerHTML = ''; localStorage.clear(); falso.registrar.mockReset().mockResolvedValue(); falso.permitido = false; });

it('sin la mesa en su plan, el taller termina la cita aceptada desde «Citas del taller»', async () => {
  await pintar();
  await tocar('Registrar el trabajo');
  expect(boton('Terminar el trabajo').disabled).toBe(true);
  await act(async () => {
    const area = document.querySelector('textarea');
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(area, 'Cambiamos las pastillas delanteras');
    area.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(async () => document.querySelectorAll('.mt-nota button, .mt-nota input')[4].click());
  await tocar('Terminar el trabajo');
  expect(falso.registrar).toHaveBeenCalledWith('7', expect.objectContaining({ outcome: 'REALIZADA', mode: 'RESUELTO', detail: 'Cambiamos las pastillas delanteras', customerRating: 5 }));
  expect(boton('Terminar el trabajo')).toBeUndefined();
});

it('con la mesa en su plan, o con el trabajo ya empezado, se sigue en ella', async () => {
  await pintar({ progress: { fases: [] } });
  expect(boton('Registrar el trabajo')).toBeUndefined();
  expect(document.querySelector('a[href="/taller/citas/7"]')).not.toBeNull();
  document.body.innerHTML = '';
  falso.permitido = true;
  await pintar();
  expect(document.querySelector('a[href="/taller/citas/7"]')).not.toBeNull();
});
