// Solo una respuesta clara del servidor significa "esta publicacion no existe": 404 (o 400 si
// el enlace trae un id invalido). Un corte de red, un tiempo agotado o un 5xx son pasajeros: si
// se tratan igual, la pagina pide noindex y Google saca del buscador un repuesto publicado
// (paso el 27-nov-2026 con cinco fichas).
const ESTADOS_NO_PUBLICADO = [400, 404, 410];

export function esNoPublicado(error) {
  return ESTADOS_NO_PUBLICADO.includes(error?.status);
}
