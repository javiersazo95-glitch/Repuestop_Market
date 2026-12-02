import { afterEach, describe, expect, it, vi } from 'vitest';
import { detectarOrigen, origenParaRegistro, registrarOrigenVisita } from './origenVisita';

const host = 'repuestop.cl';

describe('de donde llega la visita', () => {
  it('manda lo que dice el enlace del anuncio', () => {
    expect(detectarOrigen({
      search: '?utm_source=TikTok&utm_medium=pagado&utm_campaign=patente-1',
      referrer: 'https://www.google.com/', host,
    })).toEqual({ origen: 'tiktok', via: 'enlace', medio: 'pagado', campana: 'patente-1' });
  });

  it('reconoce la marca de clic, la app y el sitio de procedencia', () => {
    expect(detectarOrigen({ search: '?ttclid=abc', host }).origen).toBe('tiktok');
    expect(detectarOrigen({ userAgent: 'Mozilla/5.0 musical_ly_2022 BytedanceWebview', host }).origen).toBe('tiktok');
    expect(detectarOrigen({ userAgent: 'Mozilla/5.0 Instagram 300.0', host }).origen).toBe('instagram');
    expect(detectarOrigen({ referrer: 'https://www.google.cl/', host })).toEqual({ origen: 'google', via: 'sitio' });
    expect(detectarOrigen({ referrer: 'https://l.facebook.com/l.php', host }).origen).toBe('facebook');
    expect(detectarOrigen({ referrer: 'https://foro.ejemplo.cl/x?q=1', host }).origen).toBe('foro.ejemplo.cl');
  });

  it('sin procedencia, o desde la misma web, es directo', () => {
    expect(detectarOrigen({ host })).toEqual({ origen: 'directo' });
    expect(detectarOrigen({ referrer: 'https://repuestop.cl/catalogo', host })).toEqual({ origen: 'directo' });
    expect(detectarOrigen({ referrer: 'no es una url', host })).toEqual({ origen: 'directo' });
  });

  it('no deja pasar texto libre de la direccion a los registros', () => {
    const { origen, campana } = detectarOrigen({
      search: `?utm_source=${encodeURIComponent('a b@c.cl\n<x>')}&utm_campaign=${'z'.repeat(90)}`, host,
    });
    expect(origen).toBe('abc.clx');
    expect(campana).toHaveLength(40);
  });
});

describe('registro de la visita', () => {
  afterEach(() => vi.unstubAllGlobals());

  const preparar = (search = '') => {
    const guardado = new Map();
    const location = { search, hostname: host };
    vi.stubGlobal('window', {
      location,
      navigator: { userAgent: '' },
      sessionStorage: { getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => guardado.set(k, v) },
    });
    vi.stubGlobal('document', { referrer: '' });
    const pedir = vi.fn(() => Promise.resolve());
    vi.stubGlobal('fetch', pedir);
    return { pedir, location };
  };

  it('avisa una sola vez por pestaña', () => {
    const { pedir } = preparar();
    registrarOrigenVisita();
    registrarOrigenVisita();
    expect(pedir).toHaveBeenCalledTimes(1);
    expect(pedir.mock.calls[0][0]).toMatch(/\/config\/version\?visita_origen=directo$/);
  });

  it('vuelve a avisar si despues entra por un anuncio, y no lo repite al recargar', () => {
    const { pedir, location } = preparar();
    registrarOrigenVisita();
    location.search = '?utm_source=tiktok&utm_campaign=patente-1';
    registrarOrigenVisita();
    registrarOrigenVisita();
    expect(pedir).toHaveBeenCalledTimes(2);
    expect(pedir.mock.calls[1][0]).toContain('visita_origen=tiktok&visita_via=enlace&visita_campana=patente-1');
  });

  it('guarda el origen completo para anotarlo cuando la tienda o el taller se registra', () => {
    preparar('?utm_source=tiktok&utm_medium=pagado&utm_campaign=tiendas-dic');
    registrarOrigenVisita();
    expect(origenParaRegistro()).toEqual({
      visitaOrigen: 'tiktok', visitaMedio: 'pagado', visitaCampana: 'tiendas-dic',
    });
  });

  it('una visita directa tambien se anota, sin medio ni campaña', () => {
    preparar();
    registrarOrigenVisita();
    expect(origenParaRegistro()).toEqual({ visitaOrigen: 'directo' });
  });

  it('el origen del anuncio sigue valiendo si despues navega por el sitio sin marca', () => {
    const { location } = preparar('?utm_source=tiktok&utm_campaign=talleres');
    registrarOrigenVisita();
    location.search = '';
    registrarOrigenVisita();
    expect(origenParaRegistro()).toEqual({ visitaOrigen: 'tiktok', visitaCampana: 'talleres' });
  });

  it('sin origen medido el registro va sin esos campos, y un fallo del navegador no lo rompe', () => {
    preparar();
    expect(origenParaRegistro()).toEqual({});
    vi.stubGlobal('window', { get sessionStorage() { throw new Error('bloqueado'); } });
    expect(origenParaRegistro()).toEqual({});
  });

  it('si no se puede guardar, la pagina sigue sin error', () => {
    vi.stubGlobal('window', { get sessionStorage() { throw new Error('bloqueado'); } });
    expect(() => registrarOrigenVisita()).not.toThrow();
  });
});
