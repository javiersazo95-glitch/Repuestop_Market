import type { InformeOtro } from '../../services/informesApi';
import type { FichaGarage, GarageMantencion, GarageRegistro, LecturaKm } from '../../services/garageApi';
import { faltanteLabel, formatKm, nombreVehiculo } from './garage';
import { formatCLP } from './base';
import { datosInforme, enLista } from '../datosInforme';
import {
  antesDeComprar,
  juzgarPrecio,
  kmPorAnio,
  KM_ANUAL_REFERENCIA,
  rangoDePrecio,
  alertasPagadas,
  conLegalPagado,
  costosLegales,
  semaforoLegal,
  veredicto,
  type Semaforo,
  antecedente,
  vistaAntecedente,
  indicadoresMecanica,
  indicadoresResumen,
  PASOS_COMPRA_SEGURA,
  puntajeRepuestop,
  revisionEnTerreno,
} from './compra';
import { estadoGeneral, proximaRecomendacion, vidaUtil } from './invitado';
import { arreglosDelDueno, filasDeclaracion, type Tono } from './declaracion';
import { bajadasKm, correccionesKm, fuenteKm, graficoKm, LEYENDA_KM, MARGEN, puntosUnicos, textoBajada, X_KM } from './km-grafico';

/**
 * Informe de Estado del Vehículo (PDF). Sirve para examinar un auto antes de comprarlo, así que lleva todo lo que el
 * dueño dejó ver: identificación con foto y modelo, historial de reparaciones, vida útil de cada pieza, deterioro general
 * y un resumen técnico. Replica el diseño de referencia de RepuesTop.
 */

/** Texto seguro para meter en el HTML del informe (el contenido viene del dueño y de talleres). */
export function esc(texto: unknown): string {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "30 de noviembre de 2026". */
export function fechaLarga(d: Date): string {
  return `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
}

/** "15 abr 2026" a partir de "2026-04-15", sin pasar por la zona horaria. */
export function fechaCorta(iso: string | null | undefined): string {
  const [a, m, d] = (iso ?? '').slice(0, 10).split('-').map(Number);
  if (!a || !m || !d || m > 12) return '—';
  return `${String(d).padStart(2, '0')} ${MESES_CORTOS[m - 1]} ${a}`;
}

/** Deterioro general de 0 a 100 (lo contrario de la salud); null sin datos. */
export function deterioro(puntaje: number | null | undefined): number | null {
  return puntaje == null ? null : Math.max(0, Math.min(100, 100 - Math.round(puntaje)));
}

const miles = (n: number) => Math.round(n).toLocaleString('es-CL');

/** "A los 90.000 km" cuando se sabe el km del último cambio; si no, lo que falta ("Faltan 30 días"). */
export function proximaTexto(m: GarageMantencion): string {
  if (m.estado !== 'SIN_DATO' && m.intervaloKm && m.ultimoKm != null) return `A los ${miles(m.ultimoKm + m.intervaloKm)} km`;
  return m.estado === 'SIN_DATO' ? 'Sin registro del último cambio' : faltanteLabel(m);
}

export type Recomendacion = { nombre: string; detalle: string; urgente: boolean };

/** Lo que conviene hacer: lo vencido, lo que toca y lo que viene pronto, lo más urgente primero. */
export function recomendaciones(mantenciones: GarageMantencion[]): Recomendacion[] {
  return mantenciones
    .filter((m) => m.estado === 'VENCIDO' || m.estado === 'TOCA' || m.estado === 'PRONTO')
    .sort((a, b) => b.porcentaje - a.porcentaje)
    .map((m) => ({ nombre: m.nombre, detalle: faltanteLabel(m), urgente: m.estado !== 'PRONTO' }));
}

/** Las frases del resumen técnico (recomendaciones), pensadas para quien evalúa comprar el auto. */
function recomendacionesTexto(ficha: FichaGarage): string[] {
  const salida: string[] = [];
  for (const r of recomendaciones(ficha.mantenciones)) {
    salida.push(r.urgente ? `Cambiar ${r.nombre.toLowerCase()} (${r.detalle.toLowerCase()}).` : `Programar el cambio de ${r.nombre.toLowerCase()}: ${r.detalle.toLowerCase()}.`);
  }
  const sinDato = ficha.mantenciones.filter((m) => m.estado === 'SIN_DATO').map((m) => m.nombre.toLowerCase());
  if (sinDato.length) salida.push(`Pedir respaldo del último cambio de: ${sinDato.join(', ')}.`);
  salida.push('Continuar con el plan de mantenciones según el kilometraje del vehículo.');
  salida.push('Antes de comprar, solicitar una revisión en un taller de confianza.');
  return salida;
}

function conclusion(ficha: FichaGarage, pedido: number | null, sinLegal = false): string {
  const e = estadoGeneral(ficha.saludPuntaje);
  const m = ficha.mantenciones;
  const vencidas = m.filter((x) => x.estado === 'VENCIDO' || x.estado === 'TOCA').length;
  const alDia = m.filter((x) => x.estado === 'OK' || x.estado === 'PRONTO').length;
  const verificados = ficha.registros.filter((r) => r.verificado).length;
  if (ficha.saludPuntaje == null) {
    return 'El dueño aún no registra mantenciones, por lo que no es posible evaluar el estado general del vehículo. Se recomienda pedir respaldos y una revisión en taller.'
      + (alertasPagadas(ficha)?.length ? ` Evaluación para la compra: ${veredicto(ficha, pedido, sinLegal).titulo.toLowerCase()}.` : '');
  }
  const partes = [
    e.label === 'Bueno'
      ? 'El vehículo presenta un estado general bueno, con mantenciones al día según su historial.'
      : e.label === 'Regular'
        ? 'El vehículo presenta un estado general regular: tiene mantenciones por poner al día.'
        : 'El vehículo requiere atención: tiene mantenciones vencidas que conviene resolver antes de usarlo con normalidad.',
    `${alDia} de ${m.length} piezas registradas al día${vencidas ? ` y ${vencidas} por cambiar` : ''}.`,
  ];
  // La mecánica es solo una parte: la conclusión cierra con el veredicto de compra (documentos y precio incluidos).
  partes.push(`Evaluación para la compra: ${veredicto(ficha, pedido, sinLegal).titulo.toLowerCase()}.`);
  if (verificados) partes.push(verificados === 1 ? '1 trabajo verificado por un taller.' : `${verificados} trabajos verificados por talleres.`);
  return partes.join(' ');
}

// ------------------------------------------------------------------ íconos (trazo, estilo de la app)

const ic = (d: string, size = 22, color = 'currentColor', extra = '') =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;

const I = {
  auto: '<path d="M3 16v-3l2-5c.3-.7 1-1 1.7-1h10.6c.7 0 1.4.3 1.7 1l2 5v3"/><path d="M3 16h18"/><circle cx="7" cy="16.5" r="1.8"/><circle cx="17" cy="16.5" r="1.8"/><path d="M5 12h14"/>',
  portapapeles: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1"/><path d="M8.5 11l1.5 1.5 3-3"/><path d="M8.5 16.5l1.5 1.5 3-3"/><path d="M15 11.5h1M15 17h1"/>',
  calendario: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  velocimetro: '<path d="M4 18a9 9 0 1 1 16 0"/><path d="M12 14l4-4"/><circle cx="12" cy="14" r="1.2"/>',
  herramientas: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
  engranaje: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  caja: '<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
  carro: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.7 12.4a1.5 1.5 0 0 0 1.5 1.1h8.6a1.5 1.5 0 0 0 1.5-1.1L21 7H6"/>',
  documento: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  barras: '<path d="M5 20V12M10 20V7M15 20v-9M20 20V4"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  checkCaja: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7.5 12l3 3 6-6.5"/>',
  diana: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.3"/><path d="M12 12l7-7M16 5h3v3"/>',
  alerta: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.5v.1"/>',
  tijera: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12"/>',
  billete: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
  escudo: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
};

/** Ícono de cada pieza en la tabla de vida útil. */
const ICONO_PIEZA: { clave: RegExp; d: string }[] = [
  { clave: /PASTILLA|FRENO|DISCO/, d: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3"/><path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3"/>' },
  { clave: /ACEITE/, d: '<path d="M3 10h9l3-2h3l3 3-4 2v4a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2z"/><path d="M6 10V8h4v2"/><path d="M20.5 15.5c0 .8-.6 1.5-1.2 1.5s-1.2-.7-1.2-1.5.6-1.8 1.2-2.5c.6.7 1.2 1.7 1.2 2.5z"/>' },
  { clave: /FILTRO/, d: '<path d="M4 6h16v12H4z"/><path d="M7 6v12M10 6v12M13 6v12M16 6v12"/>' },
  { clave: /BATERIA/, d: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M7 7V5h3v2M14 7V5h3v2M7 13.5h3M8.5 12v3M14 13.5h3"/>' },
  { clave: /AMORTIG|SUSPENS/, d: '<path d="M12 2v4M12 18v4"/><path d="M8 8l8 2-8 2 8 2-8 2"/><rect x="9" y="5" width="6" height="2" rx="1"/><rect x="9" y="17" width="6" height="2" rx="1"/>' },
  { clave: /NEUMATIC|RUEDA|ALINEA/, d: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v5M12 16v5M3 12h5M16 12h5"/>' },
  { clave: /DISTRIBUC|CORREA/, d: '<circle cx="7" cy="12" r="4"/><circle cx="18" cy="12" r="3"/><path d="M7 8l11 1M7 16l11-1"/>' },
  { clave: /BUJIA|ENCENDIDO/, d: '<path d="M10 3h4v4h-4zM9 7h6v4H9zM11 11h2v5h-2zM12 16v5"/>' },
  { clave: /REFRIGER|RADIADOR|AGUA/, d: '<path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z"/>' },
];

const iconoPieza = (codigo: string, nombre: string) =>
  ic(ICONO_PIEZA.find((p) => p.clave.test(`${codigo} ${nombre.toUpperCase()}`))?.d ?? I.engranaje, 26, '#1b2f57');

// ------------------------------------------------------------------ piezas del informe

const VERDE = '#2f9e44';
const AMARILLO = '#e8b100';
const ROJO = '#d94141';
const colorVida = (v: number | null) => (v == null ? '#9aa4b2' : v >= 70 ? VERDE : v >= 50 ? AMARILLO : ROJO);

function filaVida(m: GarageMantencion): string {
  const v = vidaUtil(m);
  const color = colorVida(v);
  return `<tr>
    <td class="comp"><span class="icono-pieza">${iconoPieza(m.codigo, m.nombre)}</span><b>${esc(m.nombre)}</b></td>
    <td class="c"><span class="pill" style="background:${color}">${v == null ? 'Sin dato' : `${v}%`}</span></td>
    <td><div class="barra"><div style="width:${v ?? 0}%;background:${color}"></div></div></td>
  </tr>`;
}

const TIPO_TRABAJO: Record<GarageRegistro['tipo'], string> = {
  MANTENCION: '',
  REPARACION: '',
  COMPRA_REPUESTO: 'Compra de repuesto: ',
  FALLA: 'Falla reportada: ',
  NOTA: 'Nota: ',
};

/** Lo comprado en RepuesTop para ese arreglo (sin precios: el informe se comparte). */
function piezasInforme(r: GarageRegistro): string {
  const piezas = r.piezasCompradas ?? [];
  return piezas.length ? `<div class="sub">Comprado en RepuesTop: ${esc(piezas.map((p) => p.nombre).join(', '))}</div>` : '';
}

function filaHistorial(r: GarageRegistro, nombres: Map<string, string>): string {
  // Sin nombre en el catálogo, el código se muestra legible ("DISCOS" → "Discos").
  const repuestos = (r.itemsMantencion ?? []).map((c) => nombres.get(c) ?? c.charAt(0) + c.slice(1).toLowerCase().replace(/_/g, ' '));
  const lugar = r.tallerNombre ?? (r.origen === 'SISTEMA' ? 'RepuesTop' : 'Registrado por el dueño');
  // Las citas sin servicio elegido quedaban con el nombre de su origen: no dicen qué se hizo.
  const titulo = ['perfil del taller', 'cita general'].includes(r.titulo.trim().toLowerCase()) ? 'Servicio en taller' : r.titulo;
  return `<tr>
    <td class="fecha">${esc(fechaCorta(r.fecha))}</td>
    <td>${esc(TIPO_TRABAJO[r.tipo] ?? '')}${esc(titulo)}${r.km != null ? `<div class="sub">${esc(formatKm(r.km))}</div>` : ''}</td>
    <td>${repuestos.length ? `<ul>${repuestos.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<span class="sub">—</span>'}</td>
    <td>${esc(lugar)}${r.verificado ? `<div class="verificado">${ic(I.check, 12, VERDE)} Verificado por taller</div>` : ''}</td>
    <td><div class="informe-txt">${ic(I.documento, 18, '#1b2f57')}<span>${esc(r.detalle || 'Sin observaciones.')}${piezasInforme(r)}</span></div></td>
  </tr>`;
}

/** Punto del arco del medidor (centro 120,120; radio 90) para un avance de 0 a 1 de izquierda a derecha. */
function punto(avance: number, radio = 90): [number, number] {
  const ang = Math.PI * (1 - avance);
  return [120 + radio * Math.cos(ang), 120 - radio * Math.sin(ang)];
}

/** Medidor semicircular de verde a rojo con la aguja en el deterioro (0 a 100). */
function medidor(valor: number | null): string {
  const tramos: [number, number, string][] = [
    [0, 0.2, '#2f9e44'],
    [0.2, 0.4, '#8cc63f'],
    [0.4, 0.6, '#f2c230'],
    [0.6, 0.8, '#f08c2b'],
    [0.8, 1, '#d94141'],
  ];
  const arcos = tramos
    .map(([a, b, color]) => {
      const [x1, y1] = punto(a);
      const [x2, y2] = punto(b);
      return `<path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} A 90 90 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="${color}" stroke-width="26" fill="none"/>`;
    })
    .join('');
  const aguja =
    valor == null
      ? ''
      : (() => {
          const [x, y] = punto(valor / 100, 70);
          return `<line x1="120" y1="120" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#1b2f57" stroke-width="7" stroke-linecap="round"/>`;
        })();
  return `<svg viewBox="0 0 240 132" width="100%" style="max-width:196px" height="108">${arcos}${aguja}<circle cx="120" cy="120" r="10" fill="#1b2f57"/></svg>`;
}

/** Silueta para cuando el vehículo no tiene foto (o no se pudo cargar). */
const SILUETA = `<svg viewBox="0 0 260 120" width="230" height="106"><path d="M18 84c0-8 4-13 12-15l30-7 26-22c6-5 13-8 21-8h52c9 0 17 4 23 10l20 20 22 5c9 2 14 8 14 16v12c0 3-2 5-5 5H23c-3 0-5-2-5-5z" fill="#cfd8e6"/><path d="M92 40l-20 20h50V38h-22c-3 0-6 1-8 2zM132 38v22h54l-16-16c-3-4-8-6-13-6z" fill="#eef3fb"/><circle cx="70" cy="96" r="19" fill="#34425c"/><circle cx="70" cy="96" r="8" fill="#cfd8e6"/><circle cx="196" cy="96" r="19" fill="#34425c"/><circle cx="196" cy="96" r="8" fill="#cfd8e6"/></svg>`;

// ------------------------------------------------------------------ evaluación para la compra

const COLOR_SEMAFORO: Record<Semaforo, { color: string; fondo: string; borde: string; texto: string }> = {
  bien: { color: VERDE, fondo: '#e7f5ea', borde: '#bfe3c7', texto: 'Bien' },
  ojo: { color: '#b98500', fondo: '#fff5d9', borde: '#f3df9c', texto: 'Ojo' },
  riesgo: { color: ROJO, fondo: '#fde8e8', borde: '#f4bcbc', texto: 'Riesgo' },
  sinInfo: { color: '#5b6784', fondo: '#eef1f6', borde: '#d9e0ec', texto: 'Sin información' },
};
const COLOR_AREA = { mecanica: '#f59e0b', legal: '#0a2149', valor: '#18a957' } as const;

const semaforo = (e: Semaforo) => `<span class="sem" style="background:${COLOR_SEMAFORO[e].fondo};color:${COLOR_SEMAFORO[e].color};border:1px solid ${COLOR_SEMAFORO[e].borde}">${COLOR_SEMAFORO[e].texto}</span>`;

const ESTADO_DOC: Record<string, Semaforo> = { AL_DIA: 'bien', PRONTO: 'ojo', VENCIDO: 'riesgo', SIN_DATO: 'sinInfo' };

const AZUL_KM = '#0f4aa8';

/** La línea del kilometraje con sus lecturas: lleno = verificado; una bajada va en rojo. El mismo dibujo que el informe de la app. */
function graficoKmHtml(lecturas: LecturaKm[]): string {
  const ancho = 360;
  const alto = 170;
  const { puntos, lineas, anios } = graficoKm(lecturas, ancho, alto);
  const ultimo = puntos[puntos.length - 1];
  const texto = (x: number, y: number, t: string, ancla: string, fuerte = false) =>
    `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${ancla}" font-size="10" fill="${fuerte ? '#0b2a5b' : '#5b6784'}"${fuerte ? ' font-weight="700"' : ''}>${esc(t)}</text>`;
  const svg = [
    ...lineas.map((l) => `<line x1="${MARGEN.izq}" x2="${ancho - MARGEN.der}" y1="${l.y.toFixed(1)}" y2="${l.y.toFixed(1)}" stroke="#e4e9f2"/>${texto(X_KM, l.y + 4, l.texto, 'end')}`),
    ...anios.map((a) => `${a.corte != null ? `<line x1="${a.corte.toFixed(1)}" x2="${a.corte.toFixed(1)}" y1="${MARGEN.arriba}" y2="${alto - MARGEN.abajo}" stroke="#e4e9f2" stroke-dasharray="3 3"/>` : ''}${a.texto ? texto(a.x, alto - 6, a.texto, 'middle') : ''}`),
    ...puntos.slice(1).map((p, i) => `<line x1="${puntos[i].x.toFixed(1)}" y1="${puntos[i].y.toFixed(1)}" x2="${p.x.toFixed(1)}" y2="${p.y.toFixed(1)}" stroke="${p.bajo ? ROJO : AZUL_KM}" stroke-width="2" stroke-linecap="round"/>`),
    ...puntos.map((p) => {
      const color = p.bajo ? ROJO : AZUL_KM;
      return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="${p.verificado ? color : '#ffffff'}" stroke="${p.verificado ? '#ffffff' : color}" stroke-width="2"/>`;
    }),
    texto(ultimo.x, ultimo.y - 10, formatKm(ultimo.lectura.km), puntos.length > 1 && ultimo.x > ancho / 2 + 40 ? 'end' : 'middle', true),
  ].join('');
  const leyenda = (lleno: boolean, t: string) =>
    `<div class="km-leyenda"><svg width="11" height="11"><circle cx="5.5" cy="5.5" r="4.2" fill="${lleno ? AZUL_KM : '#ffffff'}" stroke="${AZUL_KM}" stroke-width="2"/></svg> ${esc(t)}</div>`;
  return `<div class="km-grafico" data-lecturas="${puntos.length}"><svg viewBox="0 0 ${ancho} ${alto}" width="100%" role="img" aria-label="Gráfico del kilometraje">${svg}</svg>${leyenda(true, LEYENDA_KM.verificado)}${leyenda(false, LEYENDA_KM.propio)}</div>`;
}

/**
 * La segunda hoja: el veredicto con su semáforo por área, lo legal (documentos y lo que aún no se puede consultar), el
 * valor de mercado, el kilometraje y lo que conviene revisar antes de pagar. Solo datos reales: lo que no se sabe se dice.
 */
function evaluacionCompra(ficha: FichaGarage, pedido: number | null, hoy: Date, sinLegal = false, legal: LegalPagado | null = null): string {
  const v = veredicto(ficha, pedido, sinLegal);
  const tono = COLOR_SEMAFORO[v.estado];
  const documentos = ficha.compra?.documentos ?? [];
  const t = ficha.compra?.tasacion ?? null;
  const c = ficha.compra?.comparables ?? null;
  const rango = rangoDePrecio(ficha);
  const juicio = pedido != null && rango ? juzgarPrecio(pedido, rango) : null;
  const lecturas = ficha.compra?.lecturasKm ?? [];
  const anual = kmPorAnio(ficha, hoy);
  const pendientes = antesDeComprar(ficha, pedido, hoy);
  const pos = (x: number, a: number, b: number) => Math.max(0, Math.min(100, ((x - a) / (b - a)) * 100));

  const areas = v.areas
    .map((a) => `<div class="area" style="border-left-color:${COLOR_AREA[a.id]}"><div class="n">${esc(a.titulo)} ${semaforo(a.estado)}</div><div class="r">${esc(a.resumen)}</div></div>`)
    .join('');

  const filaDoc = (tipo: string, nombre: string) => {
    const d = documentos.find((x) => x.tipo === tipo);
    const e: Semaforo = d ? ESTADO_DOC[d.estado] ?? 'sinInfo' : 'sinInfo';
    const detalle = !d || d.estado === 'SIN_DATO' ? 'Sin registro del dueño' : `${d.estado === 'VENCIDO' ? 'Venció' : 'Vence'} el ${fechaCorta(d.vence)}${d.estimado ? ' (estimada)' : ''}`;
    return `<tr><td class="doc"><b>${esc(nombre)}</b><div>${semaforo(e)}</div></td><td>${esc(detalle)}</td></tr>`;
  };
  const filaSinDato = (nombre: string, como: string) =>
    `<tr><td class="doc"><b>${esc(nombre)}</b><div>${semaforo('sinInfo')}</div></td><td class="sub">${esc(como)}</td></tr>`;

  // Multas, robo y recalls: lo que la fuente aseguró; sin consulta, se dice cómo verificarlo (nunca «sin multas»).
  const filaAntecedente = (tipo: 'MULTAS_TRANSITO' | 'MULTAS_TAG' | 'MULTAS_IMPAGAS' | 'ENCARGO_ROBO' | 'RECALL', nombre: string, como: string) => {
    const vista = vistaAntecedente(antecedente(ficha, tipo), tipo);
    if (!vista) return filaSinDato(nombre, como);
    return `<tr><td class="doc"><b>${esc(nombre)}</b><div>${semaforo(vista.estado)}</div></td><td>${esc(vista.texto)}</td></tr>`;
  };

  const valor = rango
    ? `<div class="celda">
        <div class="sub">${rango.fuente === 'mercado' ? 'Precio promedio de venta entre particulares' : 'Promedio de vehículos parecidos en la comunidad'}</div>
        <div class="monto">${esc(formatCLP(rango.referencia))}</div>
        ${rango.minimo === rango.maximo ? '' : (() => {
          const a = rango.minimo * 0.85;
          const b = rango.maximo * 1.15;
          return `<div class="rango"><div class="r" style="left:${pos(rango.minimo, a, b)}%;width:${pos(rango.maximo, a, b) - pos(rango.minimo, a, b)}%"></div>${pedido != null ? `<div class="m" style="left:${pos(pedido, a, b)}%"></div>` : ''}</div>`;
        })()}
        <div class="sub">${rango.minimo === rango.maximo ? 'Es un solo vehículo parecido: tómalo como referencia.' : `Rango: ${esc(formatCLP(rango.minimo))} – ${esc(formatCLP(rango.maximo))}`}</div>
        ${juicio ? `<div style="margin-top:6px">${semaforo(juicio.estado)} <b>${esc(juicio.titulo)}</b> · Precio pedido ${esc(formatCLP(pedido ?? 0))}. ${esc(juicio.texto)}</div>` : ''}
      </div>`
    : '<p class="vacio">Aún no hay precio de mercado para este vehículo.</p>';

  const referencias = `<table class="tabla">
      <tr><td><b>En automotora (retoma)</b></td><td class="c">${t?.precioAutomotora ? esc(formatCLP(t.precioAutomotora)) : 'Sin dato'}</td></tr>
      <tr><td><b>Tasación fiscal${t?.anioFiscal ? ` ${esc(t.anioFiscal)}` : ''} (SII)</b></td><td class="c">${t?.tasacionFiscal ? esc(formatCLP(t.tasacionFiscal)) : 'Sin dato'}</td></tr>
      <tr><td><b>Parecidos en la comunidad</b></td><td class="c">${c && c.cantidad > 0 && c.promedio ? `${esc(c.cantidad)} · promedio ${esc(formatCLP(c.promedio))}` : 'Sin datos aún'}</td></tr>
    </table>`;

  // Con una sola lectura no hay línea que dibujar: queda la tabla.
  const km = puntosUnicos(lecturas).length > 1
    ? graficoKmHtml(lecturas)
    : lecturas.length
    ? `<table class="tabla"><thead><tr><th>Fecha</th><th>Kilometraje</th><th>Fuente</th></tr></thead><tbody>${lecturas
        .slice(-8)
        .map((l) => `<tr><td class="fecha">${esc(fechaCorta(l.fecha))}</td><td>${esc(formatKm(l.km))}</td><td class="sub">${esc(fuenteKm(l.fuente))}</td></tr>`)
        .join('')}</tbody></table>`
    : '<p class="vacio">Aún no hay lecturas del odómetro registradas.</p>';

  return `<div class="compra">
    ${decisionCompra(ficha, pedido, hoy, sinLegal)}
    <div class="veredicto nobreak" style="background:${tono.fondo};border-color:${tono.borde};margin-top:12px">
      <div class="k" style="color:${tono.color}">EVALUACIÓN POR ÁREA</div>
      <div class="areas">${areas}</div>
    </div>

    ${legal ? tablaLegal(legal) : ''}
    <div class="dos nobreak">
      ${legal ? '' : sinLegal ? informeLegalAparte() : `      <div class="seccion">
        <div class="seccion-cab">${ic(I.documento, 22, '#ffffff')} Documentos y situación legal</div>
        <table class="tabla"><tbody>
          ${filaDoc('REVISION_TECNICA', 'Revisión técnica')}
          ${filaDoc('PERMISO_CIRCULACION', 'Permiso de circulación')}
          ${filaDoc('SOAP', 'SOAP')}
          ${filaAntecedente('MULTAS_TRANSITO', 'Multas de tránsito', 'Verificar en el certificado de multas del Registro Civil')}
          ${filaAntecedente('MULTAS_TAG', 'Multas por TAG', 'Verificar en el certificado de deuda de la autopista')}
          ${filaAntecedente('MULTAS_IMPAGAS', 'Multas por pagar', 'Verificar en el certificado de multas del Registro Civil')}
          ${filaAntecedente('ENCARGO_ROBO', 'Encargo por robo', 'Verificar en el certificado de anotaciones vigentes')}
          ${filaAntecedente('RECALL', 'Llamados a revisión (recall)', 'Consultar al concesionario de la marca')}
          ${filaSinDato('Prendas', 'Verificar en el certificado de anotaciones vigentes')}
        </tbody></table>
      </div>`}
      <div class="seccion">
        <div class="seccion-cab">${ic(I.barras, 22, '#ffffff')} Valor de mercado</div>
        ${valor}
        ${referencias}
      </div>
    </div>

    <div class="dos nobreak">
      <div class="seccion">
        <div class="seccion-cab">${ic(I.velocimetro, 22, '#ffffff')} Historial de kilometraje</div>
        ${km}
        ${anual != null ? `<p class="vacio" style="padding-top:6px">Recorre unos <b>${esc(formatKm(anual))}</b> al año (un auto promedio, ${esc(formatKm(KM_ANUAL_REFERENCIA))}).</p>` : ''}
        ${correccionesKm(ficha.registros).map((c) => `<p class="vacio km-nota">${esc(c)}</p>`).join('')}
        ${bajadasKm(lecturas).map((b) => `<div class="km-alerta"><b>${esc(textoBajada(b))}:</b> posible error o adulteración. Pide una explicación.</div>`).join('')}
      </div>
      <div class="seccion">
        <div class="seccion-cab">${ic(I.checkCaja, 22, '#ffffff')} Antes de comprar, revisa</div>
        <ul class="lista">${pendientes
          .map((p) => `<li style="color:${p.nivel === 'riesgo' ? ROJO : p.nivel === 'ojo' ? '#9a5a00' : '#2a3a5c'}">${esc(p.texto)}</li>`)
          .join('')}</ul>
      </div>
    </div>
    ${declaracionDueno(ficha)}
  </div>`;
}

const COLOR_TONO_DECLARADO: Record<Tono, { color: string; fondo: string }> = {
  bien: { color: VERDE, fondo: '#e7f5ea' },
  ojo: { color: '#9a5a00', fondo: '#fff5d9' },
  neutro: { color: '#2a3a5c', fondo: '#eef1f6' },
};

/**
 * Lo que aportó el dueño al registrar el vehículo: datos de valor (dueños, choques, uso, llaves…) y los arreglos que
 * anotó. Va marcado como declarado: no lo verificó un taller. Sin nada declarado, se dice.
 */
function declaracionDueno(ficha: FichaGarage): string {
  const d = ficha.compra?.declaracion;
  const filas = filasDeclaracion(d);
  const arreglos = arreglosDelDueno(ficha.registros);
  const notas = d?.notas?.trim();
  const cuerpo =
    filas.length === 0 && !notas && arreglos.length === 0
      ? '<p class="vacio">El dueño todavía no ha declarado información del vehículo. Pregúntale por dueños anteriores, choques y uso.</p>'
      : `${filas.length ? `<table class="tabla"><tbody>${filas
          .map((f) => {
            const t = COLOR_TONO_DECLARADO[f.tono];
            return `<tr><td><b>${esc(f.rotulo)}</b></td><td class="c"><span class="dec-pill" style="background:${t.fondo};color:${t.color}">${esc(f.valor)}</span></td></tr>`;
          })
          .join('')}</tbody></table>` : ''}
        ${notas ? `<p class="cita">«${esc(notas)}»</p>` : ''}
        ${arreglos.length ? `<div class="sub-t">Arreglos declarados</div><table class="tabla"><thead><tr><th>Fecha</th><th>Arreglo</th><th>Costo</th></tr></thead><tbody>${arreglos
          .map((a) => `<tr><td class="fecha">${esc(fechaCorta(a.fecha))}</td><td><b>${esc(a.titulo)}</b>${a.detalle ? `<div class="sub">${esc(a.detalle)}</div>` : ''}</td><td>${a.costo ? esc(formatCLP(a.costo)) : '—'}</td></tr>`)
          .join('')}</tbody></table>` : ''}`;
  return `<div class="seccion nobreak declarado">
      <div class="seccion-cab">${ic(I.portapapeles, 22, '#ffffff')} Declarado por el dueño</div>
      <p class="vacio" style="padding-bottom:6px">Información que aportó el dueño al registrar su vehículo. No está verificada por un taller: confírmala en la visita.</p>
      ${cuerpo}
    </div>`;
}


/** El informe legal que la persona ya obtuvo de este auto: completa la parte legal del informe general. */
export type LegalPagado = Pick<InformeOtro, 'id' | 'titulo' | 'patente' | 'listoAt' | 'simulado' | 'filas'>;

const alertasDe = (legal: LegalPagado) => legal.filas.filter((f) => f.tono === 'ALERTA').length;
const fechaDatos = (legal: LegalPagado) => (legal.listoAt ? fechaLarga(new Date(legal.listoAt)) : 'fecha no disponible');

/** Lo primero que se lee: con alertas legales, ningún puntaje mecánico debe hacer pensar que todo está bien. */
function avisoLegal(legal: LegalPagado): string {
  const n = alertasDe(legal);
  const t = COLOR_SEMAFORO[n ? 'riesgo' : 'bien'];
  return `<div class="veredicto nobreak" style="background:${t.fondo};border-color:${t.borde};margin:12px 0">
      <div class="k" style="color:${t.color}">SITUACIÓN LEGAL · INFORME N.º ${esc(legal.id)} · DATOS DEL ${esc(fechaDatos(legal).toUpperCase())}</div>
      <h2 style="color:${t.color};margin:4px 0 0">${n ? `${n === 1 ? '1 cosa' : `${n} cosas`} por revisar antes de pagar` : 'Sin alertas legales'}</h2>
      ${legal.simulado ? '<p class="sub" style="margin:4px 0 0">Datos de ejemplo: no son de este vehículo.</p>' : ''}
    </div>`;
}

/** Cada dato legal con su semáforo y su detalle: cada multa, cada revisión, cada período de dueño. */
function tablaLegal(legal: LegalPagado): string {
  return `<div class="seccion">
        <div class="seccion-cab">${ic(I.documento, 22, '#ffffff')} Documentos y situación legal</div>
        <table class="tabla"><tbody>${legal.filas
          .map((f) => `<tr><td class="doc"><b>${esc(f.titulo)}</b><div>${semaforo(semaforoLegal(f))}</div></td><td>${f.detalle ? esc(f.detalle) : ''}${f.items
            .map((i) => `<div class="sub">• ${esc(i)}</div>`)
            .join('')}${f.consultadoAt ? `<div class="sub">Consultado el ${esc(fechaLarga(new Date(f.consultadoAt)))}</div>` : ''}</td></tr>`)
          .join('')}</tbody></table>
      </div>`;
}

/** Desde un aviso de venta: en vez de documentos y multas, qué trae el informe legal (se obtiene aparte). */
function informeLegalAparte(): string {
  const { hay, informe } = datosInforme();
  return `<div class="seccion">
        <div class="seccion-cab">${ic(I.documento, 22, '#ffffff')} Situación legal · No incluida</div>
        <p class="sub" style="padding:8px 10px 0;margin:0">${informe ? `Al pagarlo se agrega a este informe: ${esc(enLista(hay))}. Mientras, pide` : 'Pide'} el certificado de anotaciones vigentes del Registro Civil.</p>
      </div>`;
}

// ------------------------------------------------------------------ decisión de compra

/**
 * La decisión de compra en un vistazo: puntaje, señales rápidas (resumen y mecánica), cómo está el precio frente al
 * mercado, cuánto hay para negociar y lo que puede costar después. Solo lo que se sabe; lo que falta se dice.
 */
function decisionCompra(ficha: FichaGarage, pedido: number | null, hoy: Date, sinLegal = false): string {
  const puntaje = puntajeRepuestop(ficha, pedido, sinLegal);
  const v = veredicto(ficha, pedido, sinLegal);
  const rango = rangoDePrecio(ficha);
  const juicio = pedido != null && rango ? juzgarPrecio(pedido, rango) : null;
  // Documentos y precio salen del resumen; lo mecánico, de la pestaña Mecánica (sin repetir fallas ni mantenciones).
  const senales = [
    ...indicadoresResumen(ficha, pedido, sinLegal).filter((i) => (i.id === 'documentos' && !sinLegal) || i.id === 'precio'),
    ...indicadoresMecanica(ficha, hoy, sinLegal).map((i) => ({ estado: i.estado, texto: `${i.rotulo}: ${i.valor}` })),
  ];
  const colorPuntaje = !puntaje ? '#5b6784' : puntaje.estado === 'bien' ? VERDE : puntaje.estado === 'ojo' ? '#b98500' : ROJO;

  // Precio: diferencia con la referencia y margen para negociar.
  let precio: string;
  if (!rango) {
    precio = '<p class="vacio" style="padding:0">Aún no hay precio de mercado para comparar. Pide referencias de avisos parecidos antes de ofertar.</p>';
  } else if (pedido == null) {
    precio = `<div class="dec-fila"><span>Precio de referencia</span><b>${esc(formatCLP(rango.referencia))}</b></div>
      ${rango.minimo === rango.maximo ? '' : `<div class="dec-fila"><span>Rango de mercado</span><b>${esc(formatCLP(rango.minimo))} – ${esc(formatCLP(rango.maximo))}</b></div>`}
      <p class="sub" style="margin:6px 0 0">Para comparar, ingresa cuánto te piden en "Valor y compra" y vuelve a generar el informe.</p>`;
  } else {
    const diferencia = pedido - rango.referencia;
    const pct = Math.round((diferencia / rango.referencia) * 100);
    precio = `<div class="dec-fila"><span>Te piden</span><b>${esc(formatCLP(pedido))}</b></div>
      <div class="dec-fila"><span>Precio de referencia</span><b>${esc(formatCLP(rango.referencia))}</b></div>
      <div class="dec-fila"><span>Diferencia</span><b style="color:${diferencia > 0 ? ROJO : VERDE}">${diferencia > 0 ? '+' : ''}${esc(formatCLP(diferencia))} (${pct > 0 ? '+' : ''}${pct}%)</b></div>
      ${juicio ? `<div style="margin-top:6px">${semaforo(juicio.estado)} <b>${esc(juicio.titulo)}</b>. ${esc(juicio.texto)}</div>` : ''}
      ${diferencia > 0 ? `<p class="sub" style="margin:6px 0 0">Margen para negociar: hasta ${esc(formatCLP(diferencia))} para llegar al precio de referencia.</p>` : ''}`;
  }

  // Lo que puede costar después de comprar: montos conocidos y puntos sin monto.
  const costos: string[] = [];
  const impagas = antecedente(ficha, 'MULTAS_IMPAGAS');
  if (impagas?.estado === 'CON_REGISTROS' && impagas.monto) costos.push(`Multas por pagar: <b>${esc(formatCLP(impagas.monto))}</b>${impagas.fuente === 'ejemplo' ? ' (dato de ejemplo)' : ''}`);
  for (const m of ficha.mantenciones.filter((x) => x.estado === 'VENCIDO' || x.estado === 'TOCA')) costos.push(`Cambio de ${esc(m.nombre.toLowerCase())} (pendiente)`);
  for (const d of ficha.compra?.documentos ?? []) if (d.estado === 'VENCIDO') costos.push(`${esc(d.nombre)} vencido`);
  const nFallas = ficha.registros.filter((r) => r.tipo === 'FALLA').length;
  if (nFallas) costos.push(`${nFallas === 1 ? 'Una falla registrada' : `${nFallas} fallas registradas`}: confirma si se reparó`);

  costos.push(...costosLegales(ficha).map(esc));

  return `<div class="decision nobreak">
    <div class="dec-cab">
      <div class="dec-puntaje">
        <div class="k">PUNTAJE REPUESTOP</div>
        <div class="num" style="color:${colorPuntaje}">${puntaje ? puntaje.valor : '—'}<span>/100</span></div>
        <div class="etq" style="color:${colorPuntaje}">${puntaje ? `Estado ${esc(puntaje.etiqueta.toLowerCase())}` : 'Sin datos suficientes'}</div>
      </div>
      <div class="dec-veredicto">
        <div class="k">DECISIÓN DE COMPRA</div>
        <h2 style="color:${COLOR_SEMAFORO[v.estado].color}">${esc(v.titulo)}</h2>
        <p>${esc(v.texto)}</p>
      </div>
    </div>
    <div class="senales">${senales.map((x) => `<span class="senal" style="background:${COLOR_SEMAFORO[x.estado].fondo};color:${COLOR_SEMAFORO[x.estado].color};border-color:${COLOR_SEMAFORO[x.estado].borde}">${esc(x.texto)}</span>`).join('')}</div>
    <div class="dos" style="margin-top:10px">
      <div class="seccion" style="margin-top:0">
        <div class="seccion-cab">${ic(I.billete, 22, '#ffffff')} ¿El precio conviene?</div>
        <div class="celda">${precio}</div>
      </div>
      <div class="seccion" style="margin-top:0">
        <div class="seccion-cab">${ic(I.alerta, 22, '#ffffff')} Lo que puede costarte después</div>
        ${costos.length ? `<ul class="lista">${costos.map((x) => `<li>${x}</li>`).join('')}</ul>` : '<p class="vacio">No vemos gastos pendientes en lo registrado. Igual pide una inspección precompra.</p>'}
      </div>
    </div>
  </div>`;
}

/** Los pasos para una compra segura, numerados. */
function pasosCompra(): string {
  return `<div class="seccion nobreak">
    <div class="seccion-cab">${ic(I.escudo, 22, '#ffffff')} Pasos para una compra segura</div>
    <ol class="pasos">${PASOS_COMPRA_SEGURA.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>
  </div>`;
}

/**
 * Colilla para llevar a la visita: qué revisar en terreno, primero lo propio de este vehículo y después lo general, con
 * casillas para marcar y espacio para anotar. Va en su propia hoja, separada por una línea para recortar.
 */
function colillaRevision(ficha: FichaGarage, hoy: Date): string {
  const grupos = revisionEnTerreno(ficha, hoy);
  return `<div class="colilla">
    <div class="corte">${ic(I.tijera, 18, '#5b6784')}<span>Recorta y lleva esta colilla a la visita</span></div>
    <div class="colilla-cab">
      <div>
        <div class="k">COLILLA DE REVISIÓN EN TERRENO</div>
        <h2>Qué revisar antes de comprar · <span class="placa">${esc(ficha.patente)}</span></h2>
        <p>Marca cada punto al revisarlo. Si algo no cuadra, pregunta, pide el respaldo o descuéntalo del precio.</p>
      </div>
    </div>
    <div class="colilla-grupos">
      ${grupos
        .map(
          (g) => `<div class="grupo${g.titulo === 'Propio de este vehículo' ? ' propio' : ''}">
        <div class="grupo-t">${esc(g.titulo)}</div>
        ${g.items.map((it) => `<div class="item"><span class="casilla"></span><span>${esc(it)}</span></div>`).join('')}
      </div>`,
        )
        .join('')}
    </div>
    <div class="anotar">
      <div><span>Fecha de la visita</span><i></i></div>
      <div><span>Km en el tablero</span><i></i></div>
      <div><span>Precio acordado</span><i></i></div>
    </div>
    <div class="notas"><span>Notas</span><i></i><i></i><i></i></div>
  </div>`;
}

type Opciones = {
  hoy?: Date;
  /** Lo que pide el vendedor, si el interesado lo escribió en "Valor y compra": se compara con el mercado. */
  pedido?: number | null;
  /** Foto del vehículo (data URI o URL pública); sin ella va su silueta. */
  imagen?: string | null;
  /** Abierto desde un aviso de venta: sin documentos ni antecedentes (van en el informe legal de pago). */
  sinLegal?: boolean;
  /** El informe legal que ya obtuvo de este auto: va completo en vez de lo anterior. */
  legal?: LegalPagado | null;
};

/**
 * El informe general del vehículo en HTML, listo para imprimir o guardar como PDF (A4). Todo el contenido variable va
 * escapado.
 */
export function construirInformeHtml(original: FichaGarage, opciones: Opciones | Date = {}): string {
  const { hoy = new Date(), imagen = null, pedido = null, legal = null, ...resto } = opciones instanceof Date ? { hoy: opciones } as Opciones : opciones;
  // Lo pagado manda: todo el informe se arma con esos datos legales, no con los del Garage.
  const ficha = legal ? conLegalPagado(original, legal.filas) : original;
  const sinLegal = !legal && !!resto.sinLegal;
  const estado = estadoGeneral(ficha.saludPuntaje);
  const det = deterioro(ficha.saludPuntaje);
  const proxima = proximaRecomendacion(ficha.mantenciones);
  const nombres = new Map(ficha.mantenciones.map((m) => [m.codigo, m.nombre]));
  const conHistorial = ficha.nivel === 'FICHA_HISTORIAL';
  const historial = [...ficha.registros].sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
  const recs = recomendacionesTexto(ficha);
  const modelo = nombreVehiculo(ficha.marca, ficha.modelo, 'Vehículo');
  const tonoEstado =
    estado.tone === 'green'
      ? { fondo: '#e7f5ea', borde: '#bfe3c7', color: VERDE }
      : estado.tone === 'amber'
        ? { fondo: '#fff5d9', borde: '#f3df9c', color: '#b98500' }
        : estado.tone === 'red'
          ? { fondo: '#fde8e8', borde: '#f4bcbc', color: ROJO }
          : { fondo: '#eef1f6', borde: '#d9e0ec', color: '#5b6784' };

  const filaDato = (etiqueta: string, valor: string, extra = '') =>
    `<tr><th>${esc(etiqueta)}:</th><td ${extra}>${valor}</td></tr>`;

  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Informe del Vehículo ${esc(ficha.patente)}</title>
<style>
  @page { size: A4; margin: 9mm 8mm; }
  @media print { body { margin: 0; background: #fff; } }
  .informe, .informe * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .informe { font-family: -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1b2f57; margin: 0; font-size: 12px; background: #fff; }
  .hoja { max-width: 800px; margin: 0 auto; padding: 0 2px; }
  .informe b { font-weight: 700; }
  .navy { color: #0b2a5b; }

  .cab { display: flex; align-items: stretch; gap: 0; }
  .marca { display: flex; align-items: center; gap: 8px; padding: 6px 10px 6px 4px; position: relative; }
  .marca img { height: 50px; }
  .marca .nombre { font-size: 27px; font-weight: 800; color: #1f3b6e; letter-spacing: -.5px; }
  .marca .nombre span { color: #1460d0; }
  .barra-diag { width: 2px; background: #9fb3d4; transform: skewX(-18deg); margin: 6px 14px; }
  .banda { flex: 1; display: flex; align-items: center; gap: 14px; background: linear-gradient(90deg,#0b2a5b,#0f4aa8); color: #fff; border-radius: 0 0 0 26px; padding: 12px 18px; }
  .banda h1 { margin: 0; font-size: 23px; font-weight: 800; }
  .banda p { margin: 2px 0 0; font-size: 11px; opacity: .92; }

  .fila { display: flex; gap: 12px; margin-top: 12px; }
  .tarjeta { border: 1px solid #d5deeb; border-radius: 12px; background: #fff; overflow: hidden; }
  .tarjeta-cab { display: flex; align-items: center; gap: 10px; padding: 9px 14px; background: #eef3fb; border-bottom: 1px solid #d5deeb; font-size: 15px; font-weight: 800; color: #0b2a5b; }

  .ident { flex: 1.9; }
  .ident-cuerpo { display: flex; align-items: center; gap: 0; padding: 10px 14px; }
  .foto { width: 46%; text-align: center; padding-right: 12px; }
  .foto img { max-width: 100%; max-height: 130px; object-fit: contain; }
  .modelo { font-size: 15px; font-weight: 800; color: #0b2a5b; margin-top: 4px; }
  .version { font-size: 11px; color: #5b6784; }
  .datos { flex: 1; border-left: 2px solid #d5deeb; padding-left: 14px; }
  .datos table { width: 100%; border-collapse: collapse; }
  .datos th { text-align: left; font-weight: 700; color: #1b2f57; padding: 4px 12px 4px 0; white-space: nowrap; font-size: 12.5px; }
  .datos td { padding: 4px 0; font-size: 12.5px; border-bottom: 1px solid #eef1f6; }
  .datos tr:last-child td { border-bottom: 0; }
  .placa { display: inline-block; border: 2px solid #0b2a5b; color: #0b2a5b; border-radius: 7px; padding: 1px 12px; font-weight: 800; font-size: 16px; letter-spacing: .5px; }

  .lateral { flex: 1; padding: 12px 14px; display: flex; flex-direction: column; justify-content: center; }
  .lat-item { display: flex; gap: 10px; align-items: flex-start; }
  .lat-item .t { font-weight: 800; font-size: 13px; color: #0b2a5b; }
  .lat-sep { border-top: 1px solid #d5deeb; margin: 12px 0; }
  .chip { display: inline-block; margin-top: 6px; background: #dce8fb; color: #0f4aa8; border-radius: 8px; padding: 4px 12px; font-weight: 800; font-size: 13px; }
  .sub { color: #5b6784; font-size: 10.5px; }

  .seccion { margin-top: 12px; border: 1px solid #d5deeb; border-radius: 12px; overflow: hidden; }
  .seccion-cab { display: flex; align-items: center; gap: 10px; background: linear-gradient(90deg,#0b2a5b,#123f87); color: #fff; padding: 9px 14px; font-size: 16px; font-weight: 800; }
  table.tabla { width: 100%; border-collapse: collapse; }
  table.tabla thead th { background: #eef3fb; color: #0b2a5b; text-align: left; padding: 7px 8px; font-size: 11.5px; font-weight: 800; border-right: 1px solid #d5deeb; white-space: nowrap; }
  table.tabla thead th:last-child { border-right: 0; }
  table.tabla thead th svg { vertical-align: -4px; margin-right: 4px; }
  table.tabla td { padding: 7px 8px; border-top: 1px solid #e3e9f2; border-right: 1px solid #eef1f6; vertical-align: middle; font-size: 11.5px; }
  table.tabla td:last-child { border-right: 0; }
  td.fecha { font-weight: 800; color: #1460d0; white-space: nowrap; font-size: 12.5px; }
  .informe ul { margin: 0; padding-left: 14px; }
  .verificado { color: ${VERDE}; font-weight: 700; font-size: 10px; margin-top: 2px; }
  .informe-txt { display: flex; gap: 6px; align-items: flex-start; }
  .informe-txt svg { flex: none; }
  .vacio { padding: 12px 14px; margin: 0; color: #5b6784; }

  .vida { flex: 1.15; }
  .vida table { width: 100%; border-collapse: collapse; }
  .vida thead th { white-space: nowrap; background: #eef3fb; color: #0b2a5b; text-align: left; padding: 7px 10px; font-size: 11.5px; font-weight: 800; }
  .vida td { padding: 6px 10px; border-top: 1px solid #eef1f6; font-size: 12.5px; }
  /* Con todas las piezas del catálogo, las filas se aprietan para que la primera hoja no se pase. */
  .compacta td { padding: 3px 10px; font-size: 11.5px; }
  .compacta .icono-pieza svg { width: 20px; height: 20px; }
  td.comp { display: flex; align-items: center; gap: 8px; }
  .icono-pieza { width: 28px; display: inline-flex; justify-content: center; }
  td.c { text-align: center; }
  .dec-pill { display: inline-block; text-align: center; font-weight: 700; padding: 2px 10px; border-radius: 8px; font-size: 11.5px; }
  .declarado .cita { margin: 8px 0 0; padding: 8px 10px; background: #f5f7fb; border-radius: 8px; font-size: 11.5px; color: #2a3a5c; font-style: italic; }
  .declarado .sub-t { margin: 10px 0 4px; font-weight: 800; font-size: 12px; color: #0a2149; }
  .pill { white-space: nowrap; display: inline-block; min-width: 52px; text-align: center; color: #fff; font-weight: 800; padding: 2px 10px; border-radius: 8px; font-size: 12px; }
  .barra { background: #e3e8f0; border-radius: 6px; height: 10px; overflow: hidden; min-width: 120px; }
  .barra div { height: 10px; border-radius: 6px; }

  .deterioro { flex: 1; }
  .det-cuerpo { padding: 12px 12px; }
  .det-fila { display: flex; align-items: center; gap: 10px; }
  .medidor { text-align: center; flex: 1; min-width: 0; }
  .medidor .num { font-size: 34px; font-weight: 800; color: #0b2a5b; line-height: 1; margin-top: 2px; }
  .medidor .etq { display: inline-block; margin-top: 6px; background: #dce8fb; color: #0b2a5b; font-weight: 700; padding: 4px 14px; border-radius: 8px; }
  .escala { flex: 0 0 138px; border: 1px solid #d5deeb; border-radius: 10px; overflow: hidden; }
  .escala b { white-space: nowrap; }
  .escala div { display: flex; align-items: center; gap: 8px; padding: 7px 9px; font-size: 11px; }
  .escala div + div { border-top: 1px solid #fff; }
  .escala .punto { width: 22px; height: 22px; border-radius: 11px; display: inline-flex; align-items: center; justify-content: center; flex: none; }
  .estado { display: flex; gap: 10px; align-items: flex-start; margin-top: 12px; border-radius: 10px; padding: 10px 12px; border: 1px solid ${tonoEstado.borde}; background: ${tonoEstado.fondo}; }
  .estado .marco { width: 30px; height: 30px; border-radius: 7px; background: ${tonoEstado.color}; display: flex; align-items: center; justify-content: center; flex: none; }
  .estado .t { font-size: 17px; font-weight: 800; color: #0b2a5b; }

  .resumen { display: flex; padding: 12px 14px; gap: 0; }
  .resumen > div { flex: 1; }
  .resumen > div + div { border-left: 2px solid #d5deeb; padding-left: 16px; margin-left: 16px; }
  .resumen .t { display: flex; align-items: center; gap: 8px; font-size: 15px; font-weight: 800; color: #0b2a5b; margin-bottom: 6px; }
  .resumen p, .resumen li { font-size: 12px; line-height: 1.45; color: #2a3a5c; }
  .resumen p { margin: 0; }
  .resumen li { margin-bottom: 3px; }

  .pie { margin-top: 12px; display: flex; align-items: center; justify-content: space-around; background: #eef3fb; border-radius: 12px; padding: 10px 14px; font-size: 12.5px; }
  .pie span { display: inline-flex; align-items: center; gap: 8px; }
  .pie .sep { width: 2px; height: 24px; background: #c3d0e4; }
  .aviso { color: #5b6784; font-size: 9.5px; margin: 8px 2px 0; text-align: center; }
  .nobreak { page-break-inside: avoid; break-inside: avoid; }
  /* La evaluación de compra empieza en la segunda hoja: la primera es identificación, vida útil y deterioro. */
  .compra { page-break-before: always; break-before: page; margin-top: 4px; }
  .historial { margin-top: 12px; }
  .veredicto { border-radius: 12px; padding: 12px 14px; border: 1.5px solid; }
  .veredicto .k { font-size: 10.5px; font-weight: 800; letter-spacing: .5px; }
  .veredicto h2 { margin: 2px 0 4px; font-size: 19px; }
  .veredicto p { margin: 0; font-size: 12px; color: #2a3a5c; }
  .areas { display: flex; gap: 8px; margin-top: 10px; }
  .area { flex: 1; background: #fff; border-radius: 10px; padding: 8px 10px; border-left: 5px solid; }
  .area .n { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-weight: 800; font-size: 13px; }
  .area .r { font-size: 10.5px; color: #5b6784; margin-top: 3px; line-height: 1.35; }
  .sem { white-space: nowrap; font-size: 10px; font-weight: 800; border-radius: 10px; padding: 2px 8px; }
  .dos { display: flex; gap: 12px; margin-top: 12px; }
  .dos > .seccion { flex: 1; margin-top: 0; }
  .lista { margin: 0; padding: 8px 14px 10px 30px; }
  .lista li { font-size: 11.5px; line-height: 1.45; margin-bottom: 4px; }
  .monto { font-size: 22px; font-weight: 800; color: #1e7a3a; }
  .rango { position: relative; height: 12px; border-radius: 6px; background: #eef1f6; margin: 8px 0 4px; }
  .rango .r { position: absolute; top: 2px; bottom: 2px; border-radius: 4px; background: ${VERDE}; }
  .rango .m { position: absolute; top: -4px; width: 4px; height: 20px; margin-left: -2px; background: #0b2a5b; border-radius: 2px; }
  .celda { padding: 10px 14px; }
  td.doc { width: 42%; }
  td.doc div { margin-top: 3px; }
  /* En la vista previa del teléfono las columnas se apilan: lado a lado no caben y los textos se cortaban. */
  @media (max-width: 640px) {
    .dos, .areas, .fila, .ident-cuerpo, .resumen, .det-fila { flex-direction: column; }
    .foto { width: 100%; padding-right: 0; }
    .datos { border-left: 0; padding-left: 0; }
    .resumen > div + div { border-left: 0; padding-left: 0; margin-left: 0; margin-top: 12px; }
    .escala { flex: none; width: 100%; }
    .banda h1 { font-size: 19px; }
    .cab { flex-direction: column; }
    .barra-diag { display: none; }
    .banda { border-radius: 12px; }
  }
  .decision { border: 1.5px solid #d5deeb; border-radius: 12px; padding: 12px 14px; }
  .dec-cab { display: flex; gap: 16px; align-items: center; }
  .dec-puntaje { flex: 0 0 150px; text-align: center; border-right: 2px solid #d5deeb; padding-right: 14px; }
  .dec-puntaje .num { font-size: 40px; font-weight: 800; line-height: 1; }
  .dec-puntaje .num span { font-size: 16px; color: #5b6784; }
  .dec-puntaje .etq { font-weight: 800; font-size: 12px; margin-top: 4px; }
  .k { font-size: 10.5px; font-weight: 800; letter-spacing: .5px; color: #5b6784; }
  .dec-veredicto { flex: 1; }
  .dec-veredicto h2 { margin: 2px 0 4px; font-size: 19px; }
  .dec-veredicto p { margin: 0; font-size: 12px; color: #2a3a5c; }
  .senales { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
  .senal { font-size: 10.5px; font-weight: 700; border: 1px solid; border-radius: 10px; padding: 3px 9px; }
  .dec-fila { display: flex; justify-content: space-between; gap: 10px; padding: 4px 0; border-bottom: 1px solid #eef1f6; font-size: 12px; }
  .pasos { margin: 0; padding: 10px 14px 10px 32px; }
  .pasos li { font-size: 12px; line-height: 1.5; margin-bottom: 3px; }
  .colilla { page-break-before: always; break-before: page; }
  .corte { display: flex; align-items: center; gap: 8px; border-top: 2px dashed #9aa4b2; padding-top: 6px; margin: 4px 0 12px; color: #5b6784; font-size: 11px; font-weight: 700; }
  .colilla-cab { border-radius: 12px; padding: 12px 14px; background: linear-gradient(90deg,#0b2a5b,#123f87); color: #fff; }
  .colilla-cab .k { color: #9fd6ff; }
  .colilla-cab h2 { margin: 2px 0 4px; font-size: 18px; }
  .colilla-cab .placa { border-color: #fff; color: #fff; font-size: 14px; }
  .colilla-cab p { margin: 0; font-size: 11.5px; opacity: .92; }
  .colilla-grupos { columns: 2; column-gap: 14px; margin-top: 12px; }
  .grupo { break-inside: avoid; page-break-inside: avoid; border: 1px solid #d5deeb; border-radius: 10px; padding: 8px 10px; margin-bottom: 10px; }
  .grupo.propio { border-color: #f3df9c; background: #fffaf0; }
  .grupo-t { font-weight: 800; font-size: 12.5px; color: #0b2a5b; margin-bottom: 4px; }
  .item { display: flex; gap: 8px; align-items: flex-start; font-size: 11px; line-height: 1.4; padding: 3px 0; }
  .casilla { flex: none; width: 13px; height: 13px; border: 1.6px solid #1b2f57; border-radius: 3px; margin-top: 1px; }
  .anotar { display: flex; gap: 12px; margin-top: 4px; }
  .anotar div { flex: 1; font-size: 11px; color: #5b6784; }
  .anotar i, .notas i { display: block; border-bottom: 1px solid #9aa4b2; height: 20px; }
  .notas { margin-top: 10px; font-size: 11px; color: #5b6784; }
  @media (max-width: 640px) { .dec-cab { flex-direction: column; } .dec-puntaje { border-right: 0; padding-right: 0; } .colilla-grupos { columns: 1; } .anotar { flex-direction: column; } }
  .km-grafico { padding: 8px 10px 4px; }
  .km-leyenda { display: flex; align-items: center; gap: 6px; padding: 1px 4px; font-size: 10.5px; color: #5b6784; }
  .km-nota { padding: 6px 14px 4px; font-size: 11px; }
  .km-alerta { margin: 0 14px 10px; padding: 8px 10px; border-radius: 8px; background: #fde8e8; color: ${ROJO}; font-weight: 700; font-size: 11.5px; }
  .informe tr { page-break-inside: avoid; break-inside: avoid; }
</style></head>
<body><div class="informe"><div class="hoja">

  <div class="cab">
    <div class="marca"><img src="/repuestop_icon.png" alt=""/><div class="nombre">Repues<span>Top</span></div></div>
    <div class="barra-diag"></div>
    <div class="banda">
      ${ic(I.portapapeles, 44, '#ffffff')}
      <div><h1>Informe del Vehículo</h1><p>Evaluación para la compra · Estado de Repuestos · Documentos · Valor de mercado · Historial</p></div>
    </div>
  </div>
  ${legal ? avisoLegal(legal) : ''}

  <div class="fila nobreak">
    <div class="tarjeta ident">
      <div class="tarjeta-cab">${ic(I.auto, 24, '#0b2a5b')} Identificación del Vehículo</div>
      <div class="ident-cuerpo">
        <div class="foto">
          ${imagen ? `<img src="${esc(imagen)}" alt=""/>` : SILUETA}
          <div class="modelo">${esc(modelo)}</div>
          ${ficha.version ? `<div class="version">${esc(ficha.version)}</div>` : ''}
        </div>
        <div class="datos"><table>
          ${filaDato('Patente', `<span class="placa">${esc(ficha.patente)}</span>`)}
          ${filaDato('Marca y modelo', `<b>${esc(modelo)}</b>`)}
          ${filaDato('Tipo', esc(ficha.carroceria ?? '—'))}
          ${filaDato('Año', esc(ficha.anio ?? '—'))}
          ${filaDato('Combustible', esc(ficha.combustible ?? '—'))}
          ${filaDato('Color', esc(ficha.color ?? '—'))}
          ${filaDato('Kilometraje actual', ficha.kmActual != null ? esc(formatKm(ficha.kmActual)) : 'Sin dato')}
        </table></div>
      </div>
    </div>
    <div class="tarjeta lateral">
      <div class="lat-item">${ic(I.calendario, 30, '#0b2a5b')}<div><div class="t">Fecha del informe:</div><div>${esc(fechaLarga(hoy))}</div></div></div>
      <div class="lat-sep"></div>
      <div class="lat-item">${ic(I.velocimetro, 30, '#0b2a5b')}<div><div class="t">Próxima mantención sugerida:</div>
        ${proxima ? `<div class="sub" style="margin-top:2px">${esc(proxima.nombre)}</div><span class="chip">${esc(proximaTexto(proxima))}</span>` : '<span class="chip">Sin datos</span>'}
      </div></div>
    </div>
  </div>

  <div class="fila">
    <div class="tarjeta vida nobreak${ficha.mantenciones.length > 9 ? ' compacta' : ''}">
      <div class="tarjeta-cab">${ic(I.engranaje, 26, '#0b2a5b')} Estado y Vida Útil de Principales Repuestos</div>
      ${
        ficha.mantenciones.length === 0
          ? '<p class="vacio">El dueño aún no registra el estado de sus piezas.</p>'
          : `<table><thead><tr><th>Componente</th><th style="text-align:center">Vida útil</th><th>Progreso</th></tr></thead><tbody>${ficha.mantenciones.map(filaVida).join('')}</tbody></table>`
      }
    </div>
    <div class="tarjeta deterioro nobreak">
      <div class="tarjeta-cab">${ic(I.barras, 26, '#0b2a5b', 'stroke-width="3.2"')} Nivel General de Deterioro</div>
      <div class="det-cuerpo">
        <div class="det-fila">
          <div class="medidor">${medidor(det)}<div class="num">${det == null ? '—' : `${det}%`}</div><div class="etq">Deterioro General</div></div>
          <div class="escala">
            <div style="background:#e7f5ea"><span class="punto" style="background:${VERDE}">${ic(I.check, 14, '#fff', 'stroke-width="3"')}</span><span><b>0% – 30%</b><br/>Buen estado</span></div>
            <div style="background:#fff5d9"><span class="punto" style="background:#f2b705">${ic(I.check, 14, '#fff', 'stroke-width="3"')}</span><span><b>31% – 60%</b><br/>Deterioro moderado</span></div>
            <div style="background:#fde8e8"><span class="punto" style="background:${ROJO}">${ic(I.check, 14, '#fff', 'stroke-width="3"')}</span><span><b>61% – 100%</b><br/>Deterioro alto (requiere atención)</span></div>
          </div>
        </div>
        <div class="estado">
          <span class="marco">${ic(estado.tone === 'red' ? I.alerta : I.check, 20, '#fff', 'stroke-width="3"')}</span>
          <div><div class="t">Estado general: ${esc(estado.label)}</div><div class="sub" style="font-size:11.5px;color:#2a3a5c">${esc(
            ficha.saludPuntaje == null
              ? 'El dueño aún no registra mantenciones.'
              : `Salud ${ficha.saludPuntaje}/100, según cuánto le queda a cada mantención registrada.`,
          )}</div></div>
        </div>
      </div>
    </div>
  </div>

  <div class="html2pdf__page-break"></div>
  ${evaluacionCompra(ficha, pedido, hoy, sinLegal, legal)}

  <div class="seccion historial">
    <div class="seccion-cab">${ic(I.herramientas, 24, '#ffffff')} Historial de Reparaciones y Mantenciones</div>
    ${
      !conHistorial
        ? '<p class="vacio">El dueño compartió solo la ficha: el historial de reparaciones no está incluido en este informe.</p>'
        : historial.length === 0
          ? '<p class="vacio">El vehículo aún no tiene reparaciones ni mantenciones registradas.</p>'
          : `<table class="tabla"><thead><tr>
              <th>${ic(I.calendario, 16, '#0b2a5b')}Fecha</th>
              <th>${ic(I.engranaje, 16, '#0b2a5b')}Trabajo Realizado</th>
              <th>${ic(I.caja, 16, '#0b2a5b')}Repuestos Utilizados</th>
              <th>${ic(I.carro, 16, '#0b2a5b')}Lugar / Taller</th>
              <th>${ic(I.documento, 16, '#0b2a5b')}Informe del Taller</th>
            </tr></thead><tbody>${historial.map((r) => filaHistorial(r, nombres)).join('')}</tbody></table>`
    }
  </div>

  <div class="seccion nobreak">
    <div class="seccion-cab">${ic(I.portapapeles, 24, '#ffffff')} Resumen Técnico Final</div>
    <div class="resumen">
      <div><div class="t">${ic(I.checkCaja, 24, '#1460d0')} Conclusión:</div><p>${esc(conclusion(ficha, pedido, sinLegal))}</p></div>
      <div><div class="t">${ic(I.diana, 24, '#1460d0')} Recomendaciones:</div><ul>${recs.map((r) => `<li>${esc(r)}</li>`).join('')}</ul></div>
    </div>
  </div>

  ${pasosCompra()}

  <div class="pie nobreak">
    <span>${ic(I.auto, 26, '#0b2a5b')} Informe generado por <b>Repues<span style="color:#1460d0">Top</span></b></span>
    <span class="sep"></span>
    <span>${ic(I.calendario, 22, '#0b2a5b')} Fecha de generación: ${esc(fechaLarga(hoy))}</span>
  </div>
  <p class="aviso">Datos registrados por el dueño del vehículo y por talleres en RepuesTop${conHistorial ? '' : ' (el dueño compartió solo la ficha)'}; valores de mercado y tasación fiscal de fuentes externas. Este informe orienta la compra: no es una certificación mecánica ni legal. Antes de pagar, pide el certificado de anotaciones vigentes del Registro Civil y una inspección precompra.</p>

  <div class="html2pdf__page-break"></div>
  ${colillaRevision(ficha, hoy)}

</div></div></body></html>`;
}

/**
 * El mismo informe cuando el dueño no comparte su Garage: va la situación legal, y del estado y el valor se dice que no los
 * comparte.
 */
export function construirInformeSinFichaHtml(legal: LegalPagado, { imagen = null, hoy = new Date() }: { imagen?: string | null; hoy?: Date } = {}): string {
  const base = construirInformeHtml({ patente: legal.patente ?? '', mantenciones: [], registros: [], nivel: 'FICHA' } as unknown as FichaGarage, hoy);
  const estilo = (base.match(/<style>[\s\S]*?<\/style>/) ?? [''])[0];
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Informe del Vehículo N.º ${esc(legal.id)}</title>
${estilo}</head>
<body><div class="informe"><div class="hoja">
  <div class="cab">
    <div class="marca"><img src="/repuestop_icon.png" alt=""/><div class="nombre">Repues<span>Top</span></div></div>
    <div class="barra-diag"></div>
    <div class="banda">${ic(I.portapapeles, 44, '#ffffff')}
      <div><h1>Informe del Vehículo</h1><p>N.º ${esc(legal.id)} · Datos del ${esc(fechaDatos(legal))}</p></div>
    </div>
  </div>
  <div class="nobreak" style="display:flex;align-items:center;gap:18px;margin:14px 0">
    <div style="width:200px;text-align:center">${imagen ? `<img src="${esc(imagen)}" alt="" style="max-width:200px;max-height:120px"/>` : SILUETA}</div>
    <div><h2 style="margin:0;font-size:22px;color:#0b2a5b">${esc(legal.titulo)}</h2>
      <p class="sub" style="margin:4px 0 0">${legal.patente ? `Patente ${esc(legal.patente)}` : 'Pedido desde un aviso de venta: la patente no se muestra.'}</p></div>
  </div>
  <div class="compra">${avisoLegal(legal)}${tablaLegal(legal)}
    <div class="seccion nobreak" style="margin-top:12px">
      <div class="seccion-cab">${ic(I.herramientas, 22, '#ffffff')} Estado y valor · No incluido</div>
      <p class="sub" style="padding:8px 10px;margin:0">Este informe no trae las mantenciones, el estado de las piezas ni el valor. Pídele al dueño que abra su Garage en RepuesTop o llévalo a un mecánico antes de comprar.</p>
    </div></div>
  <div class="pie nobreak">
    <span>${ic(I.auto, 26, '#0b2a5b')} Informe generado por <b>Repues<span style="color:#1460d0">Top</span></b></span>
    <span class="sep"></span>
    <span>${ic(I.calendario, 22, '#0b2a5b')} Fecha de generación: ${esc(fechaLarga(hoy))}</span>
  </div>
  <p class="aviso">Datos de fuentes externas a la fecha indicada en cada uno; pueden haber cambiado. Antes de pagar, pide el certificado de anotaciones vigentes del Registro Civil: es la prueba oficial de prendas y prohibiciones.</p>
</div></div></body></html>`;
}
