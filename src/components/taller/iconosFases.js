import { CarFront, Gauge, KeyRound, ListChecks, PackageCheck, Stethoscope, Wrench } from 'lucide-react';

/** El ícono de cada fase del trabajo (`utils/avanceTrabajo`); una fase desconocida lleva el de la checklist. */
const ICONOS = { recepcion: KeyRound, diagnostico: Stethoscope, repuestos: PackageCheck, reparacion: Wrench, pruebas: Gauge, entrega: CarFront };
export const iconoFase = (id) => ICONOS[id] || ListChecks;
