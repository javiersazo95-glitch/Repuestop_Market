/**
 * Contenido de las páginas de beneficios por perfil (`/beneficios/tiendas` y `/beneficios/talleres`),
 * pensadas para enlazarse desde la publicidad de cada público. Solo dice lo que la plataforma ya hace:
 * nada de promesas de posición en Google. Los planes de cada perfil están en `planesTienda.js` y
 * `planesTaller.js`; sus precios y topes vienen del servidor.
 *
 * Ideas tomadas de las referencias: abrir con lo que el comprador usa (la compatibilidad por patente),
 * un resumen arriba, «para quién es» y «cuándo no te conviene», y un ejemplo de cálculo del costo.
 */

export const PERFILES = {
  tiendas: {
    clave: 'tiendas',
    etiqueta: 'Para casas de repuestos',
    titulo: 'El comprador escribe su patente.',
    tituloFuerte: 'Tú vendes el repuesto.',
    subtitulo: 'Crea tu tienda, publica tu catálogo y llega a compradores de todo Chile.',
    cta: 'Crear mi tienda',
    pasosTitulo: 'Así llegas a vender',
    cierre: '¿Listo para que te encuentren por patente?',
    pasos: [
      { titulo: 'Crea tu cuenta', texto: 'Registras tu tienda y subes los documentos que acreditan tu negocio.' },
      { titulo: 'Te verificamos', texto: 'Revisamos tus documentos y te avisamos cuando tu tienda esté aprobada.' },
      { titulo: 'Publica y vende', texto: 'Cargas tu inventario, activas tu plan y empiezas a recibir pedidos y cotizaciones.' },
    ],
    paraQuien: [
      'Casas de repuestos y tiendas con inventario propio.',
      'Negocios con RUT y giro, que pueden emitir boleta o factura.',
      'Quien despacha, o entrega en tienda, dentro de plazos informados.',
    ],
    noConviene: [
      'Si no tienes el repuesto en stock o no puedes despacharlo a tiempo.',
      'Si no puedes emitir boleta o factura por tus ventas.',
      'Si buscas cerrar las ventas por fuera de RepuesTop: no está permitido cuando el contacto nace en la plataforma.',
    ],
    preguntas: [
      ['¿Cuánto tarda mi tienda en estar publicada?', 'Depende de que tus documentos estén completos. Cuando los aprobamos, activas tu tienda y se publica.'],
      ['¿Puedo vender repuestos usados?', 'Sí, indicando su condición real y cumpliendo las reglas de la plataforma para productos usados y reacondicionados.'],
      ['¿Cuándo recibo el dinero de mis ventas?', 'Una vez entregado el pedido y sin reclamos vigentes, lo retiras por transferencia bancaria.'],
      ['¿Hay límite de productos?', 'Depende del plan: hasta 5.000 en el Básico, hasta 20.000 en el Medio y sin límite en el Avanzado.'],
    ],
  },
  talleres: {
    clave: 'talleres',
    etiqueta: 'Para talleres y servicios automotrices',
    titulo: 'Que te encuentre quien busca',
    tituloFuerte: 'un taller cerca de él.',
    subtitulo: 'Perfil público, reservas de hora en línea y fallas de compradores listas para diagnosticar.',
    cta: 'Registrar mi taller',
    pasosTitulo: 'Así llegan los clientes',
    cierre: '¿Listo para recibir citas?',
    pasos: [
      { titulo: 'Registra tu taller', texto: 'Creas tu cuenta y acreditas tu servicio automotriz.' },
      { titulo: 'Completa tu perfil', texto: 'Agregas tus servicios y precio desde, fotos, marcas y horario.' },
      { titulo: 'Recibe citas', texto: 'Los clientes te encuentran y reservan hora contigo.' },
    ],
    paraQuien: [
      'Talleres mecánicos y servicios automotrices con atención en un local.',
      'Quien atiende por hora y puede cumplir los horarios que publica.',
      'Quien quiere clientes nuevos de su comuna y de las comunas cercanas.',
    ],
    noConviene: [
      'Si no puedes atender las citas en los horarios que publicas.',
      'Si no puedes acreditar tu servicio con los documentos que pedimos.',
      'Si buscas llevarte los datos de los clientes para tratarlos fuera de la plataforma.',
    ],
    preguntas: [
      ['¿Los clientes pagan a RepuesTop?', 'No. El servicio se paga directamente al taller, y RepuesTop no cobra comisión por tus trabajos.'],
      ['¿Hay límite de servicios publicados?', 'Depende del plan: hasta 10 en el Básico, hasta 30 en el Medio y hasta 60 en el Avanzado.'],
      ['¿Quién fija los precios?', 'Tú. Los precios «desde» son referenciales y tú confirmas el valor final al revisar el vehículo.'],
      ['¿Cómo recibo las citas?', 'Los clientes reservan desde tu perfil y tú las confirmas. El contacto por WhatsApp se abre una vez agendada la cita.'],
      ['¿Qué es el código de referido?', 'Es tu código para invitar a compradores. Al registrarse suficientes con él, ganas períodos gratis de tu plan.'],
    ],
  },
};
