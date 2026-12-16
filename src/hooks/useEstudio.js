import { useCallback, useEffect, useRef, useState } from 'react';
import { desplazamiento } from '../utils/estudioTienda';

const DURA_FIESTA = 6000;

/** Lo común de los editores por secciones (mis datos, mi taller): cuál está abierta, adónde bajar y cuándo celebra Repuestín. */
export function useEstudio(inicial) {
  const raizRef = useRef(null);
  const panelRef = useRef(null);
  const [seccion, setSeccion] = useState(inicial);
  const [fiesta, setFiesta] = useState(null);
  const [viendoHoja, setViendoHoja] = useState(false);

  useEffect(() => {
    if (!fiesta) return undefined;
    const espera = setTimeout(() => setFiesta(null), DURA_FIESTA);
    return () => clearTimeout(espera);
  }, [fiesta]);

  // Desde Repuestín o la vista previa, la sección puede haber quedado fuera de la pantalla.
  const abrir = useCallback((id) => {
    setSeccion(id);
    setViendoHoja(false);
    requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: desplazamiento(), block: 'nearest' }));
  }, []);

  // En el celular los mosaicos ocupan la pantalla: al tocar uno se baja hasta su formulario.
  const tocar = (id) => (window.matchMedia('(max-width: 767px)').matches ? abrir(id) : setSeccion(id));

  const celebrar = useCallback((texto) => {
    setFiesta({ n: Date.now(), texto });
    raizRef.current?.scrollIntoView({ behavior: desplazamiento(), block: 'start' });
  }, []);

  return { raizRef, panelRef, seccion, setSeccion, abrir, tocar, fiesta, celebrar, viendoHoja, setViendoHoja };
}
