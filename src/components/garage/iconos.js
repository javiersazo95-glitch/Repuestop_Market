import {
  AlertTriangle, AudioLines, Battery, BatteryCharging, BadgeDollarSign, Bot, Calendar, Car, CarFront, CircleDot, CircleGauge, ClipboardCheck, Cog, Disc3, Droplet, Factory, Fan, FileBadge, FileText, Filter,
  Gavel, Gem, GraduationCap, HeartPulse, KeyRound, Lightbulb, ListChecks, Lock, Megaphone, PiggyBank, Receipt, Search, ShieldCheck, SlidersHorizontal, SprayCan, Store, Thermometer, Users, Warehouse, Wind, Wrench, Zap,
} from 'lucide-react';

/** Las zonas del auto, por su id (`utils/garage/piezas`). */
export const ICONO_ZONA = { MOTOR: Cog, REFRIGERACION: Thermometer, ELECTRICO: BatteryCharging, CABINA: Wind, FRENOS: Disc3, NEUMATICOS: CircleDot };

const ICONO_PIEZA = {
  ACEITE_MOTOR: Droplet, FILTRO_ACEITE: Filter, FILTRO_AIRE: Wind, FILTRO_POLEN: Fan, PASTILLAS: Disc3, DISCOS: Disc3, LIQUIDO_FRENOS: Droplet, BUJIAS: Zap,
  REFRIGERANTE: Thermometer, DISTRIBUCION: Cog, SUSPENSION: Wrench, BATERIA: Battery, NEUMATICOS: CircleDot,
};
export const iconoPieza = (codigo) => ICONO_PIEZA[codigo] || Wrench;

export const ICONO_PUNTO = {
  REVISION_TECNICA: ClipboardCheck, SOAP: ShieldCheck, PERMISO_CIRCULACION: Car, MULTAS_TAG: CircleGauge, MULTAS_TRANSITO: Gavel, MULTAS_IMPAGAS: Receipt, ENCARGO_ROBO: Lock, RECALL: AlertTriangle, CAV: FileBadge,
};

export const ICONO_TEMA = {
  sintoma: HeartPulse, prioridad: ListChecks, estado: CarFront, taller: Wrench, buscar: Search, encargar: Megaphone, falla: AlertTriangle, documentos: FileText, vender: KeyRound, ahorro: PiggyBank, aprender: GraduationCap,
};

export const ICONO_DECLARADO = {
  duenos: Users, origen: Store, choques: AlertTriangle, uso: Car, mantencionEn: Wrench, comprobantes: Receipt, garantia: ShieldCheck, estacionamiento: Warehouse, llaves: KeyRound, modificaciones: SlidersHorizontal,
};

export const ICONO_CATEGORIA = {
  todo: Gem, preventivas: Calendar, aceite: Droplet, frenos: Disc3, bateria: Battery, neumaticos: CircleDot, luces: Lightbulb, diagnostico: AudioLines, compra: BadgeDollarSign, seguridad: ShieldCheck, modificaciones: Factory, estetica: SprayCan, mecanico: Bot,
};
