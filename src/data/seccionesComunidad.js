import { CarFront, MessagesSquare, Trophy, Users } from 'lucide-react';
import { ROUTES } from '../routes/paths';

/** Las cuatro secciones de la Comunidad: la barra del encabezado, la del celular y la portada. */
export const SECCIONES = [
  { id: 'publicaciones', nombre: 'Publicaciones', icono: MessagesSquare, to: ROUTES.community },
  { id: 'concursos', nombre: 'Concursos', icono: Trophy, to: ROUTES.contests },
  { id: 'vehiculos', nombre: 'Autos en venta', icono: CarFront, to: ROUTES.vehicles },
  { id: 'personas', nombre: 'Personas', icono: Users, to: ROUTES.people },
];

/** La sección de una dirección de la Comunidad; lo que no es de otra (una publicación) es de Publicaciones. */
export const seccionDe = (pathname) => SECCIONES.slice(1).find((s) => pathname === s.to || pathname.startsWith(`${s.to}/`))?.id ?? 'publicaciones';
