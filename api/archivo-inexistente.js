// Funcion de Vercel para lo que falta en /assets/ (29-dic).
//
// `vercel.json` guarda /assets/ un año en el navegador y esa cabecera sale tambien en los 404: tras
// volver a un deploy anterior, quien ya hubiera recibido "no existe" se quedaba sin ese archivo.
// La cabecera de una funcion le gana a la de `vercel.json`, asi que aqui se responde sin guardar.
// El rewrite solo llega aqui si el archivo no existe: los que existen se sirven antes.

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.status(404).send('Archivo no encontrado');
}
