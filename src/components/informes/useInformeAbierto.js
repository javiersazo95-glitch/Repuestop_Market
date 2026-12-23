import { useSearchParams } from 'react-router-dom';

/** El informe de `?informe=ID`; null en la lista. */
export default function useInformeAbierto() {
  const id = Number(useSearchParams()[0].get('informe'));
  return Number.isInteger(id) && id > 0 ? id : null;
}
