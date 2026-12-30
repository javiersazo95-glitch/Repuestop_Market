import { useCallback, useEffect, useRef, useState } from 'react';
import { getVehicleSuggestionsApi } from '../services/api';

/**
 * Sugerencias "para vehículo" de los buscadores de repuestos: "Aceite de caja para Toyota Yaris 2013-2025".
 * Mucha gente escribe el repuesto seguido de su vehículo y casi no espera a que cargue la sugerencia, así que:
 *  - lo ya sugerido se filtra al instante con lo recién escrito y el texto ya consultado sale de la caché;
 *  - la consulta sale casi sin espera y una respuesta vieja nunca pisa a la nueva (se cancela);
 *  - `settle()` deja esperar la última consulta por si la persona busca antes de que carguen.
 * Mismo comportamiento que el de la app móvil.
 */
export const SUGGESTION_DEBOUNCE_MS = 70;
const MIN_LENGTH = 2;
const MAX_CACHE = 120;

export function normalizeSearchText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Lo ya sugerido, filtrado con lo recién escrito (para que al agregar una letra no haya que esperar). */
export function narrowSuggestions(previous, text) {
  const words = normalizeSearchText(text).split(' ').filter(Boolean);
  if (!words.length) return [];
  return previous.filter((suggestion) => {
    const haystack = normalizeSearchText(`${suggestion.etiqueta} ${suggestion.marca || ''} ${suggestion.modelo || ''}`);
    return words.every((word) => word === 'para' || haystack.includes(word));
  });
}

/** Año escrito junto al vehículo ("aceite de caja yaris 2015"): se usa al aplicar el filtro. */
export function typedYear(text) {
  const match = String(text || '').match(/\b(19[89]\d|20[0-3]\d)\b/);
  return match ? Number(match[1]) : undefined;
}

/**
 * El auto que la persona escribió, según la mejor sugerencia; `null` si solo escribió un repuesto.
 * - Con la marca escrita vale la sugerencia entera.
 * - Con solo el modelo ("amortiguador yaris") va sin marca: el servidor la adivina y puede errar ("206" → Kenbo 206).
 * - El modelo a secas ("yaris") no cuenta: buscar el texto trae todos sus repuestos y la sugerencia, una sola pieza.
 */
export function typedVehicle(suggestion, text) {
  const typed = normalizeSearchText(text);
  const brand = normalizeSearchText(suggestion?.marca);
  const model = normalizeSearchText(suggestion?.modelo);
  const anio = typedYear(text);
  const modeloEscrito = Boolean(model) && ` ${typed} `.includes(` ${model} `);
  if (brand && typed.includes(brand)) return { marca: suggestion.marca, modelo: suggestion.modelo, anio, modeloEscrito };
  if (!modeloEscrito) return null;
  const part = ` ${typed} `.replace(` ${model} `, ' ').split(' ').filter((word) => word && word !== 'para' && word !== String(anio));
  return part.length ? { modelo: suggestion.modelo, anio, modeloEscrito } : null;
}

/** ¿El auto escrito es otro que el que la persona tiene elegido? Entonces manda el escrito, o vería repuestos del auto equivocado. */
export function isOtherVehicle(active, vehicle) {
  if (!active || !vehicle) return false;
  const model = vehicle.modeloEscrito === false ? '' : normalizeSearchText(vehicle.modelo);
  if (model) return !` ${normalizeSearchText(active.modelo)} `.includes(` ${model} `);
  return Boolean(vehicle.marca) && normalizeSearchText(active.marca) !== normalizeSearchText(vehicle.marca);
}

const cacheKey = (text, vehicle = {}) => [normalizeSearchText(text), vehicle.marca || '', vehicle.modelo || '', vehicle.anio || ''].join('|');

export function useVehicleSuggestions(text, { vehicle, enabled = true } = {}) {
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const cache = useRef(new Map());
  const previous = useRef([]);
  const inFlight = useRef({ key: '', promise: Promise.resolve([]) });
  const vehicleKey = `${vehicle?.marca || ''}|${vehicle?.modelo || ''}|${vehicle?.anio || ''}`;

  useEffect(() => {
    const clean = String(text || '').trim();
    if (!enabled || normalizeSearchText(clean).length < MIN_LENGTH) {
      previous.current = [];
      setSuggestions([]);
      setLoading(false);
      return undefined;
    }

    const key = cacheKey(clean, vehicle);
    const cached = cache.current.get(key);
    if (cached) {
      previous.current = cached;
      setSuggestions(cached);
      setLoading(false);
      return undefined;
    }

    setSuggestions(narrowSuggestions(previous.current, clean));
    setLoading(true);

    const controller = new AbortController();
    const timer = setTimeout(() => {
      const promise = getVehicleSuggestionsApi({ q: clean, ...vehicle, signal: controller.signal })
        .then((result) => {
          const list = Array.isArray(result) ? result : [];
          if (cache.current.size >= MAX_CACHE) cache.current.delete(cache.current.keys().next().value);
          cache.current.set(key, list);
          if (!controller.signal.aborted) {
            previous.current = list;
            setSuggestions(list);
            setLoading(false);
          }
          return list;
        })
        .catch(() => {
          // Las sugerencias son un extra: si falla, se queda lo filtrado y se puede buscar igual.
          if (!controller.signal.aborted) setLoading(false);
          return [];
        });
      inFlight.current = { key, promise };
    }, SUGGESTION_DEBOUNCE_MS);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
    // `vehicle` entra por vehicleKey: es un objeto nuevo en cada render.
  }, [text, enabled, vehicleKey]); // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * Devuelve las sugerencias del texto actual: espera la consulta en curso o, si aún no salía (Enter muy rápido), la hace.
   * `anyVehicle`: sin atarlas al vehículo de la pantalla, para reconocer otro auto escrito.
   */
  const settle = useCallback(async ({ anyVehicle = false } = {}) => {
    const clean = String(text || '').trim();
    const fixed = anyVehicle ? undefined : vehicle;
    const key = cacheKey(clean, fixed);
    const cached = cache.current.get(key);
    if (cached) return cached;
    if (inFlight.current.key === key) return inFlight.current.promise;
    if (!enabled || normalizeSearchText(clean).length < MIN_LENGTH) return [];
    return getVehicleSuggestionsApi({ q: clean, ...fixed }).then((list) => (Array.isArray(list) ? list : [])).catch(() => []);
  }, [text, enabled, vehicleKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return { suggestions, loading, settle };
}
