/**
 * Contenido de las páginas de beneficios por perfil (`/beneficios/tiendas` y `/beneficios/talleres`),
 * pensadas para enlazarse desde la publicidad de cada público. Solo dice lo que la plataforma ya hace:
 * nada de promesas de posición en Google ni de funciones que aún no existen. Los precios no se escriben
 * aquí: salen del plan vigente (tiendas) o de los parámetros del mantenedor (talleres).
 *
 * Ideas tomadas de las referencias: abrir con lo que el comprador usa (la compatibilidad por patente),
 * un resumen arriba, «para quién es» y «cuándo no te conviene», y un ejemplo de cálculo del costo.
 */

export const PERFILES = {
  tiendas: {
    clave: 'tiendas',
    etiqueta: 'Para casas de repuestos',
    titulo: 'El comprador escribe su patente. Tú vendes el repuesto.',
    subtitulo: 'RepuesTop te pone frente a quien ya sabe qué auto tiene y qué pieza necesita.',
    cta: 'Crear mi tienda',
    secundario: 'Ver cuánto recibes por venta',
    imagen: '/about-assets/busqueda-real.webp',
    imagenAlt: 'Resultados de RepuesTop para un Toyota Yaris: doce repuestos compatibles con su patente',
    imagenAncho: 1096,
    imagenAlto: 782,
    pasosTitulo: 'Así llegas a vender',
    cierre: '¿Listo para que te encuentren por patente?',
    beneficios: [
      { icono: 'car', titulo: 'Te encuentran por patente', texto: 'El comprador escribe su patente y ve solo lo compatible con su vehículo, incluidos tus repuestos universales.' },
      { icono: 'store', titulo: 'Tu página, a tu manera', texto: 'Portada, color, aviso, historia de tu tienda y repuestos destacados. La compartes con un enlace o con un QR para el local.' },
      { icono: 'shield', titulo: 'Cobras con respaldo', texto: 'El comprador paga con Flow dentro de la plataforma, tú retiras por transferencia y RepuesTop media si hay un reclamo.' },
      { icono: 'sheet', titulo: 'Carga tu catálogo fácil', texto: 'Con tu planilla de Excel, o te ayudamos a cargarla. Sin límite de productos.' },
      { icono: 'chat', titulo: 'Cotizaciones y chat', texto: 'Respondes cotizaciones y conversas con el comprador antes de la venta, todo dentro de RepuesTop.' },
      { icono: 'spark', titulo: 'Repuestín te recomienda', texto: 'El asistente recomienda tu tienda cuando alguien busca algo de lo que tú vendes.' },
      { icono: 'search', titulo: 'Ficha pública propia', texto: 'Tu tienda y tus repuestos tienen una ficha pública que Google puede encontrar.' },
      { icono: 'star', titulo: 'Destaca lo que más vendes', texto: 'Con Monedas, que son opcionales, puedes impulsar tus repuestos a Top Ventas.' },
    ],
    pasos: [
      { titulo: 'Crea tu cuenta', texto: 'Registras tu tienda y subes los documentos que acreditan tu negocio.' },
      { titulo: 'Te verificamos', texto: 'Revisamos tus documentos y te avisamos cuando tu tienda esté aprobada.' },
      { titulo: 'Publica y vende', texto: 'Cargas tu inventario, activas tu tienda y empiezas a recibir pedidos y cotizaciones.' },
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
      ['¿Hay límite de productos?', 'No. Puedes publicar todo tu catálogo.'],
    ],
  },
  talleres: {
    clave: 'talleres',
    etiqueta: 'Para talleres y servicios automotrices',
    titulo: 'Que te encuentre quien busca un taller cerca de él.',
    subtitulo: 'Perfil público, reservas de hora en línea y fallas de compradores listas para diagnosticar.',
    cta: 'Registrar mi taller',
    secundario: 'Ver cómo llegan los clientes',
    imagen: '/about-assets/mecanico-taller.webp',
    imagenAlt: 'Mecánico revisando el motor de un auto en un taller',
    imagenAncho: 1440,
    imagenAlto: 810,
    pasosTitulo: 'Así llegan los clientes',
    cierre: '¿Listo para recibir citas?',
    beneficios: [
      { icono: 'pin', titulo: 'Aparece en el buscador', texto: 'Los clientes filtran los talleres por marca de su vehículo y por cercanía, y ven tus servicios y tu precio «desde».' },
      { icono: 'calendar', titulo: 'Reservas en línea', texto: 'El cliente te pide hora desde tu perfil y tú confirmas la cita.' },
      { icono: 'stetho', titulo: 'Responde fallas', texto: 'Los compradores registran la falla de su vehículo y tú los orientas con tu diagnóstico.' },
      { icono: 'whatsapp', titulo: 'Contacto directo', texto: 'Una vez agendada la cita, el cliente puede escribirte por WhatsApp.' },
      { icono: 'badge', titulo: 'Taller acreditado', texto: 'Tu perfil muestra que tu servicio fue revisado, lo que da confianza a quien aún no te conoce.' },
      { icono: 'users', titulo: 'Gana por recomendar', texto: 'Cuando compradores se registran con tu código, ganas períodos gratis de tu plan.' },
    ],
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
      ['¿Quién fija los precios?', 'Tú. Los precios «desde» son referenciales y tú confirmas el valor final al revisar el vehículo.'],
      ['¿Cómo recibo las citas?', 'Los clientes reservan desde tu perfil y tú las confirmas. El contacto por WhatsApp se abre una vez agendada la cita.'],
      ['¿Qué es el código de referido?', 'Es tu código para invitar a compradores. Al registrarse suficientes con él, ganas períodos gratis de tu plan.'],
    ],
  },
};
