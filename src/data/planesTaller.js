/**
 * Presentación de los planes de talleres en /beneficios/talleres. Precios, rebaja, topes y si el plan se vende
 * salen de `/config/planes`; aquí solo van los nombres de las filas y el lema de cada plan.
 */
export const LEMAS_TALLER = {
  BASICO: { lema: 'Hazte visible en tu comuna' },
  MEDIO: { lema: 'Más clientes y que vuelvan', recomendado: true },
  AVANZADO: { lema: 'Máximo alcance' },
};

/** Las filas van en el mismo orden en los tres planes para compararlos de un vistazo. */
export const FILAS_PLAN_TALLER = [
  'Perfil en el buscador, con mapa',
  'Reservas de hora en línea',
  'Responder fallas de compradores',
  'WhatsApp con quien ya agendó',
  'Visitas de tu perfil',
  'Fotos de tu taller',
  'Prioridad como taller sugerido',
  'Recordatorios de mantención a tus clientes',
  'Aviso propio en tu perfil',
  'Destaca servicios en tu perfil',
  'Banner de promociones',
  'Publicidad pagada de tu taller',
  'Taller destacado en la portada',
  'Atención prioritaria',
];

const VISITAS = {
  CONTEO: 'Cuántas visitas tiene tu perfil',
  CITAS_Y_BUSQUEDAS: 'Visitas, citas y qué buscan',
  PIDEN_EN_TU_COMUNA: 'Visitas y lo que piden en tu comuna',
};

const n = (valor) => Number(valor) || 0;
const si = (valor) => (valor === 'SI' ? true : null);

/** Una entrada por fila: null = no la trae; true = el nombre de la fila; texto = el detalle del plan. */
export function incluyeTaller(b) {
  const destacados = n(b['servicios.destacados']);
  return [
    true, true, true, true,
    VISITAS[b['visitas.nivel']] || null,
    n(b['fotos.max']) ? `${n(b['fotos.max'])} fotos de tu taller` : null,
    n(b['sugerido.prioridad']) ? true : null,
    si(b['recordatorios.mantencion']),
    si(b['pagina.color_aviso']),
    destacados ? `Destaca ${destacados} servicios en tu perfil` : null,
    si(b['pagina.banner']),
    si(b['publicidad.pagada']),
    si(b['portada.destacada']),
    si(b['atencion.prioritaria']),
  ];
}

export const catalogoTaller = (b) => `Hasta ${n(b['servicios.max'])} servicios`;

export const INCLUIDO_EN_TODOS_TALLER = [
  'Sin comisión por tus trabajos', 'Perfil acreditado', 'Calificaciones de tus clientes', 'Meses gratis por recomendar',
];
