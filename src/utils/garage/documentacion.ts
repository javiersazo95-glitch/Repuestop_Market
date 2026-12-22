
import type { Antecedente, Documentacion, DocumentoVehiculo, TipoAntecedente, TipoArchivo, TipoDocumento } from '../../services/garageApi';
import type { StatusTone } from './base';
import { formatCLP } from './base';

/** Reglas de la vista "Documentación del vehículo": qué se muestra por cada punto legal y cómo se resume. */

export type PuntoId = TipoDocumento | TipoAntecedente | 'CAV';

type Icono = string;

export const PUNTOS: Record<PuntoId, { titulo: string; corto: string; icono: Icono; ayuda: string[] }> = {
  REVISION_TECNICA: {
    titulo: 'Revisión Técnica (PRT)',
    corto: 'Revisión técnica',
    icono: 'clipboard-check-outline',
    ayuda: ['Sin la revisión técnica al día el vehículo no puede circular.'],
  },
  SOAP: {
    titulo: 'SOAP',
    corto: 'SOAP',
    icono: 'shield-check-outline',
    ayuda: ['El seguro obligatorio se renueva con el permiso de circulación. Sin SOAP vigente no se puede circular.'],
  },
  PERMISO_CIRCULACION: {
    titulo: 'Permiso de Circulación',
    corto: 'Permiso circulación',
    icono: 'car-outline',
    ayuda: ['Se paga cada año (en marzo, en general). Sin él no se puede transferir ni circular.'],
  },
  MULTAS_TAG: {
    titulo: 'Multas por TAG',
    corto: 'Multas TAG',
    icono: 'highway',
    ayuda: [
      'Aquí van las multas por circular en autopista sin TAG u otro dispositivo.',
      'La deuda de peajes no está incluida: revísala en la autopista donde la tengas.',
    ],
  },
  MULTAS_TRANSITO: {
    titulo: 'Multas de Tránsito',
    corto: 'Multas tránsito',
    icono: 'gavel',
    ayuda: [
      'Partes empadronados en los juzgados de policía local.',
      'Hoy puedes verlas en el certificado de multas del Registro Civil (registrocivil.cl) con la patente.',
    ],
  },
  MULTAS_IMPAGAS: {
    titulo: 'Multas Impagas',
    corto: 'Multas impagas',
    icono: 'cash-multiple',
    ayuda: [
      'El total que habría que pagar antes de transferir.',
      'Las multas impagas quedan asociadas a la patente y no dejan renovar el permiso de circulación.',
    ],
  },
  ENCARGO_ROBO: {
    titulo: 'Encargo por Robo',
    corto: 'Encargo por robo',
    icono: 'lock-outline',
    ayuda: [
      'Si el vehículo tiene un encargo vigente, Carabineros puede requisarlo.',
      'Hoy lo ves en el certificado de anotaciones vigentes del Registro Civil.',
    ],
  },
  RECALL: {
    titulo: 'Llamados a revisión (recall)',
    corto: 'Recalls',
    icono: 'alert-decagram-outline',
    ayuda: [
      'Son campañas del fabricante para corregir una falla de seguridad, sin costo para ti.',
      'Si tu vehículo tiene un llamado pendiente, pide la revisión en un concesionario de la marca.',
    ],
  },
  CAV: {
    titulo: 'CAV',
    corto: 'CAV',
    icono: 'file-certificate-outline',
    ayuda: [
      'El certificado de anotaciones vigentes muestra el dueño, multas, prendas y encargo por robo.',
      'Tu PDF queda privado: solo lo ves tú.',
    ],
  },
};

export const FILAS: PuntoId[][] = [
  ['REVISION_TECNICA', 'SOAP', 'PERMISO_CIRCULACION'],
  ['MULTAS_TAG', 'MULTAS_TRANSITO', 'MULTAS_IMPAGAS'],
  ['ENCARGO_ROBO', 'RECALL', 'CAV'],
];

export const ARCHIVOS: { tipo: TipoArchivo; nombre: string }[] = [
  { tipo: 'CAV', nombre: 'Certificado de anotaciones vigentes (CAV)' },
  { tipo: 'REVISION_TECNICA', nombre: 'Revisión técnica' },
  { tipo: 'PERMISO_CIRCULACION', nombre: 'Permiso de circulación' },
  { tipo: 'SOAP', nombre: 'SOAP' },
];

export type Grupo = 'alDia' | 'porVencer' | 'problema' | 'adjuntar' | 'sinConsultar';

export type Punto = {
  id: PuntoId;
  tono: StatusTone;
  etiqueta: string;
  grupo: Grupo;
  /** El dato es una maqueta (fuente "ejemplo"): no corresponde al vehículo. */
  ejemplo?: boolean;
  /** Fecha o monto bajo el estado. */
  pie?: { icono: Icono; rotulo: string; valor: string };
};

/** Consulta pública y oficial de vehículos con encargo por robo (Carabineros, PDI y Registro Civil). */
export const AUTO_SEGURO_URL = 'https://www.autoseguro.gob.cl/';

/** Dónde sacar el CAV. El precio es referencial: confirmar en el sitio oficial. */
export const CAV_TRAMITE = {
  precio: 'Cuesta aproximadamente $1.560 (precio referencial; confírmalo antes de pagar).',
  url: 'https://www.registrocivil.cl',
  pasos: [
    'Entra a registrocivil.cl (o a la app Civil Digital) y busca los certificados de vehículos.',
    'Elige "Certificado de anotaciones vigentes" y escribe tu patente.',
    'Identifícate si te lo pide (ClaveÚnica) y paga en línea.',
    'Descarga el PDF y adjúntalo aquí. Con firma electrónica vale lo mismo que el de oficina.',
  ],
  oficina: 'También puedes pedirlo en una oficina del Registro Civil con la patente.',
};

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "30 abr 2027" a partir de "2027-04-30" (sin pasar por la zona horaria). */
export function fechaCorta(iso: string | null | undefined): string {
  const [a, m, d] = (iso ?? '').slice(0, 10).split('-').map(Number);
  return a && m && d ? `${d} ${MESES[m - 1]} ${a}` : '';
}

function puntoDocumento(id: TipoDocumento, d: DocumentoVehiculo | undefined): Punto {
  if (!d || d.estado === 'SIN_DATO' || !d.vence) {
    return { id, tono: 'neutral', etiqueta: 'Sin fecha', grupo: 'sinConsultar' };
  }
  const pie = {
    icono: 'calendar-month-outline' as const,
    rotulo: d.estimado ? 'Estimada' : d.estado === 'VENCIDO' ? 'Venció' : 'Vence',
    valor: fechaCorta(d.vence),
  };
  if (d.estado === 'VENCIDO') return { id, tono: 'red', etiqueta: 'Vencido', grupo: 'problema', pie };
  if (d.estado === 'PRONTO') return { id, tono: 'amber', etiqueta: 'Por vencer', grupo: 'porVencer', pie };
  return { id, tono: 'green', etiqueta: 'Vigente', grupo: 'alDia', pie };
}

export const FUENTE_EJEMPLO = 'ejemplo';

function puntoAntecedente(id: TipoAntecedente, a: Antecedente | undefined, actualizando?: boolean): Punto {
  const punto = puntoAntecedenteBase(id, a, actualizando);
  return a?.fuente === FUENTE_EJEMPLO ? { ...punto, ejemplo: true } : punto;
}

function puntoAntecedenteBase(id: TipoAntecedente, a: Antecedente | undefined, actualizando?: boolean): Punto {
  if (!a || a.estado === 'SIN_CONSULTA') {
    // Con fuente pero sin estado: la consulta no alcanza para asegurar que no haya nada.
    const etiqueta = actualizando ? 'Consultando…' : a?.fuente ? 'Sin confirmar' : id === 'RECALL' ? 'Sin consultar' : 'Próximamente';
    return { id, tono: 'neutral', etiqueta, grupo: 'sinConsultar' };
  }
  if (a.estado === 'SIN_REGISTROS') {
    // El de TAG son multas, no la deuda de peajes: "sin deudas" prometería de más.
    const etiqueta = id === 'ENCARGO_ROBO' ? 'No registra' : id === 'MULTAS_IMPAGAS' ? 'Sin deudas' : id === 'RECALL' ? 'Sin llamados' : 'Sin multas';
    return { id, tono: 'green', etiqueta, grupo: 'alDia' };
  }
  const cantidad = a.registros ? `${a.registros} ${a.registros === 1 ? 'registro' : 'registros'}` : '';
  return {
    id,
    tono: 'red',
    etiqueta: id === 'ENCARGO_ROBO' ? 'Con encargo' : id === 'RECALL' ? 'Con llamado' : 'Con deuda',
    grupo: 'problema',
    pie: a.monto ? { icono: 'cash', rotulo: cantidad || 'Total', valor: formatCLP(a.monto) } : undefined,
  };
}

export function armarPuntos(d: Documentacion): Record<PuntoId, Punto> {
  const doc = (t: TipoDocumento): Punto => {
    const punto = puntoDocumento(t, d.documentos.find((x) => x.tipo === t));
    // La fuente puede avisar que multas impagas bloquean el permiso aunque la fecha esté al día.
    const bloqueado = t === 'PERMISO_CIRCULACION' && d.antecedentes.some((a) => a.tipo === t && a.estado === 'CON_REGISTROS');
    return bloqueado ? { ...punto, tono: 'red', etiqueta: 'Bloqueado', grupo: 'problema' } : punto;
  };
  const ant = (t: TipoAntecedente) => puntoAntecedente(t, d.antecedentes.find((x) => x.tipo === t), d.actualizando);
  const cav = d.archivos.some((a) => a.tipo === 'CAV');
  return {
    REVISION_TECNICA: doc('REVISION_TECNICA'),
    SOAP: doc('SOAP'),
    PERMISO_CIRCULACION: doc('PERMISO_CIRCULACION'),
    MULTAS_TAG: ant('MULTAS_TAG'),
    MULTAS_TRANSITO: ant('MULTAS_TRANSITO'),
    MULTAS_IMPAGAS: ant('MULTAS_IMPAGAS'),
    ENCARGO_ROBO: ant('ENCARGO_ROBO'),
    RECALL: ant('RECALL'),
    CAV: cav
      ? { id: 'CAV', tono: 'green', etiqueta: 'Adjuntado', grupo: 'alDia' }
      : { id: 'CAV', tono: 'blue', etiqueta: 'Adjuntar CAV (PDF)', grupo: 'adjuntar' },
  };
}

/** La consulta guardada más antigua: lo que se muestra puede haber cambiado desde entonces. */
export function consultadoEl(d: Documentacion): string {
  const fechas = d.antecedentes.map((a) => a.consultadoAt).filter((f): f is string => !!f);
  return fechas.length ? fechaCorta(fechas.sort()[0]) : '';
}

export type ResumenLegal = {
  alDia: number;
  porVencer: number;
  problema: number;
  adjuntar: number;
  sinConsultar: number;
  /** (vigentes + por vencer) / puntos con dato; null si no hay ninguno. El CAV no cuenta. */
  cumplimiento: number | null;
  conDato: number;
  /** Algún punto es una maqueta: los números incluyen datos de ejemplo. */
  conEjemplo: boolean;
};

export function resumirPuntos(puntos: Record<PuntoId, Punto>): ResumenLegal {
  const lista = Object.values(puntos);
  const cuenta = (g: Grupo) => lista.filter((p) => p.grupo === g).length;
  const evaluados = lista.filter((p) => p.id !== 'CAV' && p.grupo !== 'sinConsultar');
  const cumplen = evaluados.filter((p) => p.grupo !== 'problema').length;
  return {
    alDia: cuenta('alDia'),
    porVencer: cuenta('porVencer'),
    problema: cuenta('problema'),
    adjuntar: cuenta('adjuntar'),
    sinConsultar: cuenta('sinConsultar'),
    cumplimiento: evaluados.length ? Math.round((cumplen * 100) / evaluados.length) : null,
    conDato: evaluados.length,
    conEjemplo: lista.some((p) => p.ejemplo),
  };
}
