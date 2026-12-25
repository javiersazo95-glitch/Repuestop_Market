import React from 'react';
import { API_BASE_URL } from '../services/apiBaseUrl';
import { useDocumentTitle } from '../routes/useDocumentTitle';
import '../styles/integracion.css';

const BASE = API_BASE_URL.replace(/\/v1\/?$/, '/publica/v1');

const ejemplo = (texto) => <pre><code>{texto}</code></pre>;

/** Documentación pública de la API de integración (`/api/publica/v1`). Si cambia el contrato, cambia esta página. */
export default function DesarrolladoresPage() {
  useDocumentTitle('API de RepuesTop para tiendas');
  return (
    <main className="ig-doc">
      <h1>API de RepuesTop</h1>
      <p>
        Conecta tu sistema de ventas o inventario para actualizar stock y precios y leer tus ventas. Disponible para
        tiendas con un plan activo y al día.
      </p>

      <h2>Cómo empezar</h2>
      <p>Entra con tu cuenta de tienda, abre «Mi plan» y toca «Crear clave». Envíala en la cabecera <code>X-Api-Key</code>.</p>
      <p>Úsala solo desde tu servidor: no la pongas en una página web ni en una app. Si se filtra, crea una nueva.</p>
      {ejemplo(`URL base: ${BASE}

curl -H "X-Api-Key: rt_tu_clave" ${BASE}/cuenta`)}

      <h2>Productos</h2>
      <h3>GET /productos?pagina=0&amp;tamano=100</h3>
      <p>Tus productos publicados en RepuesTop. Hasta 200 por página.</p>
      {ejemplo(`{
  "datos": [
    { "sku": "FIL-001", "nombre": "Filtro de aceite", "precio": 8990, "stock": 12, "activo": true }
  ],
  "pagina": 0,
  "hayMas": false
}`)}

      <h3>PUT /productos</h3>
      <p>
        Cambia <code>stock</code>, <code>precio</code> o ambos, por SKU. Hasta 500 productos por envío; manda solo lo que
        cambió. No crea ni borra productos. Los precios van en pesos chilenos, sin decimales.
      </p>
      <p>
        Para una venta hecha en tu local usa <code>restar</code> en vez de <code>stock</code>: descuenta esas unidades
        de lo que hay en RepuesTop, sin pisar lo que RepuesTop ya descontó por sus propias ventas. Si deja el stock bajo
        cero, queda en 0. No envíes <code>stock</code> y <code>restar</code> juntos.
      </p>
      {ejemplo(`{
  "productos": [
    { "sku": "FIL-001", "stock": 11 },
    { "sku": "PAS-204", "precio": 24990, "stock": 4 },
    { "sku": "BAT-090", "restar": 1 }
  ]
}

Respuesta:
{ "actualizados": 1, "rechazados": [ { "sku": "PAS-204", "motivo": "No existe un producto con ese SKU en tu inventario." } ] }`)}

      <h2>Ventas</h2>
      <h3>GET /ventas?desde=2026-12-01T00:00:00-03:00&amp;pagina=0</h3>
      <p>
        Ventas pagadas que cambiaron desde esa fecha, de la más antigua a la más nueva. Sin <code>desde</code>, los últimos
        7 días. Consulta cada pocos minutos usando el último <code>actualizadaAt</code> que recibiste; una venta puede
        repetirse, así que identifícala por <code>pedido</code>.
      </p>
      {ejemplo(`{
  "datos": [
    {
      "pedido": "RT-000123",
      "estado": "PAGADO",
      "pagadaAt": "2026-12-08T15:04:00-03:00",
      "actualizadaAt": "2026-12-08T15:04:00-03:00",
      "comprador": { "nombre": "Ana Pérez", "documento": "BOLETA", "rut": null, "razonSocial": null, "giro": null },
      "entrega": { "metodo": "Retiro en tienda", "direccion": null, "comuna": null, "region": null },
      "productos": [ { "sku": "FIL-001", "nombre": "Filtro de aceite", "cantidad": 1, "precioUnitario": 8990, "estado": "ACTIVO" } ]
    }
  ],
  "pagina": 0,
  "hayMas": false
}`)}
      <p>
        Usa los datos del comprador solo para facturar y entregar esa venta.
      </p>

      <h2>Avisos de venta</h2>
      <p>
        Registra la dirección de tu sistema en «Mi plan → Conecta tu sistema» y te enviamos cada venta al momento, con un{' '}
        <code>POST</code>. Hay dos eventos: <code>venta.pagada</code> y <code>venta.cancelada</code>. En la prueba, <code>evento</code> es{' '}
        <code>prueba</code> y <code>venta</code> viene vacía.
      </p>
      {ejemplo(`{
  "id": "4821",
  "evento": "venta.pagada",
  "enviadoAt": "2026-12-24T18:04:10Z",
  "venta": { "pedido": "RT-000123", "estado": "PAGADO", "productos": [ { "sku": "FIL-001", "cantidad": 1 } ] }
}`)}
      <ul>
        <li><code>venta</code> trae los mismos campos que <code>GET /ventas</code>.</li>
        <li>Responde con un código 200 a 299 en menos de 8 segundos. No seguimos redirecciones.</li>
        <li>Si no respondes, lo reintentamos durante casi dos días. La venta sigue siempre en <code>GET /ventas</code>.</li>
        <li>Un aviso puede llegar dos veces: ignora los <code>id</code> que ya procesaste.</li>
      </ul>
      <h3>Comprobar que el aviso es nuestro</h3>
      <p>
        Cada aviso trae la cabecera <code>X-RepuesTop-Firma: t=1798135450,v1=…</code>. Calcula el HMAC-SHA256 de{' '}
        <code>t.cuerpo</code> (el número, un punto y el cuerpo tal como llegó) con tu secreto y compáralo con <code>v1</code>. Rechaza los
        que tengan más de 5 minutos.
      </p>
      {ejemplo(`const [t, v1] = firma.split(',').map((p) => p.split('=')[1]);
const esperada = crypto.createHmac('sha256', SECRETO).update(t + '.' + cuerpo).digest('hex');
const valida = crypto.timingSafeEqual(Buffer.from(esperada), Buffer.from(v1));`)}

      <h2>Mantener el stock igual en los dos lados</h2>
      <p>Cuando vendes aquí, descontamos nuestro stock al instante. Para no vender dos veces la misma unidad:</p>
      <ol>
        <li>Descuenta cada venta al recibir su aviso. Si no usas avisos, lee <code>GET /ventas?desde=…</code> cada pocos minutos.</li>
        <li>Cuando vendas en tu local, envía <code>restar</code> con las unidades vendidas.</li>
        <li>Envía <code>stock</code> solo para corregir un conteo (por ejemplo, tras un inventario) y después de haber procesado las ventas del paso 1.</li>
      </ol>

      <h2>Errores y límites</h2>
      <table>
        <thead><tr><th>Código</th><th>Qué significa</th></tr></thead>
        <tbody>
          <tr><td>400 / 422</td><td>El envío está mal formado o tu cuenta está bloqueada; el mensaje lo explica.</td></tr>
          <tr><td>401</td><td>Clave inválida o revocada.</td></tr>
          <tr><td>403</td><td>Tu plan no incluye la API o no está al día.</td></tr>
          <tr><td>429</td><td>Más de 120 llamadas por minuto. Espera y reintenta.</td></tr>
        </tbody>
      </table>
    </main>
  );
}
