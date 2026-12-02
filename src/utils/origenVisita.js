/**
 * De donde llega cada visita, para saber cuanto trae cada publicidad (el anuncio de TikTok del
 * 28-nov solo se pudo estimar por horario). Viaja como parametros de una unica llamada publica por
 * pestaña y queda en los registros del servidor: sin cookies, sin servicios externos, sin datos de
 * la persona y sin base de datos. La revision diaria lo cuenta.
 *
 * Para medir un anuncio, su enlace lleva `?utm_source=tiktok&utm_medium=pagado&utm_campaign=nombre`.
 */
import { API_BASE_URL } from '../services/apiBaseUrl';

const CLAVE = 'repuestop.origen-visita';
// Lo mismo, completo, para anotarlo en el registro de una tienda o un taller (I14).
const CLAVE_DATOS = 'repuestop.origen-visita-datos';

// Marcas que agregan las plataformas al enlace de sus anuncios.
const CLICS = [['ttclid', 'tiktok'], ['fbclid', 'facebook'], ['gclid', 'google'], ['igshid', 'instagram']];
// Navegador interno de la red social: suele no mandar de que pagina viene.
const APPS = [
  [/musical_ly|BytedanceWebview|trill_/i, 'tiktok'],
  [/Instagram/i, 'instagram'],
  [/FBAN|FBAV|FB_IAB/i, 'facebook'],
];
const SITIOS = [
  [/(^|\.)tiktok\.com$/, 'tiktok'],
  [/(^|\.)instagram\.com$/, 'instagram'],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, 'facebook'],
  [/(^|\.)google\.[a-z.]+$/, 'google'],
  [/(^|\.)bing\.com$/, 'bing'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'],
  [/(^|\.)(wa\.me|whatsapp\.com)$/, 'whatsapp'],
];

// Solo letras, numeros, punto y guiones: lo escrito en la direccion termina en un registro.
const limpiar = (valor) => String(valor ?? '').toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 40);

export function detectarOrigen({ search = '', referrer = '', userAgent = '', host = '' }) {
  const params = new URLSearchParams(search);
  const marcado = limpiar(params.get('utm_source'));
  if (marcado) {
    return {
      origen: marcado,
      via: 'enlace',
      medio: limpiar(params.get('utm_medium')),
      campana: limpiar(params.get('utm_campaign')),
    };
  }
  const clic = CLICS.find(([parametro]) => params.has(parametro));
  if (clic) return { origen: clic[1], via: 'clic' };
  const app = APPS.find(([patron]) => patron.test(userAgent));
  if (app) return { origen: app[1], via: 'app' };

  let desde = '';
  try {
    desde = new URL(referrer).hostname.toLowerCase();
  } catch {
    // Sin pagina de procedencia (o ilegible): cuenta como directo.
  }
  if (desde && desde !== host) {
    const sitio = SITIOS.find(([patron]) => patron.test(desde));
    return { origen: sitio ? sitio[1] : limpiar(desde), via: 'sitio' };
  }
  return { origen: 'directo' };
}

/** Registra el origen una vez por pestaña; vuelve a hacerlo solo si entra por otro enlace marcado. */
export function registrarOrigenVisita() {
  try {
    const visita = detectarOrigen({
      search: window.location.search,
      referrer: document.referrer,
      userAgent: window.navigator.userAgent,
      host: window.location.hostname,
    });
    const marca = [visita.origen, visita.campana].filter(Boolean).join('|');
    const anterior = window.sessionStorage.getItem(CLAVE);
    if (anterior && (visita.via !== 'enlace' || anterior === marca)) return;
    window.sessionStorage.setItem(CLAVE, marca);
    window.sessionStorage.setItem(CLAVE_DATOS, JSON.stringify({
      origen: visita.origen, medio: visita.medio || '', campana: visita.campana || '',
    }));

    const consulta = new URLSearchParams({ visita_origen: visita.origen });
    if (visita.via) consulta.set('visita_via', visita.via);
    if (visita.medio) consulta.set('visita_medio', visita.medio);
    if (visita.campana) consulta.set('visita_campana', visita.campana);
    fetch(`${API_BASE_URL}/config/version?${consulta}`, { cache: 'no-store', credentials: 'omit' })
      .catch(() => {});
  } catch {
    // Medir nunca puede impedir que la pagina cargue (modo privado estricto, por ejemplo).
  }
}

/**
 * Origen de la visita para enviarlo al registrar una tienda o un taller: de que anuncio llego, para medir
 * cuantos registros trae cada publicidad. Sin datos personales; vacio si no se pudo medir.
 */
export function origenParaRegistro() {
  try {
    const datos = JSON.parse(window.sessionStorage.getItem(CLAVE_DATOS) || 'null');
    if (!datos || !datos.origen) return {};
    const resultado = { visitaOrigen: datos.origen };
    if (datos.medio) resultado.visitaMedio = datos.medio;
    if (datos.campana) resultado.visitaCampana = datos.campana;
    return resultado;
  } catch {
    return {};
  }
}
