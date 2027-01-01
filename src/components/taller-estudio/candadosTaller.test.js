import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultAgendaConfig } from '../../data/agendaConfig';
import { consejoCitas } from '../../utils/consejosPerfil';
import { leerCupo } from '../../utils/cupos';
import { consejoTaller, seccionDelCampo, SECCIONES, textosSecciones } from '../../utils/estudioTaller';
import { leerPermisos, PERMISO_DE_VISTA, SE_ENTRA_IGUAL } from '../../utils/permisosTienda';
import { useConfirmarConCupo } from '../taller/useCitasTaller';
import { CupoCitas } from '../talleres/CupoCitas';
import { EditorContacto, EditorHorario } from './EditoresDatos';
import EstudioSecciones from '../tienda-estudio/EstudioSecciones';
import { EditorAviso, EditorDistingue, EditorFotos, EditorSobre } from './EditoresPerfil';

const cuenta = vi.hoisted(() => ({ permisos: [], conCupo: null }));
vi.mock('../../hooks/usePermisosCuenta', () => {
  const datos = () => leerPermisos({ sinRestricciones: false, planNombre: 'Gratis', permisos: cuenta.permisos });
  return {
    PERMISOS_CUENTA: ['permisos-cuenta'],
    usePermisosCuenta: () => ({ ...datos(), clave: 'talleres', conCupo: cuenta.conCupo, conCandado: (clave, accion) => ({ candado: !datos().permitido(clave), onClick: accion }) }),
    useContador: (clave) => leerCupo(datos().permiso(clave)),
  };
});
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({}) }));

const cerrar = (...claves) => { cuenta.permisos = claves.map((clave) => ({ clave, nombre: clave, permitido: false, valor: null, abreEn: [{ codigo: 'X', nombre: 'Medio' }] })); };
const contar = (clave, usados, maximo, renuevaEl = null) => { cuenta.permisos = [{ clave, nombre: clave, permitido: true, valor: String(maximo), usados, maximo, renuevaEl, abreEn: [] }]; };
const html = (nodo) => renderToString(h(QueryClientProvider, { client: new QueryClient() }, h(MemoryRouter, null, nodo))).replace(/<!-- -->/g, '');
const horario = { atiende24Horas: false, servicios24Horas: [], tieneHorarioNormal: null, horario: createDefaultAgendaConfig() };
const nada = () => {};

beforeEach(() => { cuenta.permisos = []; cuenta.conCupo = vi.fn(); });

describe('las tarjetas de Mi taller', () => {
  const tarjetas = () => html(h(EstudioSecciones, { secciones: SECCIONES.filter((s) => s.grupo === 'datos'), estados: {}, onAbrir: nada }));

  it('WhatsApp y citas llevan candado desde afuera, no recién al abrirlas', () => {
    cerrar('contacto.whatsapp', 'citas.max_mes');
    expect(tarjetas().match(/class="cnd"/g)).toHaveLength(2);
    cuenta.permisos = ['contacto.whatsapp', 'citas.max_mes'].map((clave) => ({ clave, nombre: clave, permitido: true, valor: 'SI', abreEn: [] }));
    expect(tarjetas()).not.toContain('class="cnd"');
  });
});

describe('WhatsApp y teléfono del taller', () => {
  const contacto = (valores) => html(h(EditorContacto, { valores: { telefono: '912345678', whatsapp: '', ...valores }, activo: true, conPlan: true, onCampos: nada }));

  it('con el plan que lo trae se escribe', () => {
    expect(contacto().match(/type="text"/g)).toHaveLength(2);
    expect(contacto()).toContain('Mi WhatsApp es el mismo número');
  });

  it('sin él, el WhatsApp lleva candado en vez del campo; el teléfono de la cuenta sigue abierto', () => {
    cerrar('contacto.whatsapp', 'contacto.telefono');
    const vista = contacto();
    expect(vista.match(/type="text"/g)).toHaveLength(1);
    expect(vista).toContain('Suscríbete al plan Medio');
    expect(vista).not.toContain('Mi WhatsApp es el mismo número');
    expect(vista).not.toContain('Quitar este número');
    expect(contacto({ whatsapp: '987654321' })).toContain('Quitar este número');
  });
});

describe('un contacto escrito en los textos', () => {
  it('el motivo sale junto al campo que hay que corregir', () => {
    const motivo = 'La presentación no puede incluir un número de teléfono.';
    const sobre = (error) => html(h(EditorSobre, { valores: { descripcion: 'Fono 912345678', anios: '5', garantia: '' }, garantias: [], onCampos: nada, error }));
    expect(sobre('')).not.toContain('role="alert"');
    const vista = sobre(motivo);
    expect(vista.indexOf(motivo)).toBeGreaterThan(vista.indexOf('</textarea>'));
    expect(vista.indexOf(motivo)).toBeLessThan(vista.indexOf('Años de experiencia'));
    expect(html(h(EditorDistingue, { valores: { atributos: [], equipamiento: [] }, vitrina: { atributosDisponibles: [], maximoAtributos: 3 }, equipos: [], onCampos: nada, error: motivo }))).toContain(motivo);
    expect(html(h(EditorHorario, { valores: { horario, reservas: false }, onCampos: nada, error: motivo }))).toContain(motivo);
    expect(['descripcion', 'equipamiento', 'servicios24Horas', 'otro'].map(seccionDelCampo)).toEqual(['sobre', 'distingue', 'horario', undefined]);
  });
});

describe('horario y citas del taller', () => {
  const editor = (reservas = false) => html(h(EditorHorario, { valores: { horario, reservas }, onCampos: nada }));

  it('con citas en línea define también la duración de cada hora', () => {
    expect(editor()).toContain('60 minutos');
    expect(editor()).toContain('role="switch"');
    expect(editor()).toContain('horas reservables');
  });

  it('sin ellas, los días y horas siguen libres y lo de reservar queda con candado', () => {
    cerrar('citas.max_mes');
    const vista = editor();
    expect(vista).toContain('Primer día de atención');
    expect(vista.match(/type="time"/g)).toHaveLength(2);
    ['60 minutos', 'role="switch"', 'reservables', 'Apagar las citas'].forEach((t) => expect(vista).not.toContain(t));
    expect(vista.match(/class="cnd"/g)).toHaveLength(2);
    expect(editor(true)).toContain('Apagar las citas en línea');
  });
});

describe('lo que se cuenta', () => {
  it('las citas dicen cuántas quedan, y sin ellas va el candado', () => {
    contar('citas.max_mes', 3, 20, '2027-01-01');
    expect(html(h(CupoCitas))).toContain('Te quedan 17 de 20 citas este mes');
    expect(html(h(CupoCitas))).not.toContain('Sumar 10 citas');
    contar('citas.max_mes', 20, 20, '2027-01-01');
    expect(html(h(CupoCitas))).toContain('Sumar 10 citas');
    cerrar('citas.max_mes');
    expect(html(h(CupoCitas))).toContain('Tu plan no recibe citas en línea');
  });

  it('las fotos dicen cuántas quedan donde se agregan', () => {
    contar('fotos.max', 10, 12);
    expect(html(h(EditorFotos, { taller: { photos: [] }, maximo: 12, onTaller: nada }))).toContain('Te quedan 2 de 12 fotos');
  });

  it('confirmar una cita pregunta antes; una que cambió de hora no usa otra', () => {
    let confirmar;
    html(h(function Prueba() { confirmar = useConfirmarConCupo(); return null; }));
    const seguir = vi.fn();
    confirmar({ id: 1 }, seguir);
    expect(cuenta.conCupo).toHaveBeenCalledWith('citas.max_mes', expect.objectContaining({ seguir }));
    expect(seguir).not.toHaveBeenCalled();
    confirmar({ id: 2, rescheduledFromId: 1 }, seguir);
    expect(seguir).toHaveBeenCalledTimes(1);
  });
});

it('el aviso y el banner cerrados llevan candado con su plan', () => {
  cerrar('pagina.color_aviso', 'pagina.banner');
  const vista = html(h(EditorAviso, { valores: { aviso: '' }, vitrina: { avisoPermitido: false, bannerPermitido: false }, onCampos: nada, onVitrina: nada }));
  expect(vista.match(/class="cnd"/g)).toHaveLength(2);
  expect(vista).not.toContain('<textarea');
});

it('Repuestín y los mosaicos no ofrecen lo que el plan no trae', () => {
  const falta = { estados: { servicios: 'listo', contacto: 'listo', direccion: 'listo', horario: 'falta' }, valores: {}, activo: true, conPlan: true, pendientes: 0 };
  expect(consejoTaller(falta).texto).toContain('agendar');
  expect(consejoTaller({ ...falta, conCitas: false }).texto).not.toContain('agendar');
  expect(consejoCitas({ conCitas: false }, true).destino).toBe('diagnostico');
  const situacion = { valores: { telefono: '912345678', whatsapp: '', horario, anios: '', atributos: [], aviso: '' }, taller: { services: [], photos: [] }, vitrina: {} };
  expect(textosSecciones(situacion).contacto).toBe('Sin WhatsApp');
  expect(textosSecciones({ ...situacion, conWhatsapp: false }).contacto).not.toBe('Sin WhatsApp');
});

it('«Citas del taller» lleva candado en los menús, pero se entra a terminar las aceptadas', () => {
  expect(PERMISO_DE_VISTA.citas_taller).toBe('citas.max_mes');
  expect(SE_ENTRA_IGUAL).toContain('citas_taller');
});
