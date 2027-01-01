/**
 * Textos legales de RepuesTop.
 *
 * ORIGEN: copiados de `mobile/constants/legal-texts.ts` del monorepo
 * (C:/ProyectoRepuestop/repuestop). Este repo es independiente, asi que NO hay
 * import compartido: si el texto cambia alla, hay que actualizarlo aqui.
 *
 * ADAPTACION A WEB: se reemplazaron las menciones a "la app" por "la Plataforma"
 * (el documento ahora cubre app y sitio web) y se agrego la seccion de cookies,
 * que en la app no aplicaba. Ambos cambios deben ser validados por un abogado
 * antes de publicar en produccion.
 */

/** Fecha de la version vigente, para mostrar en pantalla. */
export const LEGAL_VERSION = '1 de enero de 2027';

/**
 * Codigo estable de la misma version, el que viaja al backend y queda guardado en
 * RT_aceptacion_terminos. Va aparte de LEGAL_VERSION porque comparar el texto largo en
 * espanol entre web, app y backend es fragil: basta una tilde o un espacio distinto para
 * que la comparacion falle y se le pida re-aceptar a todo el mundo.
 *
 * Debe coincidir con `repuestop.legal.version-vigente` del backend y con
 * LEGAL_VERSION_CODE de la app.
 */
export const LEGAL_VERSION_CODE = '2027-01-01';

/**
 * Declaracion de la tienda de ser contribuyente de IVA (art. 3° bis LIVS, Circular SII 39 de
 * 2025): "corresponde al vendedor informar al operador su calidad de contribuyente de IVA". Sin
 * esta constancia, el IVA de las ventas de la tienda lo paga RepuesTop.
 *
 * Mismo texto y version que DECLARACION_IVA_TEXTO de la app (mobile/constants/legal-texts.ts) y
 * que PerfilProveedorService.DECLARACION_IVA_VERSION del backend.
 */
export const DECLARACION_IVA_VERSION = '2026-10-09';
export const DECLARACION_IVA_TEXTO =
  'Declaro que mi tienda es contribuyente del Impuesto al Valor Agregado (IVA), que emite boleta o factura por cada venta que realiza en RepuesTop, y que informaré a RepuesTop cualquier cambio en esa condición, como el término de giro.';

/**
 * O49 (28-sep): identificacion de la empresa operadora, exigida por el Reglamento de Comercio
 * Electronico (DS 6/2021, art. 7: razon social, RUT, domicilio, contacto y representante legal)
 * y por la ley de datos personales (responsable del tratamiento). Se usa en los tres documentos
 * y en el pie del sitio. Mismos datos que BO_datos_empresa del backend (contrato de adhesion) y
 * que `mobile/constants/legal-texts.ts`.
 */
export const EMPRESA = {
  razonSocial: 'COREBIT SpA',
  rut: '78.474.031-5',
  domicilio: 'Pérez Valenzuela 1572, oficina 411, comuna de Providencia, Región Metropolitana de Santiago',
  domicilioCorto: 'Pérez Valenzuela 1572, of. 411, Providencia',
  representantes: 'Elias Choque y Javier Sazo',
  correo: 'contacto@repuestop.cl',
};

const IDENTIFICACION_EMPRESA = `${EMPRESA.razonSocial}, RUT ${EMPRESA.rut}, con domicilio en ${EMPRESA.domicilio}`;

// Seccion final, al estilo de los marketplaces chilenos (p. ej. Paris, "Representante legal"):
// la designacion es del operador y no se extiende a los vendedores.
const REPRESENTANTE_LEGAL = `${EMPRESA.razonSocial}, administradora de la Plataforma, designa como sus representantes legales a ${EMPRESA.representantes}, ambos con domicilio en ${EMPRESA.domicilio}. Esta designación no se extiende a los vendedores, que actúan por cuenta propia y tienen sus propios representantes legales.`;

// Bloques compartidos por los Términos del comprador y del vendedor: un comprador o una tienda pueden
// acreditar un servicio automotriz como taller, y cualquiera de los dos puede comprar Monedas.
const MURAL_SERVICIOS_TERMS = `RepuesTop ofrece a los talleres y servicios automotrices acreditados un perfil público, un buscador de talleres, una agenda para pedir citas y la posibilidad de responder las fallas que registran los compradores. Esta sección rige para quienes usan esas funciones, sean clientes o talleres.

A. ROL DE REPUESTOP:
RepuesTop actúa solo como vitrina y medio de contacto y agenda. No presta, supervisa ni garantiza los servicios de los talleres, no los cobra ni recibe su pago, y no media en controversias sobre su calidad, precio, plazo o resultado. El servicio, su precio, su garantía y la boleta o factura correspondiente son de exclusiva responsabilidad del taller que lo presta. Los reclamos sobre un servicio deben dirigirse al taller; el usuario puede además reportar el perfil, el comentario o el diagnóstico en la Plataforma y ejercer sus derechos ante el SERNAC o los tribunales competentes. La mediación de RepuesTop cubre solo las compras de productos pagadas en la Plataforma.

B. CUENTA Y ACREDITACIÓN DEL TALLER:
El taller se registra con su propia cuenta de taller e informa el nombre y los datos de contacto de su responsable, el nombre del negocio, su RUT, giro, dirección y horario de atención (o que atiende las 24 horas), y acepta estos Términos y la Política de Privacidad. Solo queda acreditado, y puede aparecer ante el público, quien acredita su servicio automotriz con documento de identidad, inicio de actividades y patente municipal. RepuesTop puede aprobar la acreditación, pedir correcciones o rechazarla; el taller puede corregir sus antecedentes y volver a enviarlos. Un taller puede además comprar repuestos y registrar necesidades de compra como cualquier comprador.

C. PERFIL PÚBLICO Y BUSCADOR:
El perfil del taller es público: lo ve cualquier visitante, sin iniciar sesión. Muestra el nombre del negocio, el logo y las fotos, la descripción, los servicios con su precio «desde», las categorías y marcas que atiende, el horario, el servicio a domicilio, la información que el taller completa (descripción, años de experiencia, equipamiento y garantía que ofrece) y las calificaciones que recibió. La dirección exacta y el mapa se muestran mientras el taller tiene el servicio Diagnóstico vigente; sin él se muestra solo la comuna. El teléfono y el WhatsApp que el taller indicó también se muestran mientras tiene el Diagnóstico vigente; sin él, el taller los entrega al cliente con la cita. El correo del taller no se publica. Cuando rijan los planes de talleres de «Planes y precios», el perfil muestra con cualquier plan la dirección, el mapa y el correo de la cuenta del taller como contacto, y el teléfono y el WhatsApp según su plan. Los documentos de acreditación y el RUT del taller no se publican nunca. Los precios «desde» son referenciales; el precio final lo acuerda el taller con el cliente. El taller debe mantener sus datos, servicios, precios y horarios correctos. RepuesTop puede ocultar o retirar perfiles, fotos o contenidos engañosos, fraudulentos, ilegales o contrarios a estos Términos.

D. SERVICIO DIAGNÓSTICO Y MONEDAS:
El Diagnóstico es el servicio con que el taller acreditado aparece en el buscador, muestra su dirección y mapa, recibe citas en línea y registra diagnósticos privados en las fallas de los compradores (letra F). Mientras no rijan los planes de talleres de «Planes y precios», el taller aparece en el buscador y ofrece citas desde las fallas con el Diagnóstico vigente. Cuando rijan, el taller acreditado aparece en el buscador con cualquier plan, incluido el Gratis, y recibir citas y registrar diagnósticos dependen del plan que contrate, según «Planes y precios» (cláusula 4 de las Condiciones del Taller). Para ofrecer citas debe haber registrado su horario de atención, salvo que atienda solo las 24 horas. Al activar el plan por primera vez se encienden sus citas en línea. Si un cobro del plan falla, el taller lo conserva durante el plazo que informe la Plataforma; vencido el plazo, vuelve al plan Gratis hasta que pague y sigue apareciendo en el buscador. Mientras no rijan los planes de talleres, en ese caso deja de aparecer en el buscador y de ofrecer citas desde las fallas hasta que pague. Siempre puede seguir comentando las fallas en el hilo público.
Hay meses y descuentos sin mensualidad: (i) el primer mes del plan, para los primeros talleres que lo activan, dentro del cupo que informe la Plataforma; (ii) un mes más, por una sola vez, si durante ese primer mes el taller tuvo su horario publicado para recibir citas y no recibió ninguna solicitud de cita por la Plataforma; y (iii) un descuento sobre su próximo cobro, por el valor que informe la Plataforma, cada vez que el taller paga 10 encargos de repuestos o que 25 compradores se registran con su código de referido con el correo verificado (letra H), hasta uno por mes y tres en doce meses. Si el descuento no puede aplicarse al cobro, se entrega como días en que el taller sigue visible. RepuesTop puede cambiar el valor del plan, los meses sin mensualidad y estos premios, informándolo en la Plataforma, sin afectar lo que el taller ya aceptó.

E. AGENDA DE CITAS:
Para pedir una cita, el usuario debe iniciar sesión, elegir una hora disponible e indicar su nombre, teléfono y correo y, si quiere, la patente, el vehículo y una descripción; si el servicio es a domicilio, también la dirección. Si la cita viene de una falla, el taller ve además el título, la descripción y la ubicación de esa falla. Esos datos, junto con la foto de perfil del usuario y su calificación como cliente, se comparten con el taller. La cita queda solicitada hasta que el taller la acepte o la rechace; si llega la hora sin respuesta, vence.
El usuario puede reagendar o cancelar su cita, y el taller puede cancelar las citas que ya aceptó, en ambos casos hasta 24 horas antes de la hora de la cita. Dentro de las 24 horas previas, la cita, confirmada o solicitada, ya no se puede cancelar ni reagendar por ninguna de las partes, aunque el taller sí puede aceptar o rechazar una solicitud pendiente; RepuesTop avisa a ambos antes de que comience ese plazo. Mientras la cita está vigente, cliente y taller pueden comunicarse por el chat de la cita, donde no se pueden compartir correos, enlaces, redes sociales ni RUT (el teléfono sí), y ambos reciben recordatorios por notificación y correo. La patente del cliente deja de mostrarse al taller en la Plataforma cuando la cita termina; el correo de resumen de la cita sí la incluye.
Pedir una cita no tiene costo en RepuesTop: el servicio se paga directamente al taller. Las cuentas de taller no piden citas a otros talleres.
Terminada la cita, el taller registra su resultado (realizada, el cliente no asistió o no realizada), con un detalle y, si se realizó, su costo, y califica al cliente. El cliente puede calificar al taller una vez por cita confirmada, desde la hora de la cita, con una nota de 1 a 5 y un comentario de hasta 500 caracteres, que es público en el perfil del taller con su nombre abreviado y su foto de perfil. La calificación que recibe el cliente de los talleres se suma a la que le dejan las tiendas y forma su reputación como comprador, que pueden ver los talleres con que interactúa. El taller no puede ocultar ni eliminar las calificaciones que recibe, pero puede reportar las que incumplan las normas de la comunidad: RepuesTop puede ocultar el comentario (la nota se mantiene) y retirar las calificaciones fraudulentas o manipuladas.

F. FALLAS AUTOMOTRICES, COMENTARIOS Y DIAGNÓSTICOS:
El comprador (y la tienda con perfil de comprador) puede registrar una falla de su vehículo; las cuentas de taller no registran fallas: la patente (opcional; sin ella declara marca, modelo y año), la descripción, los síntomas, fotos, su ubicación y si el vehículo se mueve o requiere recogida, y elige a qué talleres avisar (de su comuna, su región o varias regiones). Cada falla nueva se avisa a los talleres acreditados dentro de ese alcance por la campana de la Plataforma, notificación en el teléfono y correo. Cada persona puede registrar hasta 5 fallas por día. El mural de fallas es público y muestra solo un resumen: la patente nunca se muestra a otros usuarios ni a talleres.
Los talleres acreditados pueden comentar la falla en un hilo público para afinar el diagnóstico. El diagnóstico es privado: solo lo ven el dueño de la falla y el taller que lo escribió, puede incluir un precio estimado (mínimo y máximo), exige tener el Diagnóstico vigente (cuando rijan los planes de talleres, un plan que lo incluya) y se registra una vez por falla. El público ve solo qué talleres diagnosticaron, con su nombre, logo, comuna y calificación, sin el contenido. El dueño de la falla puede responder a los talleres y aceptar un diagnóstico; al aceptarlo puede agendar una cita con ese taller. El diagnóstico es una orientación a distancia, no reemplaza la revisión del vehículo en el taller, y su precio estimado es referencial y no obliga al taller ni al cliente. Cada usuario puede escribir hasta 10 comentarios por hora.
Ni en los comentarios ni en los diagnósticos se pueden compartir teléfonos, correos, enlaces, redes sociales ni otros datos de contacto. La única excepción es el teléfono, en el diagnóstico privado, una vez que el taller confirmó una cita de esa falla, para coordinar la llegada. Cada falla permanece abierta 30 días y su dueño puede cerrarla antes; RepuesTop puede cerrar una falla, quitar un comentario o un diagnóstico que incumpla estos Términos, dejando registro del motivo y avisando a la persona afectada.

G. OBLIGACIONES DEL TALLER:
El taller es el único responsable de los servicios que presta y de sus precios, plazos, garantías, repuestos que instale y de la boleta o factura de cada servicio, y debe cumplir la normativa aplicable, incluida la protección de los consumidores. Debe atender las citas que acepte, responder con veracidad y sin ofrecer servicios que no presta, y no usar los diagnósticos ni las citas para sacar el trabajo fuera de RepuesTop con datos de contacto no autorizados.
Los datos que el taller recibe de un cliente (nombre, teléfono, correo, vehículo, patente, foto, dirección, descripción de la falla, historial de citas y calificaciones) los recibe para atender ese servicio y los trata bajo su propia responsabilidad. Solo puede usarlos para atender y facturar la cita, la garantía y los reclamos de ese servicio; no puede venderlos, cederlos, usarlos para publicidad o mensajes masivos ni publicarlos, y debe mantenerlos seguros y eliminarlos cuando ya no los necesite. RepuesTop puede suspender al taller que los use de otro modo.

H. REFERIDOS DE TALLER:
Cada taller acreditado tiene un código propio de referido (con el formato TL-XXXXXX) y un código QR que enlaza a la Plataforma. Cuando un comprador se registra con ese código y verifica su correo, se cuenta para el premio de la letra D. El referido de taller no genera comisiones ni pagos en dinero. No se pueden usar medios engañosos, masivos o abusivos para obtener referidos; RepuesTop puede anular los que no cumplan estos Términos y retirar los períodos obtenidos con ellos.

I. SUSPENSIÓN:
RepuesTop puede suspender o cerrar la cuenta de un taller por información falsa, documentos falsos, engaño a los clientes, uso indebido de los datos de clientes, incumplimiento de estos Términos o riesgo para la Plataforma. Al suspenderlo, su perfil sale del buscador, no recibe citas nuevas, no puede comentar ni diagnosticar fallas, y sus citas vigentes se cancelan con aviso a los clientes. Si deja de estar acreditado, su perfil deja de mostrarse.`;

const MONEDAS_TERMS = `Las Monedas son créditos de uso interno de RepuesTop que permiten promocionar repuestos en las búsquedas.
• Valor y compra: cada Moneda equivale a $50, IVA incluido, y se compran en packs desde 100 Monedas ($5.000), pagando mediante la pasarela de pago de la Plataforma. Se acreditan cuando la pasarela confirma el pago. Por cada compra, RepuesTop emite la boleta o factura que el usuario elija antes de pagar y se la envía por correo.
• Uso: solo sirven para promocionar repuestos, si el usuario tiene una tienda aprobada. Comprar Monedas no da por sí solo acceso a ese servicio.
• Las Monedas no vencen, son personales, no se pueden transferir a otra cuenta y no se pueden canjear por dinero.
• Retracto y devoluciones: conforme al artículo 3° bis letra b) de la Ley N° 19.496, RepuesTop excluye expresamente el derecho a retracto respecto de las Monedas una vez acreditadas, por tratarse de un servicio digital que queda disponible de inmediato. Las Monedas ya gastadas solo se devuelven en los casos previstos en estos Términos. Lo anterior no afecta los derechos del usuario si una compra no se acredita o se cobra por error: en ese caso puede pedir a soporte su corrección o reembolso.
• Si el pago de una compra de Monedas se anula o se desconoce ante la pasarela o el emisor del medio de pago, RepuesTop puede descontar las Monedas correspondientes.
• Al cerrar la cuenta, el saldo de Monedas no usado se pierde. Antes de confirmar el cierre, la Plataforma informa el saldo disponible.`;

export const COMPRADOR_TERMS = `1. IDENTIFICACIÓN DE LA PLATAFORMA
RepuesTop es una plataforma de comercio electrónico, disponible como aplicación móvil y sitio web, administrada por ${IDENTIFICACION_EMPRESA}, en adelante también "RepuesTop", "la Plataforma" o "la Empresa". Estos Términos regulan el registro, acceso y uso de la Plataforma por parte de compradores y talleres automotrices.

2. ACEPTACIÓN DE LOS TÉRMINOS
Al crear una cuenta, acceder a la Plataforma, realizar una búsqueda, solicitar una cotización, comprar un producto, pedir una cita o usar cualquier funcionalidad, el comprador declara haber leído, entendido y aceptado estos Términos y la Política de Privacidad.
La aceptación se realiza mediante una casilla u otro mecanismo digital equivalente. RepuesTop registra la fecha, hora, cuenta, versión del documento aceptado y los antecedentes técnicos necesarios para acreditar dicha aceptación.

3. NATURALEZA DE REPUESTOP
RepuesTop no fabrica, almacena, revisa físicamente, importa ni vende directamente los productos publicados por los vendedores. Su función principal es facilitar la conexión entre compradores y vendedores formalizados, permitiendo búsqueda, cotización, pago, comunicación, seguimiento, soporte y mediación. Además ofrece un buscador de talleres y servicios automotrices, una agenda de citas y el registro de fallas, regulados en la sección 15.
El vendedor es el único responsable de la existencia, calidad, estado, origen, compatibilidad, precio, stock, despacho, garantía, emisión de boleta o factura y cumplimiento tributario asociado al producto vendido.
Productos usados y reacondicionados: cada publicación indica la condición del producto (nuevo original, nuevo alternativo, usado o reacondicionado), que también queda registrada en el detalle de la compra. RepuesTop no inspecciona ni certifica los productos usados o reacondicionados: el vendedor responde por su estado, su procedencia, la garantía que corresponda o haya ofrecido y la atención posterior a la compra. El comprador conserva los derechos que le reconoce la ley y los reclamos y la mediación de la sección 12.
RepuesTop recauda el pago de cada compra por cuenta del vendedor y lo mantiene retenido durante 11 días desde la entrega, o mientras exista un reclamo o una mediación abiertos. La mediación es un servicio de la Plataforma para resolver las diferencias entre comprador y vendedor; los reembolsos que ordena se pagan con cargo a ese dinero retenido de la venta del vendedor. RepuesTop no es el vendedor de los productos, no otorga su garantía ni responde por ella, sin perjuicio de las obligaciones que la ley le impone como operador de la Plataforma.

4. REGISTRO DEL COMPRADOR
Para comprar en RepuesTop el comprador deberá registrarse, mediante el formulario de la Plataforma, con verificación de su correo, o con su cuenta de Google.
RepuesTop podrá solicitar nombre completo, correo electrónico, teléfono, dirección, RUT, comuna, región y otros datos necesarios para operar la cuenta, procesar compras, coordinar entregas, emitir comprobantes, gestionar soporte o prevenir fraude.
Las personas naturales deberán ser mayores de edad para registrarse y comprar en la Plataforma. Si el usuario actúa en representación de una empresa, declara contar con facultades suficientes para ello.
El comprador es responsable de entregar información verdadera, completa, actualizada y verificable. RepuesTop podrá suspender o bloquear cuentas que entreguen información falsa, usen identidades de terceros o realicen mal uso de la Plataforma.

5. BÚSQUEDA POR PATENTE, VIN, MODELO O DATOS DEL VEHÍCULO
RepuesTop permite búsquedas mediante patente, VIN, chasis, marca, modelo, versión, año u otros datos del vehículo. La información entregada por la Plataforma tiene carácter orientativo y depende de fuentes de datos, integraciones o información ingresada por usuarios y vendedores.
Si los datos del vehículo son incompletos o no coinciden con la realidad, el comprador podrá utilizar la búsqueda manual por marca, modelo, año y versión.
RepuesTop no garantiza compatibilidad exacta del producto con el vehículo. La confirmación de compatibilidad será responsabilidad del vendedor cuando interactúe con el comprador, y el comprador deberá verificar la información antes de realizar la compra.
Las versiones, motores y años con que un producto aparece como compatible son los que declaró el vendedor al publicarlo. Al buscar por patente, la Plataforma destaca la versión del vehículo consultado.

6. PREGUNTAS, COTIZACIONES Y CHAT
El comprador podrá realizar preguntas o solicitar cotizaciones al vendedor. El chat de cotización deberá utilizarse exclusivamente para resolver dudas sobre el producto, precio, disponibilidad, compatibilidad, despacho y condiciones de compra.
Cada cotización tiene el plazo de validez que fija el vendedor, en minutos, horas o días; una cotización vencida no se puede pagar. Mientras el comprador no pague, el vendedor podrá modificar o retirar la cotización.
El comprador puede pedir una modificación de la cotización; mientras el vendedor no responda, la cotización queda en pausa y no se puede pagar. El comprador puede compartir el enlace de una cotización, que muestra siempre su versión vigente.
Una vez pagada una cotización o compra, el vendedor no podrá modificar unilateralmente el precio del pedido ya pagado, sin perjuicio de las reglas sobre cancelación, errores evidentes, falta de stock, reclamos o mediación.
Las preguntas de una publicación y sus respuestas son públicas: las ve cualquier visitante. Ni en las preguntas ni en el chat se pueden compartir datos de contacto (secciones 13 y 14).
Encargos de repuestos: el comprador puede publicar un encargo («Encargar repuesto») con uno o más repuestos, los datos de su vehículo, fotos de muestra, presupuesto sugerido, plazo y tipo de envío, y una vigencia que elige (por defecto, 48 horas). Las casas de repuestos verificadas envían ofertas, cada una con su propio plazo de validez; cada tienda ve solo su oferta y el comprador ve todas. El comprador puede aceptar las ofertas que elija, incluso de distintas tiendas, y la compra se concreta al pagarlas dentro de la Plataforma, con las mismas reglas de compra, despacho, garantía, reclamos y mediación de estos Términos. Mientras no haya aceptado ninguna oferta, puede cancelar el encargo indicando un motivo, que se informa a las tiendas que ofertaron. Cuando una tienda ya vio su oferta, o faltan menos de seis (6) horas para el cierre y ya hay ofertas, el comprador no puede hacer cambios mayores al encargo. El encargo, sus comentarios y el perfil público del comprador son visibles para cualquier visitante (Política de Privacidad, sección 6); en los comentarios no se pueden compartir datos de contacto (secciones 13 y 14). La tienda cuya oferta se acepta puede calificar al comprador.

7. COMPRA, PAGO Y TARIFA DE SERVICIO
Las compras deberán pagarse dentro de RepuesTop mediante la pasarela de pago Flow, con los medios que esta habilite. Un pago iniciado y no completado vence a los 30 minutos y el pedido se cancela.
Actualmente RepuesTop no cobra una tarifa de servicio al comprador: el precio que se muestra en el checkout es el que se paga, más el despacho dentro de la comuna si corresponde. Si en el futuro se incorpora una tarifa, se informará de forma clara antes de confirmar el pago y requerirá la aceptación de los términos actualizados.

8. PROHIBICIÓN DE OPERACIONES EXTERNAS
Queda prohibido utilizar RepuesTop para contactar vendedores y cerrar operaciones de compra fuera de la Plataforma, eludir comisiones, evitar el sistema de pago, alterar la trazabilidad o impedir la gestión de soporte y reclamos.
Si comprador y vendedor realizan una operación externa, RepuesTop no será responsable por pagos, entregas, garantías, reclamos, devoluciones, fraudes, mediaciones ni daños asociados a dicha operación. El soporte, los reclamos, la retención del pago y la mediación de RepuesTop cubren exclusivamente las compras pagadas dentro de la Plataforma. Una cotización o una conversación por chat no constituyen compra mientras no se paguen en RepuesTop.

9. DESPACHO, RETIRO Y ENTREGA
Según lo que ofrezca cada vendedor, el comprador puede elegir por producto entre retiro en tienda, despacho dentro de la comuna de la tienda y envío fuera de la comuna. En una misma tienda no se puede combinar retiro con despacho.
• Despacho dentro de la comuna: su costo lo fija el vendedor y se paga junto con la compra.
• Envío fuera de la comuna: se realiza por courier con pago al recibir ("por pagar"). Su costo lo cobra el courier al momento de la entrega y no se incluye en el pago hecho en la Plataforma.
• Retiro en tienda: cuando el pedido está listo, el comprador recibe un código (PIN) de 6 dígitos, que debe mostrar al retirar. El vendedor lo necesita para entregar el producto.
El vendedor debe despachar o dejar listo para retiro el pedido dentro de 2 días hábiles desde la confirmación del pago (lunes a viernes, sin feriados). Si no lo hace, el comprador puede cancelar su compra en esa tienda según la sección 11.C, o iniciar un reclamo.
El comprador puede confirmar la recepción en la Plataforma. Si no lo hace, la recepción se da por confirmada automáticamente a los 10 días del envío en los envíos por courier (con un aviso al día 7) y a los 2 días en los despachos dentro de la comuna. Si el vendedor declara que entregó el producto, el comprador tiene 48 horas para indicar que no lo recibió; si no responde, se da por recibido. Tres días después de la recepción, el pedido se finaliza, salvo que exista un reclamo abierto.

10. BOLETA, FACTURA E IMPUESTOS
El vendedor es responsable de emitir la boleta o factura correspondiente por el producto vendido. La Plataforma le exige subirla para confirmar el pedido, y el comprador la recibe por correo.
El comprador podrá solicitar factura cuando corresponda, indicando los datos de facturación.
Si el vendedor no emite el documento tributario correspondiente, RepuesTop podrá notificarlo, solicitar regularización y adoptar medidas de soporte, mediación o sanción según la gravedad y reiteración del incumplimiento.

11. CAMBIOS, DEVOLUCIONES, RETRACTO Y GARANTÍA
Los cambios, devoluciones, retractos, garantías y reembolsos se regirán por la normativa chilena aplicable (Ley N° 19.496 y Ley N° 21.398), por las condiciones informadas por el vendedor y por las reglas operativas de RepuesTop.

Forma de pago de los reembolsos: los reembolsos de compras pagadas en la Plataforma se procesan a través de la pasarela de pago (Flow). El comprador recibirá un correo de la pasarela para aceptar la devolución, que deberá aceptar dentro del plazo que ahí se indique. En pagos con tarjeta, la devolución se realiza como reversa en el mismo medio de pago y su reflejo depende del emisor, con un plazo informado por la pasarela de hasta 10 días hábiles. En las devoluciones parciales, la pasarela puede pedir al comprador una cuenta bancaria para transferirle el monto. Si el plazo vence sin aceptación, el comprador podrá solicitar a soporte que coordine la devolución.
El reembolso comprende el precio del producto y el despacho pagado en la Plataforma; no incluye el envío «por pagar» cobrado por el courier. Se solicita a la pasarela normalmente dentro de 5 a 10 días hábiles y, en todo caso, dentro de los plazos que fija la ley.

A. DERECHO A RETRACTO LEGAL (COMPRAS A DISTANCIA / MEDIOS ELECTRÓNICOS):
Conforme al artículo 3° bis letra b) de la Ley N° 19.496, el comprador persona natural puede poner término unilateralmente al contrato (retracto), sin expresar causa, dentro de diez (10) días corridos contados desde la recepción del producto.
Condiciones de la devolución:
1. El producto se devuelve con sus elementos originales (caja, etiquetas, sellos, manuales y accesorios) en buen estado. El comprador puede haberlo abierto y revisado.
2. No procede el retracto cuando el producto se deterioró por hecho del comprador: en particular, si el repuesto fue instalado, conectado, probado en el vehículo o usado más allá de revisarlo, de modo que ya no puede venderse en el estado en que se entregó. Tampoco procede en los productos fabricados, adaptados o importados a pedido del comprador o codificados al VIN de su vehículo, lo que el vendedor informa en la publicación antes del pago (Decreto N° 52 de 2024 del Ministerio de Economía).
3. Productos eléctricos: los productos de la categoría Eléctrico y de todas sus subcategorías (por ejemplo, fusibles y relés, bobinas, alternadores, baterías, comandos y switches) no tienen derecho a devolución por retracto. RepuesTop informa expresamente esta exclusión en la publicación de cada producto, donde el comprador la confirma antes de agregarlo al carro o comprarlo (artículo 3° bis letra b) de la Ley N° 19.496). La exclusión no afecta la garantía legal: si el producto presenta fallas, no corresponde a lo comprado, resulta incompatible o no llega, el comprador conserva todos sus derechos conforme a la letra B siguiente y puede reclamarlos desde el detalle del pedido.
4. El flete de la devolución por retracto es de cargo del comprador, por courier o entregando el producto en la tienda.
5. Procedimiento: el comprador inicia un reclamo por retracto desde el detalle del pedido dentro de los 10 días, con fotografías del producto y su empaque. Si no hay acuerdo con el vendedor, cualquiera de los dos puede pedir un mediador de RepuesTop dentro de ese mismo plazo. El mediador indica la dirección de la tienda a la que se devuelve el producto; el comprador tiene 10 días corridos para despacharlo o entregarlo e informarlo en el chat, y el vendedor 5 días hábiles para confirmar su recepción u objetar su estado; si no responde en ese plazo, se presume recibido en buen estado. Confirmada o presumida la recepción, el mediador ordena el reembolso, que se solicita a la pasarela de pago. Mientras el caso esté en mediación, el vendedor no puede retirar el dinero de esa venta.

B. GARANTÍA LEGAL (6 MESES):
Conforme a los artículos 19 a 21 de la Ley N° 19.496, cuando el producto presente fallas o defectos de fabricación, no sea apto para el uso al que está destinado, no corresponda a lo ofrecido o resulte incompatible por indicación errónea atribuible al vendedor, el comprador tiene derecho, dentro de seis (6) meses desde la recepción, a elegir entre: (a) la reparación gratuita, (b) la reposición del producto, o (c) la devolución del dinero pagado. La elección es del comprador y el vendedor no puede imponerle un orden. En estos casos los fletes de ida y vuelta son de cargo del vendedor.
La garantía legal la cumple el vendedor. Dentro de los primeros 10 días corridos desde la recepción, el comprador puede reclamarla en la Plataforma con ayuda de un mediador, conforme a la sección 12: el mediador verifica la falla con la evidencia de ambas partes, pregunta al comprador qué opción elige y coordina con el vendedor. Si elige el dinero, devuelve el producto (flete del vendedor) y, confirmada su recepción, se ordena el reembolso. Si elige el cambio o la reparación, el vendedor tiene diez (10) días hábiles desde que recibe el producto devuelto para entregar el reemplazo o el producto reparado; si no cumple en ese plazo, el mediador ordena el reembolso total con cargo a la venta retenida.
Después de los 10 días y hasta los 6 meses, RepuesTop canaliza la garantía mediante una solicitud de soporte desde el detalle del pedido: comunica el caso al vendedor y acompaña al comprador, pero el reembolso ya no se hace con dinero retenido por RepuesTop, sino directamente por el vendedor.
Garantía que ofrece el vendedor: cada publicación indica la garantía del producto (por ejemplo, 6 meses, de 1 a 3 años o la del fabricante). Una garantía mayor que la legal se suma a esta y no la reemplaza ni la reduce; la cumple el vendedor en las condiciones que publica.

C. CANCELACIÓN POR EL COMPRADOR:
Mientras el pedido de una tienda esté pendiente de pago, pagado o en preparación, el comprador puede cancelarlo desde el detalle del pedido. La cancelación es inmediata, abarca la parte de esa tienda y el reembolso se solicita a la pasarela de pago en el mismo momento. Una vez despachado o listo para retiro, la solicitud se tramita exclusivamente de acuerdo con las reglas de retracto, garantía o mediación.

12. RECLAMOS Y MEDIACIÓN
Después de realizar un pago, el comprador o el vendedor pueden iniciar un reclamo desde el detalle del pedido. Los reclamos y la mediación solo proceden respecto de compras pagadas dentro de RepuesTop. Un reclamo se puede iniciar hasta 6 meses después de la entrega; si su motivo es el retracto, dentro de los 10 días desde la recepción.
El reclamo comienza como una conversación entre comprador y vendedor. Si no llegan a acuerdo, cualquiera de los dos puede pedir la intervención de un mediador de RepuesTop dentro de los 10 días corridos desde la recepción. RepuesTop también podrá intervenir cuando exista sospecha de fraude, incumplimiento, producto falso, producto no entregado o cualquier situación que afecte la seguridad de la Plataforma.
Ambas partes podrán subir evidencia en los formatos que la Plataforma habilite (imágenes y PDF). Durante la mediación, la Plataforma puede enviar a cada parte preguntas con opciones para elegir (por ejemplo, qué solución prefiere el comprador, si ya despachó la devolución o si la tienda la recibió); la opción elegida queda registrada en el caso y la Plataforma informa a la otra parte el paso siguiente, con el plazo que tiene para responder. Si una parte no responde dentro de ese plazo, la Plataforma se lo informa a la otra y le pregunta cómo desea continuar; en particular, si el vendedor no confirma la recepción de una devolución dentro de 5 días hábiles, se presume recibida en buen estado. El caso permanece abierto, con el pago de la venta retenido y el chat disponible, mientras se coordina una devolución, un cambio o una reparación.
El mediador resuelve con la evidencia disponible y una vez cerrada la coordinación anterior. Puede ordenar un reembolso total o parcial, dejar constancia de que la tienda cumplió la reposición o la reparación, disponer que la devolución del dinero la haga directamente la tienda, o resolver a favor del vendedor (por ejemplo, si el producto es conforme, la entrega está acreditada, el reclamo está fuera de plazo o el retracto no procede porque el producto fue instalado, usado o dañado). También puede adoptar medidas como retener pagos o suspender cuentas.
Los reembolsos que ordena la mediación se pagan con cargo al dinero de la venta que RepuesTop mantiene retenido. RepuesTop los solicita a través de su pasarela de pago mientras tenga retenido ese dinero y, si ya lo pagó al vendedor, hasta 30 días corridos desde la recepción del producto, caso en el cual se lo descuenta al vendedor como un cargo a su tienda; pasado ese plazo, la devolución del dinero la hace directamente el vendedor.
La decisión de RepuesTop será obligatoria dentro de la Plataforma, sin perjuicio de los derechos legales que puedan corresponder a las partes ante el SERNAC, el Juzgado de Policía Local u otros tribunales competentes.

13. CALIFICACIONES, OPINIONES Y NORMAS DE LA COMUNIDAD
Una vez recibido el pedido, el comprador puede calificar a la tienda y a cada producto comprado con una nota de 1 a 5 y, si quiere, un comentario de hasta 500 caracteres; en la opinión de un producto puede agregar hasta 4 fotos. Cada compra permite una opinión por producto y una por tienda, que no se puede editar después de publicada. Las calificaciones deben reflejar una experiencia real de compra.
Las opiniones son públicas: se muestran en la publicación del producto y en la página de la tienda, con el nombre abreviado del comprador (por ejemplo, "Javier S."), su foto de perfil y la fecha.
Normas de la comunidad: las opiniones, preguntas, respuestas y mensajes deben referirse al producto y a la experiencia de compra, y no pueden incluir: (a) teléfonos, correos, enlaces, usuarios de redes sociales, RUT u otros datos para contactarse o comprar fuera de RepuesTop; (b) insultos, amenazas ni contenido discriminatorio, obsceno o violento; (c) datos personales de otras personas; (d) publicidad o spam; (e) información falsa o que no corresponda al producto o a la tienda; ni (f) fotos con lo anterior o que no sean propias. La Plataforma no publica los textos que traen datos de contacto.
Reportes y moderación: cualquier usuario con sesión iniciada, incluida la tienda calificada, puede reportar una opinión que no cumpla estas normas. RepuesTop revisa los reportes y puede ocultar el comentario y las fotos de la opinión; la nota se mantiene, porque proviene de una compra real. RepuesTop le informa el motivo al comprador, quien puede pedir la revisión escribiendo a soporte. RepuesTop también puede eliminar calificaciones fraudulentas o manipuladas.
Al publicar una opinión, el comprador declara que su contenido es propio y autoriza a RepuesTop, de forma gratuita y no exclusiva, a mostrarlo en la Plataforma mientras la opinión esté publicada. Si el comprador cierra su cuenta, las fotos de sus opiniones se eliminan y sus opiniones quedan sin su nombre ni su foto de perfil.

14. USO DEL CHAT Y EVIDENCIA
Los mensajes enviados dentro de la Plataforma podrán ser registrados como evidencia en caso de reclamo, soporte, investigación de fraude, mal uso o mediación.
No se permite compartir teléfonos, correos, enlaces, usuarios de redes sociales, RUT, instrucciones de pago externo u otros medios destinados a cerrar operaciones fuera de RepuesTop. En el chat de cotización y con el vendedor, la Plataforma no envía los mensajes que traen esos datos. Cuando el comprador tiene con esa tienda una compra pagada que aún no se entrega, puede compartir un teléfono solo para coordinar la entrega. El chat de mediación no tiene esta restricción.
Los mensajes no podrán ser eliminados por los usuarios, salvo que RepuesTop implemente una funcionalidad específica conforme a sus políticas internas y obligaciones legales.
RepuesTop no revisará conversaciones de manera general o indiscriminada. Sin embargo, podrá acceder y revisar conversaciones relacionadas con una compra, cotización, reclamo, denuncia, sospecha de fraude, mal uso de la Plataforma, solicitud de soporte o mediación.

15. TALLERES Y SERVICIOS AUTOMOTRICES, DIAGNÓSTICO, CITAS Y FALLAS
${MURAL_SERVICIOS_TERMS}

16. MONEDAS
${MONEDAS_TERMS}

17. CONDUCTAS PROHIBIDAS
• Realizar fraude, suplantación de identidad o entrega de información falsa.
• Cerrar compras o pagos fuera de RepuesTop cuando el contacto se originó en la Plataforma.
• Insultar, amenazar, acosar o discriminar a otros usuarios.
• Manipular precios, calificaciones, reclamos o evidencias.
• Publicar opiniones, preguntas o mensajes que no cumplan las normas de la comunidad (sección 13).
• Pedir citas que no se piensa atender, publicar perfiles, comentarios o diagnósticos engañosos o reportar de mala fe.
• Usar bots, scraping, extracción masiva de datos o herramientas que afecten la Plataforma.
• Utilizar la Plataforma para fines distintos a buscar, cotizar o comprar repuestos y accesorios permitidos, o a usar los servicios de taller (buscador, citas y fallas).

18. SUSPENSIÓN, BLOQUEO Y CIERRE DE CUENTA
RepuesTop podrá suspender o bloquear una cuenta cuando exista mal uso de la Plataforma, fraude, suplantación, incumplimiento grave, operaciones externas, agresiones, entrega de evidencia falsa o afectación a la seguridad de la Plataforma. La suspensión puede ser por un plazo determinado o indefinida. El comprador puede pedir la revisión de la medida desde la Plataforma, y RepuesTop podrá mantenerla, modificarla o levantarla.
El comprador puede cerrar su cuenta desde la Plataforma. El cierre se hace efectivo 30 días después de solicitarlo y en ese plazo puede revertirlo iniciando sesión nuevamente. No se puede cerrar la cuenta mientras haya pedidos o mediaciones en curso. El saldo de Monedas se pierde al cerrar la cuenta (sección 16). RepuesTop podrá conservar información necesaria por motivos legales, tributarios, contables, de seguridad, prevención de fraude, atención de reclamos, mediaciones o cumplimiento normativo, conforme a la Política de Privacidad.

19. NOTIFICACIONES Y COMUNICACIONES
RepuesTop podrá enviar notificaciones y correos transaccionales relacionados con seguridad, pagos, compras, citas, reclamos, mediaciones, cambios de Términos, estado de pedidos y funcionamiento de la cuenta.
RepuesTop no envía comunicaciones comerciales o promocionales. Si en el futuro lo hace, pedirá antes las autorizaciones correspondientes.

20. MODIFICACIONES DE LOS TÉRMINOS
RepuesTop podrá modificar estos Términos para adaptarlos a cambios legales, operativos, tecnológicos, comerciales o de seguridad. Los cambios relevantes serán informados mediante notificación en la Plataforma, aviso al iniciar sesión u otro canal disponible.
Cuando el cambio sea relevante, RepuesTop podrá exigir una nueva aceptación digital para continuar usando la Plataforma.

21. LEY APLICABLE Y SOLUCIÓN DE CONFLICTOS
Estos Términos se rigen por las leyes de la República de Chile. El comprador podrá utilizar los canales internos de soporte o mediación de RepuesTop, que no son requisito previo ni limitan los derechos y acciones que la ley le reconoce ante el SERNAC o los tribunales.

22. CONTACTO
Para soporte, reclamos o mediación, el canal principal será el botón de ayuda dentro de la Plataforma. Para asuntos legales o privacidad, el correo de contacto será contacto@repuestop.cl. Para soporte general, el correo será soporte@repuestop.cl, sin perjuicio de los canales que RepuesTop habilite.

23. REPRESENTANTE LEGAL
${REPRESENTANTE_LEGAL}`;

/** Sección «E. AGENDA DE CITAS» de los términos: lo que acepta quien pide una cita (datos que se comparten, plazo para cancelar, costo). */
export const CONDICIONES_CITA = (() => {
  const inicio = COMPRADOR_TERMS.indexOf('E. AGENDA DE CITAS:');
  if (inicio < 0) return COMPRADOR_TERMS;
  const fin = COMPRADOR_TERMS.indexOf('F. FALLAS AUTOMOTRICES', inicio);
  return COMPRADOR_TERMS.slice(inicio, fin < 0 ? undefined : fin).replace('E. AGENDA DE CITAS:', '').trim();
})();

export const VENDEDOR_TERMS = `RepuesTop es administrada por ${IDENTIFICACION_EMPRESA} (en adelante, "RepuesTop" o "la Plataforma"). Contacto: ${EMPRESA.correo}.

1. REGISTRO Y VALIDACIÓN DEL VENDEDOR
El vendedor deberá ser una empresa formalizada con inicio de actividades ante el SII y contar con patente comercial u otro antecedente equivalente exigido por RepuesTop.
Para registrarse, el vendedor deberá entregar razón social, RUT empresa, giro, dirección, teléfono, correo, datos del representante legal y demás antecedentes solicitados.
RepuesTop solicita como documentos obligatorios la cédula del representante legal, el inicio de actividades, la patente comercial y una boleta o factura emitida por la empresa, y podrá pedir antecedentes bancarios u otros necesarios para verificar la identidad, existencia y cumplimiento mínimo del vendedor.
El vendedor no podrá publicar ni vender mientras su solicitud se encuentre en validación, ni antes de aceptar el Contrato de Adhesión. La aprobación o rechazo será gestionada por el área interna designada por RepuesTop.

2. ACEPTACIÓN DE DOCUMENTOS OBLIGATORIOS
Para operar como vendedor, será obligatorio aceptar digitalmente estos Términos, el Contrato de Adhesión del Vendedor y la Política de Privacidad.
La aceptación digital se realiza mediante una casilla, botón de aceptación u otro mecanismo equivalente. RepuesTop registra la fecha, hora, cuenta, versión del documento y los datos técnicos necesarios para acreditar la aceptación.

3. RECHAZO, APELACIÓN Y ACTUALIZACIÓN DOCUMENTAL
Si el vendedor entrega documentos falsos, incorrectos, incompletos, vencidos o inconsistentes, RepuesTop podrá rechazar la solicitud indicando una justificación razonable.
El vendedor podrá corregir sus antecedentes y apelar el rechazo desde la Plataforma; su solicitud vuelve entonces a revisión.
RepuesTop podrá solicitar documentos actualizados en el futuro. Si el vendedor no los entrega, RepuesTop podrá restringir, suspender o bloquear la cuenta en casos graves o cuando exista riesgo legal, tributario, comercial, reputacional o de seguridad.

4. PRODUCTOS PERMITIDOS Y PROHIBIDOS
El vendedor podrá publicar repuestos y accesorios para vehículos, así como otros productos relacionados con el rubro vehicular que RepuesTop permita.
El vendedor podrá publicar productos nuevos (originales o alternativos), usados y reacondicionados, indicando su condición real al crear la publicación. Está prohibido presentar como nuevo un producto usado o reacondicionado.
Productos usados y reacondicionados: el vendedor debe informar en la descripción su estado, desgaste, fallas conocidas y reparaciones, con fotografías del producto ofrecido. Declara que su origen es lícito, que está facultado para venderlos y que conserva los documentos que lo respaldan, que entregará a RepuesTop dentro de dos (2) días hábiles si se los pide. Responde por su procedencia, su estado, la garantía que corresponda o haya ofrecido y la atención posterior a la venta, en los términos de la cláusula 15 del Contrato de Adhesión. Si existen antecedentes fundados de que un producto es de origen ilícito o no coincide con lo publicado, RepuesTop podrá ocultar la publicación, retener el pago de la venta y entregar los antecedentes a la autoridad.
• Se prohíben productos falsificados, robados, peligrosos, sin procedencia acreditable, ilegales o no relacionados con el rubro vehicular.
• Se prohíben publicaciones engañosas, precios manipulados, descripciones falsas, imágenes no autorizadas o información que induzca a error al comprador.
• RepuesTop podrá solicitar correcciones, ocultar, pausar o eliminar publicaciones sospechosas, incompletas, falsas o contrarias a estos Términos, sin necesidad de bloquear previamente toda la cuenta del vendedor.

5. RESPONSABILIDAD POR PUBLICACIONES, STOCK Y PRECIO
El vendedor será exclusivo responsable de que la información de cada producto sea correcta, suficiente, actualizada y verificable.
El vendedor deberá mantener actualizado el stock, precio, condiciones, calidad, compatibilidad, imágenes y disponibilidad de sus productos.
Si publica un precio incorrecto, deberá corregirlo desde su inventario. Si el precio ya fue pagado por el comprador, el vendedor deberá respetarlo salvo casos de error evidente, falta de stock, imposibilidad de cumplimiento o resolución de mediación.
Cada publicación debe indicar la garantía que ofrece el vendedor: 6 meses (garantía legal), de 1 a 3 años, la del fabricante u otra que describa. La garantía ofrecida se suma a la garantía legal y no la reduce, y el vendedor está obligado a cumplirla en los términos que publica.
En la carga masiva por planilla, un borrador de carga sin cambios se elimina con sus fotos a los 30 días.

6. COMPATIBILIDAD DE PRODUCTOS
RepuesTop podrá orientar la búsqueda mediante patente, VIN, chasis, marca, modelo, versión o año. Sin embargo, RepuesTop no garantiza compatibilidad exacta del producto con el vehículo.
Cuando el comprador realice preguntas o solicite cotización, y al confirmar cada pedido, el vendedor será responsable de verificar la compatibilidad de acuerdo con la información disponible, su experiencia, catálogos, números de parte, marca, modelo, año y demás antecedentes pertinentes, incluido el vehículo que el comprador indicó en su compra.
Las versiones, motores y años con que un producto aparece como compatible son los que declara el vendedor al publicarlo: el rango de años que declara manda sobre el de la versión del catálogo. El vendedor responde por la exactitud de lo que declara.

7. COTIZACIONES
El vendedor podrá publicar productos con precio visible o sin precio mediante botón de cotización.
Cada cotización tiene el plazo de validez que fija el vendedor, en minutos, horas o días; una cotización vencida no se puede pagar. Antes del pago, el vendedor podrá modificar o retirar la cotización, salvo mientras haya un pago en curso. Si el comprador pide una modificación, la cotización queda en pausa hasta que el vendedor envíe una nueva o mantenga la original, y la Plataforma le recuerda responder.
Después del pago, el vendedor no podrá modificar unilateralmente las condiciones esenciales aceptadas por el comprador. Una cotización solo cuenta con soporte, reclamos y mediación de RepuesTop cuando el comprador la paga dentro de la Plataforma.
Ofertas en encargos de repuestos: solo las casas de repuestos verificadas y aprobadas pueden ofertar en los encargos que publican los compradores. Cada oferta indica los productos, el precio, la disponibilidad, el método de entrega y su plazo de validez, y obliga a la tienda en esas condiciones mientras esté vigente. La tienda puede corregir su oferta solo mientras el comprador no la haya visto; después queda fija y, si el comprador la rechaza o vence, puede enviar una nueva mientras el encargo siga abierto. Si el comprador acepta y paga la oferta, rigen las reglas de venta, despacho, garantía, reclamos y mediación de estos Términos. La tienda solo puede usar los datos del encargo, incluido el chasis del vehículo, para preparar su oferta y concretar la venta, y no puede incluir datos de contacto en la oferta ni en los comentarios. La tienda cuya oferta fue aceptada puede calificar al comprador de forma veraz y respetuosa.

8. VENTAS, PAGOS, COMISIÓN Y LIQUIDACIÓN
Las ventas iniciadas en RepuesTop deberán pagarse dentro de la Plataforma. Se prohíbe indicar al comprador que pague por fuera, compartir datos de contacto externos o utilizar el chat para evitar comisiones. La Plataforma no publica las preguntas, respuestas ni mensajes que traen teléfonos, correos, enlaces, usuarios de redes sociales o RUT; cuando el comprador tiene una compra pagada que aún no se entrega, se permite compartir un teléfono solo para coordinar la entrega.
RepuesTop cobrará al vendedor una comisión por uso de la Plataforma, intermediación tecnológica, procesamiento, soporte, seguimiento, reclamos y mediación. La comisión estándar de RepuesTop para tiendas verificadas es de 7% más el 19% de IVA, calculada sobre el valor de cada venta (productos, menos descuentos, más el despacho dentro de la comuna cobrado por el vendedor), sin tramos ni tope. La condición de Tienda Fundadora, que se otorga a las primeras cien (100) tiendas aprobadas, sin perjuicio de que RepuesTop pueda ampliar ese cupo, es un reconocimiento: permite mostrar el distintivo Fundador y no modifica la comisión. La tienda a la que RepuesTop ya otorgó, antes de esta versión de los Términos, una comisión de 0% por esa condición la conserva hasta la fecha de término que se le informó, periodo en el que solo es de su cargo el costo de la pasarela de pagos; desde esa fecha rige la comisión estándar de 7% más IVA o la de su plan. Las tiendas que contratan un plan comercial pagan, en lugar de la estándar, la comisión de su plan (hoy 7% en el Gratis y en el Básico, 5% en el Medio y 3% en el Avanzado, más IVA), mientras mantengan ese plan; la de cada venta es la vigente al momento de la compra y no cambia después.
El costo de recaudación y procesamiento de pagos vía pasarela electrónica (Flow: 2,89% más IVA, total 3,4391%) es de cargo del vendedor y se deducirá al liquidar la venta, sobre la misma base que la comisión.
Planes de la tienda: el plan Gratis no tiene implementación ni mensualidad. Las tiendas que contratan un plan pagado pagan, además de la comisión, una implementación única con su primer plan pagado y una mensualidad, ambas con IVA incluido. Los montos y el período sin mensualidad son los que la Plataforma muestra al activar y constan en el Contrato de Adhesión (cláusula 5 bis). Antes de inscribir su tarjeta en Flow, pasarela de pago externa, el vendedor firma ese contrato, acepta los montos y autoriza el cobro automático. La tienda que al incorporarse elige un plan pagado no se publica ni puede vender hasta que lo activa o parte en el plan Gratis. La implementación no se devuelve.
Si un cobro mensual falla, la tienda sigue visible durante el plazo que informe la Plataforma para pagar o cambiar la tarjeta; vencido el plazo, pasa al plan Gratis: sigue visible y puede vender con los límites de ese plan, la mensualidad impaga no queda como deuda y los pedidos ya pagados siguen su curso. El vendedor puede cancelar su plan cuando quiera desde «Mi plan»: no se le hacen más cobros, lo sigue usando hasta el último día ya pagado y después queda en el plan Gratis. Cancelar el plan no cierra la cuenta, que se rige por la sección 19, y no se devuelven los días no usados del mes pagado. RepuesTop emite el documento tributario que corresponda por cada cobro del plan.
Las tiendas incorporadas antes de que existieran los planes mantienen sus condiciones hasta la fecha que les informe la Plataforma y después quedan en el plan Gratis, salvo que contraten un plan pagado; para contratarlo, o para seguir publicando en el plan Gratis, firman el contrato actualizado.
El dinero de cada venta queda disponible para retiro 11 días después de la entrega al comprador, una vez finalizado el pedido y siempre que no existan reclamos en mediación, devoluciones pendientes o sospechas de fraude.

9. RETIROS Y FACTURA DE COMISIÓN
El vendedor solicita el retiro de su saldo disponible desde la Plataforma, sin monto mínimo, y debe tener registrados sus datos bancarios completos. Solo puede haber un retiro en curso a la vez. Según el plan de la tienda, puede haber un mínimo de días entre un retiro y el siguiente, que la Plataforma informa en «Mi plan».
Los retiros se pagan por transferencia bancaria el jueves siguiente a la solicitud. Al pagar cada retiro, RepuesTop emite la factura por la tarifa de servicio y el cargo por procesamiento de pago, con su IVA, correspondientes a las ventas incluidas en ese retiro (mientras rija una comisión de 0%, solo por este último), para que el vendedor la utilice como crédito fiscal; ningún retiro se paga sin su factura.

10. RETENCIÓN DE PAGOS, REEMBOLSOS Y RECLAMOS GRAVES
RepuesTop podrá retener pagos ante sospecha de fraude, incumplimiento, reclamo, venta de producto falsificado o ilegal, falta de entrega, documentación inconsistente, revisión en curso, suspensión de la cuenta o cualquier circunstancia que razonablemente requiera revisión. Mientras una venta esté en mediación, su dinero no se puede retirar.
La venta queda retenida mientras el caso esté en mediación, incluido el tiempo en que se coordina una devolución, un cambio o una reparación. El vendedor autoriza expresamente a RepuesTop a aplicar, con cargo al dinero retenido de esa venta, los reembolsos totales o parciales que ordene la mediación. Si la mediación resuelve un reembolso, RepuesTop no cobra comisión sobre el monto devuelto, pero el vendedor asume el costo de la pasarela de toda la venta y el cargo que la pasarela cobra por el reembolso. Lo que no pueda descontarse de la propia venta, o el reembolso de una venta que ya se le pagó (hasta 30 días desde la recepción), queda como un cargo que se descuenta de sus próximos retiros o se cobra por transferencia.

11. CONFIRMACIÓN DEL PEDIDO, BOLETA E IMPUESTOS
Para confirmar un pedido pagado y pasarlo a preparación, el vendedor debe completar los pasos que pida la Plataforma: confirmar la disponibilidad y la entrega, verificar la compatibilidad con el vehículo del comprador y subir la boleta o factura de la venta. La Plataforma le recuerda los pedidos sin confirmar.
El vendedor será responsable de emitir boleta o factura al comprador por cada venta, según corresponda legal y tributariamente. Subir el documento es obligatorio para confirmar el pedido y el comprador lo recibe por correo.
Si no emite el documento correspondiente, RepuesTop podrá notificarlo y aplicar medidas en caso de reiteración o gravedad.
Si una venta se devuelve o se anula, total o parcialmente, el vendedor debe emitir la nota de crédito que corrige su boleta o factura y subirla en el detalle de la venta. Si el reembolso ocurre después de pagado el retiro, RepuesTop emite la nota de crédito que corresponda sobre su propia factura.

12. DESPACHO, RETIRO Y ENTREGA
El vendedor será responsable del despacho, entrega o habilitación de retiro en tienda de los productos vendidos, según las modalidades que ofrezca: retiro en tienda, despacho dentro de su comuna (con el costo que él fija, pagado junto con la compra) y envío fuera de la comuna por courier con pago al recibir.
El vendedor debe despachar o dejar listo para retiro cada pedido dentro de 2 días hábiles desde la confirmación del pago (lunes a viernes, sin feriados). Si no lo hace, el comprador puede cancelar su compra mientras el pedido esté pagado o en preparación, con reembolso inmediato, o iniciar un reclamo.
En el retiro en tienda, el comprador recibe un código (PIN) de 6 dígitos y el vendedor debe ingresarlo para entregar el producto; la Plataforma limita los intentos fallidos.
Si el comprador no confirma la recepción, esta se da por confirmada automáticamente a los 10 días del envío por courier y a los 2 días del despacho dentro de la comuna. El vendedor puede declarar la entrega: si el comprador no indica en 48 horas que no la recibió, se da por recibida; si lo indica, el caso pasa a mediación.

13. GARANTÍA, DEVOLUCIÓN Y RETRACTO
El vendedor deberá cumplir rigurosamente con la garantía legal y demás obligaciones de protección al consumidor establecidas en la Ley N° 19.496 y la Ley N° 21.398.

A. DERECHO A RETRACTO (10 DÍAS CORRIDOS):
El vendedor reconoce que el comprador persona natural tiene derecho a retractarse de su compra, sin expresar causa, dentro de diez (10) días corridos desde la recepción, devolviendo el producto con sus elementos originales en buen estado. El retracto no procede si el producto se deterioró por hecho del comprador (instalado, conectado, probado o usado más allá de revisarlo, de modo que no pueda venderse en el estado en que se entregó) ni en los productos a pedido o codificados al VIN, exclusión que el vendedor debe informar en la publicación antes del pago (Decreto N° 52 de 2024). Tampoco procede en los productos de la categoría Eléctrico y sus subcategorías, exclusión que RepuesTop aplica a toda la Plataforma y que informa al comprador en la publicación, donde la confirma antes de agregar el producto al carro o comprarlo; la garantía legal de esos productos se mantiene. El vendedor no puede agregar otras exclusiones.
El comprador ejerce el retracto mediante un reclamo en la Plataforma y devuelve el producto a la dirección de la tienda con flete a su cargo. El vendedor debe recibir la devolución, revisarla y confirmar en el chat del caso, dentro de 5 días hábiles desde que el comprador informa el despacho o la entrega, si llegó en buen estado o si la objeta con fotografías; si no responde en ese plazo, se presume recibida en buen estado. Confirmada o presumida la recepción, el mediador ordena el reembolso con cargo a la venta conforme a la sección 10.

B. GARANTÍA LEGAL DE SEIS (6) MESES:
El vendedor es el único y directo responsable de la garantía legal de seis (6) meses (artículos 19 a 21 de la Ley N° 19.496) frente al comprador cuando el repuesto presente fallas, defectos, no corresponda a lo ofrecido o resulte incompatible por error de la tienda. El comprador elige entre reparación gratuita, reposición o devolución del dinero, y el vendedor no puede imponerle un orden. Los fletes de ida y vuelta son de cargo del vendedor.
Si el comprador elige el cambio o la reparación, el vendedor debe entregar el reemplazo o el producto reparado dentro de diez (10) días hábiles desde que recibe el producto devuelto, e informarlo en el chat del caso. Si no cumple en ese plazo, el mediador ordena el reembolso total con cargo a la venta. Pasados los 10 días desde la recepción, RepuesTop canaliza estos casos mediante una solicitud de soporte y el vendedor responde directamente al comprador.

C. EVALUACIÓN Y MEDIACIÓN:
El vendedor deberá responder con prontitud las preguntas y solicitudes del caso. Si surge controversia sobre el estado del producto devuelto (por ejemplo, si fue instalado, dañado o manipulado indebidamente), el mediador de RepuesTop resuelve con la evidencia técnica y documental aportada por ambas partes.

14. RECLAMOS Y MEDIACIÓN
Comprador y vendedor pueden iniciar un reclamo desde el detalle del pedido. Los reclamos y la mediación solo proceden respecto de ventas pagadas dentro de RepuesTop.
Si no hay acuerdo, cualquiera de las partes puede pedir la intervención de un mediador de RepuesTop dentro de los 10 días corridos desde la recepción. RepuesTop también podrá intervenir cuando detecte una situación que requiera revisión.
Ambas partes podrán subir evidencia en los formatos que la Plataforma habilite (imágenes y PDF). Durante la mediación, la Plataforma envía a cada parte preguntas con opciones para elegir; la opción elegida queda registrada y la Plataforma informa a la otra parte el paso siguiente, con el plazo que tiene para responder. Si una parte no responde dentro de ese plazo, la Plataforma se lo informa a la otra y le pregunta cómo desea continuar. El vendedor también puede iniciar el cuestionario cuando es él quien pide el mediador. El caso permanece abierto, con la venta retenida, mientras se coordina una devolución, un cambio o una reparación. El mediador puede ordenar un reembolso total o parcial con cargo a la venta, dejar constancia de que la tienda cumplió la reposición o la reparación, disponer que la devolución del dinero la haga directamente la tienda cuando la venta ya se le pagó y pasaron más de 30 días desde la recepción, o resolver a favor del vendedor (producto conforme, entrega acreditada, reclamo fuera de plazo o retracto que no procede). Un reembolso total con cargo a la venta procede también cuando el vendedor no cumple en plazo el cambio o la reparación. La decisión de RepuesTop será obligatoria dentro de la Plataforma, sin perjuicio de los derechos legales de las partes.

15. REPUESTOS PROMOCIONADOS Y MONEDAS
El vendedor puede promocionar repuestos para que aparezcan primero en las búsquedas durante 30 días. Llevan el sello "Promocionado", para que el comprador sepa que la tienda paga por ese lugar. Solo se pueden promocionar repuestos con precio publicado; si el repuesto queda sin precio, deja de aparecer primero hasta que vuelva a tenerlo y los días siguen corriendo. El precio se informa antes de pagar, y también puede pagarse con 160 Monedas. La tienda puede tener hasta 10 repuestos promocionados a la vez.
Al contratar su primer plan, la tienda recibe 2 promociones de regalo, por una sola vez. Promocionar de nuevo suma 30 días. Al terminar no hay cobro automático, y quitar la promoción antes de tiempo no devuelve el pago.
Quien aceptó una versión anterior de estos Términos conserva las activaciones gratis que no haya usado.
${MONEDAS_TERMS}

16. TALLERES Y SERVICIOS AUTOMOTRICES, DIAGNÓSTICO, CITAS Y FALLAS
Si el vendedor también presta un servicio automotriz y lo acredita como taller, rigen las siguientes condiciones:
${MURAL_SERVICIOS_TERMS}

17. SUSPENSIÓN, SANCIONES Y REVISIÓN
RepuesTop podrá suspender la cuenta del vendedor en casos de no respuesta reiterada, incumplimiento de plazos, venta de productos falsificados, ilegales o sin procedencia, documentos falsos, fraude, incumplimientos graves, operaciones externas, manipulación de evidencias o afectación de la Plataforma. Al suspenderla, sus publicaciones se ocultan y los pedidos no pagados se anulan. Según la gravedad, la suspensión puede ser:
• Temporal: por un plazo determinado, al cabo del cual la cuenta se reactiva sola. El vendedor debe cumplir los pedidos ya pagados dentro de 2 días hábiles desde su pago, y el comprador tiene 7 días para retirar en tienda. Sus fondos quedan congelados hasta la reactivación.
• Definitiva: el vendedor debe cumplir los pedidos ya pagados en el mismo plazo, con un máximo de 72 horas desde la suspensión, y el comprador tiene 5 días para retirar en tienda. Sus fondos quedan en reserva hasta 30 días hábiles desde su última venta, para cubrir reclamos y devoluciones.
• Por fraude: los pedidos no despachados se cancelan y reembolsan de inmediato, y los fondos quedan retenidos hasta la revisión de RepuesTop.
En los dos primeros casos, si un pedido no se cumple dentro del plazo, RepuesTop lo cancela y reembolsa al comprador.
El vendedor puede pedir la revisión de la medida desde la Plataforma. La revisión será realizada por el área designada por RepuesTop, que podrá solicitar antecedentes adicionales y resolver mantener, modificar o levantar la medida.

18. PROPIEDAD INTELECTUAL Y CONTENIDO
El vendedor autoriza a RepuesTop a mostrar su nombre comercial, logo, tienda, productos, descripciones, precios, imágenes y demás información necesaria para operar la Plataforma. Esta autorización no implica cesión de propiedad intelectual, salvo lo necesario para prestar el servicio.
El vendedor declara que las imágenes, marcas, textos y descripciones que sube son propias, públicas, autorizadas o lícitamente utilizables. El vendedor será responsable frente a terceros por infracciones de propiedad intelectual, uso de imágenes no autorizadas o información engañosa.
Las opiniones de los compradores sobre la tienda y sus productos son públicas. El vendedor puede reportar las que no cumplan las normas de la comunidad de los Términos del comprador, pero no puede pedir que se oculten solo por ser negativas, ni ofrecer beneficios a cambio de opiniones.

19. CIERRE DE CUENTA
El vendedor puede cerrar su cuenta desde la Plataforma. No se puede cerrar mientras existan pedidos o mediaciones en curso o un retiro solicitado. El cierre se hace efectivo 30 días después de solicitarlo y en ese plazo puede revertirlo iniciando sesión nuevamente. El saldo de Monedas se pierde al cerrar la cuenta.
RepuesTop podrá conservar información necesaria por motivos legales, contables, tributarios, de seguridad, prevención de fraude, mediación, cumplimiento contractual o defensa ante reclamaciones, conforme a la Política de Privacidad.

20. MODIFICACIONES
RepuesTop podrá modificar estos Términos, comisiones, reglas de operación o condiciones comerciales. Los cambios relevantes serán informados mediante notificación en la Plataforma, aviso al iniciar sesión u otro canal disponible. Si el vendedor no acepta nuevas condiciones obligatorias, no podrá continuar operando en la Plataforma.

21. LEY APLICABLE
Estos Términos se rigen por las leyes de Chile. El vendedor acepta utilizar previamente los canales internos de soporte, reclamo y mediación de RepuesTop, sin perjuicio de los derechos y acciones que correspondan conforme a la ley.

22. REPRESENTANTE LEGAL
${REPRESENTANTE_LEGAL}`;

export const TALLER_TERMS = `CONDICIONES DEL TALLER AUTOMOTRIZ
${IDENTIFICACION_EMPRESA} (en adelante, "RepuesTop" o "la Plataforma"), y el taller individualizado en la cuenta que se registra (en adelante, "el Taller"), acuerdan estas Condiciones. Contacto: ${EMPRESA.correo}.

1. OBJETO
Estas Condiciones regulan el uso por el Taller de su perfil público, el buscador de talleres, el servicio Diagnóstico, la agenda de citas, los comentarios y diagnósticos en las fallas de los compradores, los referidos y las Monedas. Se complementan con la sección 15 de los Términos del comprador, que describe cada una de esas funciones, y con la Política de Privacidad. Como el Taller también puede comprar repuestos y registrar necesidades de compra, en esa calidad se rige además por los Términos del comprador. Si hay diferencias sobre una función de taller, prevalecen estas Condiciones.

2. NATURALEZA DE LA RELACIÓN
RepuesTop es una plataforma tecnológica de vitrina, contacto y agenda. El Taller presta sus servicios por cuenta propia, bajo su responsabilidad. Estas Condiciones no crean sociedad, mandato, agencia, franquicia, representación ni relación laboral. RepuesTop no presta, supervisa, garantiza ni cobra los servicios del Taller, no recibe su pago y no media en controversias sobre su calidad, precio, plazo o resultado; la mediación de RepuesTop cubre solo las compras de productos pagadas en la Plataforma.

3. ACREDITACIÓN Y VERACIDAD
El Taller declara que sus antecedentes y documentos (cédula de identidad de su responsable, inicio de actividades y patente municipal) son verdaderos y vigentes, y se obliga a mantenerlos actualizados e informar a RepuesTop cualquier cambio de giro, dirección o término de actividades. Solo se muestra al público el Taller acreditado. RepuesTop puede aprobar la acreditación, pedir correcciones, rechazarla, ocultar el perfil o revocarla si los antecedentes son falsos o inconsistentes, o si el Taller incumple estas Condiciones. RepuesTop puede pedir documentos actualizados en el futuro.

4. PLAN DEL TALLER Y MONEDAS
Cuando rijan los planes de talleres de «Planes y precios», el Taller acreditado aparece en el buscador con el plan Gratis, sin mensualidad ni tarjeta; mientras no rijan, el buscador y las citas siguen las reglas del servicio Diagnóstico de la sección 15, letra D, de los Términos del comprador. Las citas en línea, los diagnósticos en las fallas y las demás funciones de cada plan son las que la Plataforma muestra en «Planes y precios» al contratar. Al activar un plan pagado, el Taller acepta el valor de la inscripción y de la mensualidad que la Plataforma le muestra en ese momento, con IVA incluido (hoy la inscripción no tiene costo), y autoriza el cobro automático de la mensualidad con la tarjeta que inscribe en Flow, pasarela de pago externa. El primer cobro se hace al terminar el período sin mensualidad que se le informa al activar (hoy, un mes para los primeros talleres que lo activan); los premios por necesidades de compra o por referidos pueden correrlo. Si un cobro falla, el Taller conserva su plan durante el plazo que informe la Plataforma para ponerse al día con el enlace de pago o cambiando su tarjeta; vencido el plazo, pasa al Gratis hasta que pague. El Taller puede cancelar su plan en cualquier momento desde la Plataforma: se cancelan los cobros siguientes, lo sigue usando hasta el último día ya pagado y después pasa al Gratis, sin que se borre nada; hasta ese día puede volver a activarlo. Lo ya cobrado no se devuelve, salvo error de cobro atribuible a RepuesTop. El valor y las condiciones que el Taller aceptó al activar no cambian mientras mantenga ese plan; RepuesTop puede modificar los de los planes nuevos, informándolo en la Plataforma. Las Monedas ya no pagan el Diagnóstico: sirven para destacar productos si el usuario tiene una tienda aprobada y se rigen por la sección 16 de los Términos del comprador. RepuesTop emite el documento tributario que corresponda por cada cobro del plan.

5. RESPONSABILIDAD POR LOS SERVICIOS
El Taller es el único responsable de sus servicios, precios, plazos y garantías, de los repuestos e insumos que use y de emitir la boleta o factura de cada servicio, y debe cumplir la normativa aplicable, incluida la protección de los consumidores (Ley N° 19.496). Los precios «desde» de su perfil y los precios estimados de sus diagnósticos son referenciales y el Taller debe respetar el presupuesto que acuerde con el cliente. El diagnóstico hecho a distancia es una orientación y no reemplaza la revisión del vehículo en el Taller. El Taller no puede ofrecer servicios que no presta ni usar la marca RepuesTop para otros fines.

6. CITAS Y RESULTADOS
El Taller debe mantener correcto su horario, responder las solicitudes de cita a tiempo, atender las citas que acepte y respetar las reglas de cancelación y reagendamiento de la sección 15. Debe registrar con veracidad el resultado de cada cita y la calificación que da al cliente. Las calificaciones que recibe son públicas; el Taller no puede ocultarlas ni eliminarlas, ni ofrecer beneficios a cambio de ellas, aunque puede reportar las que incumplan las normas de la comunidad. RepuesTop puede retirar las calificaciones fraudulentas o manipuladas.

7. DATOS PERSONALES DE LOS CLIENTES
El Taller recibe datos de sus clientes (nombre, teléfono, correo, vehículo, patente, foto de perfil, dirección, descripción de la falla, historial de citas y calificaciones) para atender ese servicio, emitir su documento tributario y atender la garantía y los reclamos del servicio. Los trata como responsable independiente, conforme a la Ley N° 19.628 y, desde el 1 de diciembre de 2026, a la Ley N° 21.719. El Taller se obliga a: (a) usarlos solo para esas finalidades; (b) no venderlos, cederlos, usarlos para publicidad, mensajes masivos o perfilamiento, ni publicarlos; (c) resguardarlos con medidas de seguridad razonables; (d) eliminarlos cuando ya no los necesite, salvo obligación legal de conservarlos; (e) atender los derechos que los clientes ejerzan ante él; y (f) avisar a RepuesTop de inmediato si sufre una filtración o acceso no autorizado que los afecte. El incumplimiento de esta cláusula es causal de suspensión inmediata.

8. CONDUCTA
El Taller no puede compartir teléfonos, correos, enlaces, redes sociales ni otros datos de contacto en los comentarios o diagnósticos de las fallas (salvo el teléfono permitido en el diagnóstico privado una vez confirmada una cita) ni en el chat de la cita con fines ajenos a ella; no puede manipular calificaciones, diagnósticos ni referidos, ni obtener referidos por medios engañosos, masivos o abusivos, y debe respetar las normas de la comunidad de los Términos del comprador.

9. SUSPENSIÓN Y TÉRMINO
RepuesTop puede suspender al Taller por información o documentos falsos, engaño a los clientes, incumplimiento de estas Condiciones, uso indebido de datos de clientes o riesgo para la Plataforma. Al suspenderlo, su perfil sale del buscador, no recibe citas nuevas, no puede comentar ni diagnosticar fallas, y sus citas vigentes se cancelan y se avisa a los clientes. El Taller puede pedir la revisión de la medida desde la Plataforma, y RepuesTop puede mantenerla, modificarla o levantarla. El Taller puede cerrar su cuenta desde la Plataforma; el cierre se hace efectivo 30 días después de solicitarlo y en ese plazo puede revertirlo iniciando sesión nuevamente. El saldo de Monedas no usado y el período de Diagnóstico vigente se pierden al cerrar la cuenta. Al cierre efectivo se eliminan los documentos de acreditación y se anonimizan los datos personales de sus citas y chats, salvo lo que deba conservarse por obligación legal. Las obligaciones sobre datos personales subsisten al término.

10. MODIFICACIONES
RepuesTop puede modificar estas Condiciones por razones legales, operativas, comerciales, tecnológicas o de seguridad. Los cambios relevantes se informan mediante la Plataforma, aviso al iniciar sesión, correo u otro canal disponible, y pueden exigir una nueva aceptación; el Taller que no la acepte no podrá seguir usando las funciones de taller.

11. ACEPTACIÓN DIGITAL Y LEY APLICABLE
La aceptación mediante casilla u otro mecanismo digital equivalente es manifestación expresa de voluntad y equivale a firma electrónica simple. RepuesTop registra la fecha, hora, cuenta, versión, dirección IP y datos técnicos necesarios para acreditarla. Estas Condiciones se rigen por las leyes de la República de Chile. El Taller puede usar los canales de soporte de RepuesTop, sin perjuicio de los derechos y acciones que la ley le reconozca ante los tribunales competentes.

12. REPRESENTANTE LEGAL
${REPRESENTANTE_LEGAL}`;

export const PRIVACIDAD_POLICY = `1. RESPONSABLE DEL TRATAMIENTO
El responsable del tratamiento de datos personales es ${IDENTIFICACION_EMPRESA}, titular de RepuesTop, disponible como aplicación móvil y sitio web (en adelante, "la Plataforma"). Para asuntos de privacidad, el canal de contacto es contacto@repuestop.cl, sin perjuicio de otros canales que se habiliten dentro de la Plataforma.
Esta Política se ajusta a la Ley N° 19.628 y a las modificaciones introducidas por la Ley N° 21.719, que entran en vigencia el 1 de diciembre de 2026, así como a la normativa chilena aplicable en materia de datos personales, comercio electrónico y protección de los consumidores.

2. DATOS QUE RECOPILAMOS
RepuesTop recopila los datos que el usuario ingresa en formularios, los que se generan por el uso de la Plataforma y los necesarios para compras, pagos, reclamos, soporte y seguridad.
• Datos de cuenta: nombre, correo, teléfono, foto de perfil y contraseña (guardada de forma irreversible, nunca en texto legible). Si el usuario inicia sesión con Google, RepuesTop recibe de Google su nombre, correo y foto de perfil.
• Datos del comprador: RUT, dirección, comuna y región de entrega, datos para boleta o factura (razón social y giro, si los ingresa), historial de compras y cotizaciones, calificaciones y opiniones (nota, comentario y fotos), preguntas publicadas, favoritos, reclamos y evidencias.
• Datos del vendedor: razón social, RUT de la empresa, giro, dirección, teléfono, correo, datos bancarios para el pago de sus ventas, documentos de validación, situación tributaria ante el SII (verificada al alta y cada seis meses), información de la tienda y datos del representante legal.
• Datos del representante legal: nombre, RUT, cédula de identidad, datos de contacto y antecedentes necesarios para validar su identidad y representación.
• Datos de los talleres y servicios automotrices: nombre y datos de contacto del responsable, nombre del negocio, RUT, giro, dirección y su ubicación en el mapa, teléfono o WhatsApp, horarios, logo y fotos, descripción, servicios y precios, documentos de acreditación (cédula de identidad del responsable, inicio de actividades y patente municipal), calificaciones recibidas, uso del servicio Diagnóstico y código de referido.
• Datos de las recargas de Monedas: packs comprados, pagos, documentos de compra y su uso en productos destacados y, para los talleres sin plan, en el servicio Diagnóstico.
• Datos de los planes de pago de tiendas y talleres: plan y montos aceptados; fecha, hora, dirección IP y navegador de la aceptación; identificadores del cliente y de la suscripción en Flow; tipo y últimos cuatro dígitos de la tarjeta inscrita; cobros con su estado y documento tributario, y el motivo que se escriba al pedir la garantía o la baja.
• Datos de las citas que el usuario agenda con un taller: nombre, teléfono, correo, foto de perfil, patente, datos del vehículo, dirección si el servicio es a domicilio, descripción del servicio solicitado, mensajes del chat de la cita, resultado que registra el taller (realizada, no asistió o no realizada, con su detalle y costo) y las calificaciones que se dan el taller y el cliente.
• Datos de las fallas automotrices que registra el comprador: patente (opcional), marca, modelo, año, versión, motor, combustible, chasis, kilometraje, descripción, síntomas, fotos, comuna y región, la dirección y el punto en el mapa donde está el vehículo si pide que el taller lo recoja o lo atienda a domicilio (sección 5), y los comentarios y diagnósticos que reciben de los talleres, con sus precios estimados.
• Datos de los encargos de repuestos que publica el comprador («Encargar repuesto»): repuestos solicitados, su descripción y cantidad, fotos de muestra, datos del vehículo (patente, marca, modelo, año, versión, motor y chasis), presupuesto sugerido, plazo y tipo de envío, comuna y región, dirección de entrega, comentarios, las ofertas que recibe de las tiendas y su respuesta a cada una, el motivo si lo cancela y la calificación que le deja la tienda cuya oferta aceptó.
• Datos de los captadores del programa de referidos: nombre, RUT, comuna, fotografía de la cédula de identidad por ambos lados, certificado de antecedentes, datos bancarios para el pago de comisiones, contenido que publican en redes sociales para el programa y registro de las tiendas y compradores que refieren.
• Datos del vehículo consultado: patente, marca, modelo, versión, año, VIN, chasis u otros datos ingresados o derivados de la consulta.
• Datos de ubicación: solo cuando el usuario lo autoriza, en los términos de la sección 5.
• Datos técnicos y de seguridad: fecha y hora de las acciones dentro de la Plataforma, dirección IP y navegador o dispositivo con que se aceptan los documentos legales, dirección IP de cada solicitud en los registros técnicos, identificador del dispositivo para notificaciones, incidencias y datos necesarios para prevenir fraude o abuso.

3. FINALIDADES DEL TRATAMIENTO
• Crear y administrar cuentas de comprador, vendedor, taller y captador.
• Validar vendedores formalizados, talleres, captadores, sus documentos y representantes legales.
• Permitir la búsqueda de repuestos por patente, VIN, chasis, modelo, año, versión o búsqueda manual.
• Procesar cotizaciones, compras, pagos, despachos, retiro en tienda y seguimiento de pedidos.
• Publicar el perfil de los talleres y su buscador, gestionar la agenda de citas, su chat, sus recordatorios y su resultado, y procesar las recargas de Monedas y el servicio Diagnóstico.
• Gestionar las fallas automotrices: avisar a los talleres dentro del alcance elegido por el comprador, mostrar el mural de fallas y los comentarios y diagnósticos, y moderarlos.
• Gestionar los encargos de repuestos: avisar a las casas de repuestos verificadas, mostrar el encargo en el mural de encargos, recibir y comparar sus ofertas, concretar la compra de las ofertas aceptadas, permitir que la tienda califique al comprador y moderar los comentarios.
• Calcular la reputación del comprador y las calificaciones de los talleres a partir de las citas y de las calificaciones de tiendas y talleres.
• Gestionar los códigos de referido de los talleres y los períodos gratis que obtienen, en su plan o en el servicio Diagnóstico.
• Activar y administrar los planes de pago de tiendas y talleres: hacer los cargos automáticos, avisar vencimientos e impagos, tramitar la baja y emitir los documentos de cada cobro.
• Mostrar al usuario, si lo autoriza, las casas de repuestos, talleres y servicios más cercanos a su ubicación.
• Gestionar el programa de captadores: atribuir los referidos, calcular y pagar las comisiones y revisar el contenido publicado para el programa.
• Compartir los datos mínimos necesarios entre las partes para concretar una compra, cita, facturación, entrega, garantía o reclamo.
• Gestionar soporte, reclamos, mediaciones, apelaciones, bloqueos y prevención de fraude.
• Moderar las opiniones, preguntas y mensajes: detectar datos de contacto al publicarlos y revisar los contenidos reportados.
• Coordinar las devoluciones, reposiciones y reparaciones acordadas en una mediación.
• Enviar notificaciones y correos transaccionales relacionados con seguridad, pagos, pedidos, citas, reclamos, mediaciones y cambios de los documentos legales.
• Cumplir obligaciones legales, tributarias, contables, contractuales y de seguridad.
• Mantener la operación, estabilidad y seguridad de la Plataforma y corregir sus fallas.
RepuesTop no vende datos personales ni los utiliza para elaborar perfiles con fines publicitarios.

4. DATOS DEL VEHÍCULO
RepuesTop trata los datos del vehículo consultado, incluyendo patente, marca, modelo, versión, año, VIN, chasis u otros antecedentes necesarios para orientar la búsqueda de productos compatibles. Para identificar el vehículo a partir de la patente, RepuesTop la consulta a un proveedor externo de información vehicular.
El vehículo con el que el usuario busca se guarda en su propio dispositivo. Cuando el usuario cotiza, compra o agenda una cita, los datos del vehículo quedan asociados a esa operación para verificar la compatibilidad del repuesto o preparar el servicio, y se usan además para soporte, prevención de errores y reclamos. RepuesTop no garantiza que la información del vehículo sea siempre exacta o completa.
Quién ve la patente y el chasis: en una falla, la patente la ve solo el comprador que la registró (y el taller con el que agenda una cita, mientras la cita está vigente), y el chasis lo ven solo el comprador y los talleres con la acreditación aprobada, para diagnosticar. En un encargo de repuestos, la patente se muestra a los demás de forma parcial y el chasis lo ven solo el comprador y las casas de repuestos verificadas, para confirmar la compatibilidad de lo que ofertan. Ningún otro usuario ni visitante ve esos datos.

5. UBICACIÓN (GEOLOCALIZACIÓN)
RepuesTop usa la ubicación del dispositivo para dos fines. El primero es mostrar al usuario a qué distancia están las casas de repuestos, talleres y servicios automotrices publicados en la Plataforma, ordenarlos del más cercano al más lejano y sugerirle su comuna para filtrar resultados cercanos.
• Cuándo se usa: solo con la Plataforma abierta y en uso. El permiso se pide únicamente cuando el usuario elige una opción de cercanía, como el ícono de ubicación ("cerca de mí"), ordenar por "más cercano" o "usar mi ubicación" en el filtro de comuna. Si ya lo otorgó, la Plataforma muestra la distancia al abrir el directorio de tiendas, el buscador de talleres o el perfil de un taller. El permiso también se pide si el comprador elige «Estoy aquí ahora» al registrar una falla (segundo fin, más abajo). RepuesTop no accede a la ubicación en segundo plano ni con la aplicación cerrada.
• Qué dato se usa: la posición aproximada del dispositivo, sin el modo de alta precisión, y el nombre de la comuna y región que se deriva de ella.
• Autorización: el usuario la otorga mediante el permiso de ubicación de su teléfono o de su navegador. Es voluntaria: sin ella, la Plataforma funciona igual y el usuario puede elegir su comuna o región manualmente; solo dejará de ver la distancia a cada tienda o taller.
• Conservación: las coordenadas que se usan para las distancias se procesan en el dispositivo del usuario. No se envían a los servidores de RepuesTop, no se guardan en la cuenta ni se asocian al historial del usuario. En el sitio web se mantienen en la memoria del navegador solo mientras la página permanezca abierta.
• Terceros: la ubicación que se usa para las distancias no se comparte con tiendas, talleres ni captadores, y no se usa para publicidad, elaboración de perfiles ni venta de datos. Si el teléfono o el navegador no logra identificar la comuna, la Plataforma envía las coordenadas, sin ningún dato de la cuenta, a un servicio externo de mapas ubicado en Alemania, con el único fin de obtener el nombre de la comuna.
• Retiro del permiso: el usuario puede retirarlo en cualquier momento desde los ajustes de su teléfono o de su navegador. Desde ese momento la Plataforma deja de usar su ubicación.
El segundo fin es ubicar el vehículo de una falla. Si el comprador pide que el taller recoja el vehículo o lo atienda a domicilio, puede indicar dónde está con su dirección principal, con otra dirección o con su ubicación actual («Estoy aquí ahora»). Si elige su ubicación actual, la Plataforma toma la posición del dispositivo en ese momento, la convierte en una dirección mediante el servicio externo de mapas indicado arriba y guarda la dirección y el punto junto a la falla. Los talleres con la acreditación aprobada ven la comuna y una zona aproximada, de alrededor de un kilómetro, para saber si les queda cerca; la dirección exacta y el punto los recibe solo el taller cuyo diagnóstico el comprador acepta. Se conservan mientras exista la falla. Si el comprador no pide recogida ni atención a domicilio, la falla no guarda ninguna ubicación.
La ubicación de las tiendas y talleres es distinta: RepuesTop convierte en coordenadas la dirección pública que cada tienda o taller publica, para mostrarla en el mapa y calcular distancias. Esa información es pública por decisión de quien la publica.

6. COMPARTICIÓN DE DATOS
RepuesTop comparte datos del comprador con el vendedor solo cuando es necesario para gestionar una cotización, compra, boleta o factura, despacho, retiro, garantía, devolución, reclamo o mediación.
RepuesTop comparte datos del vendedor con el comprador solo en el detalle de la compra, publicación, tienda, soporte, garantía, despacho o reclamo.
En una mediación, RepuesTop entrega al comprador la dirección de la tienda para que devuelva el producto, y al vendedor la dirección de entrega del comprador cuando debe enviarle un reemplazo o el producto reparado. Lo que cada parte escribe o elige en el chat de mediación, y las fotografías que adjunta, quedan en el expediente del caso, visible para esa parte y el mediador.
Cuando el usuario agenda una cita, sus datos de contacto, los datos del vehículo y la descripción del servicio se comparten con el taller o servicio que eligió. El perfil público de un taller (nombre del negocio, logo, fotos, descripción, servicios y precios, horario, teléfono, WhatsApp y calificaciones, y su dirección y mapa mientras tiene el servicio Diagnóstico vigente) es visible para cualquier visitante, sin documentos de acreditación, RUT ni correo. Cuando rijan los planes de talleres de «Planes y precios», el perfil muestra también, con cualquier plan, la dirección, el mapa y el correo de la cuenta del taller como contacto, y el teléfono y el WhatsApp según su plan; los documentos de acreditación y el RUT no se publican nunca. Las calificaciones de un taller muestran el nombre abreviado y la foto de perfil de quien lo calificó. Cuando un comprador registra una falla, el mural público muestra la falla con el nombre abreviado, la foto de perfil y la fecha de creación de la cuenta de su dueño, sin patente; los talleres acreditados de su alcance ven además las fotos, el chasis y, si el dueño pide recogida, la dirección de recogida, y el comprador ve los comentarios y diagnósticos de los talleres. El diagnóstico es privado: solo lo ven el dueño de la falla y el taller que lo escribió. La reputación del comprador, la calificación que le dejan los talleres y las tiendas, puede ser vista por los talleres con que interactúa.
El taller que recibe los datos de un cliente (contacto, vehículo, patente, foto, dirección y descripción de la falla) los trata como responsable independiente y solo puede usarlos para atender ese servicio, su facturación, garantía y reclamos, según los Términos; no puede venderlos, cederlos, usarlos para publicidad ni publicarlos. La patente se muestra al taller mientras la cita está vigente y deja de mostrarse al terminar.
Las opiniones que publica el comprador (nota, comentario y fotos) son visibles para cualquier visitante de la Plataforma, con su nombre abreviado y su foto de perfil; las preguntas y respuestas de una publicación también son públicas. Cuando un usuario reporta un contenido, RepuesTop revisa ese contenido y los datos necesarios para resolver el reporte.
Cuando el comprador publica un encargo de repuestos, el encargo (repuestos, descripción, fotos, marca, modelo, año, versión y motor del vehículo, patente parcial, comuna y región, presupuesto, plazo y tipo de envío), sus comentarios y el perfil público del comprador (nombre abreviado, antigüedad en RepuesTop, calificaciones que le dejaron las tiendas e historial de encargos) son visibles para cualquier visitante en el mural de encargos; el chasis solo lo ven las casas de repuestos verificadas (sección 4). El nombre abreviado y la calificación como comprador también se muestran en sus fallas. Cada oferta la ven solo el comprador y la tienda que la envió. Al pagar una oferta aceptada, la tienda recibe los datos necesarios para la venta, como en cualquier compra.
RepuesTop no comparte la ubicación del usuario con ninguna de las partes anteriores, salvo la ubicación del vehículo de una falla en los términos de la sección 5.

7. PROVEEDORES EXTERNOS Y TRANSFERENCIAS INTERNACIONALES
RepuesTop utiliza proveedores externos que tratan datos por su cuenta y solo en la medida necesaria para prestarle sus servicios. Son de estas categorías:
• Pagos y devoluciones: Flow (Chile), la pasarela con que el usuario paga, que recibe el monto, el detalle de la compra y el correo del comprador. En los planes de tiendas y talleres, Flow recibe además el nombre y el correo de la cuenta, guarda la tarjeta inscrita y hace los cargos automáticos; RepuesTop solo recibe el tipo y los últimos cuatro dígitos. RepuesTop no recibe ni guarda el número completo ni el código de seguridad de las tarjetas.
• Pago de retiros a vendedores y captadores: el banco de RepuesTop en Chile, que recibe el nombre, el RUT y los datos bancarios del destinatario.
• Infraestructura tecnológica: alojamiento del servidor, de la base de datos y del sitio web, y almacenamiento de archivos (fotos, documentos, boletas, comprobantes y evidencias).
• Comunicaciones: envío de correos, notificaciones en el teléfono y actualizaciones de la aplicación.
• Inicio de sesión con Google: Google, cuando el usuario elige esa opción. En el sitio web, las fuentes tipográficas y el botón de inicio de sesión se cargan desde Google, que recibe la dirección IP y los datos del navegador del visitante.
• Direcciones y mapas: servicios de autocompletado de direcciones y de mapas; al abrir el mapa de un taller, Google Maps o Apple Maps. RepuesTop también usa el catastro de direcciones del Instituto Nacional de Estadísticas, alojado en sus propios servidores.
• Información vehicular por patente: un proveedor chileno de datos vehiculares, que recibe solo la patente consultada. RepuesTop guarda la respuesta para no repetir la consulta, sin asociarla a la cuenta del usuario.
• Video tutorial para tiendas en el sitio web y el panel de inventario, y reels de los negocios y de RepuesTop: YouTube (Google), en su modo de privacidad mejorada; solo recibe datos del navegador cuando alguien abre y reproduce el video.
• Monitoreo y registros técnicos: servicios que reciben el detalle de los errores del sitio web y los registros del servidor, que pueden incluir el correo o la patente asociados a una acción.
Varios de estos proveedores almacenan o procesan datos fuera de Chile, principalmente en Estados Unidos y la Unión Europea. RepuesTop elige proveedores que ofrecen medidas de seguridad y confidencialidad adecuadas y les entrega solo los datos necesarios para cada servicio. El usuario puede pedir la lista detallada de proveedores escribiendo a contacto@repuestop.cl.

8. CONSERVACIÓN DE DATOS
RepuesTop conserva los datos durante el tiempo necesario para cumplir las finalidades informadas, operar la cuenta, procesar compras, atender reclamos, cumplir obligaciones legales, tributarias, contables y contractuales, prevenir fraude, resolver mediaciones o defender derechos.
El expediente de los reclamos y mediaciones (mensajes, opciones elegidas, evidencias y veredicto) se conserva hasta cinco (5) años desde el cierre del caso, para atender reclamaciones y defender derechos; después se anonimiza.
El usuario puede cerrar su cuenta desde la Plataforma. El cierre se hace efectivo 30 días después de solicitarlo; en ese plazo puede revertirlo iniciando sesión nuevamente. Al vencer, los datos de la cuenta se anonimizan y se eliminan su foto de perfil, sus documentos de validación y las fotos de sus opiniones; sus opiniones quedan sin nombre ni foto de perfil. Se exceptúa la información que deba conservarse por obligaciones legales o tributarias, seguridad, prevención de fraude, compras, reclamos, mediaciones, liquidaciones pendientes o defensa ante reclamaciones, la que se conserva solo por el plazo que esas obligaciones exijan.
Las opiniones se conservan mientras su publicación exista o hasta que RepuesTop las oculte por moderación.
Al cierre efectivo de la cuenta de un taller se eliminan sus documentos de acreditación y se anonimiza su ficha; y al cierre de cualquier cuenta se anonimizan los datos personales que dejó en sus citas como cliente (nombre, teléfono, correo, patente, vehículo y notas) y se borran los mensajes de los chats de sus citas. Se conservan la fecha, el estado y el resultado de la cita.
La ubicación del dispositivo no se conserva, según lo indicado en la sección 5.

9. DERECHOS DEL USUARIO
El usuario puede ejercer los derechos de acceso, rectificación, supresión, oposición, portabilidad y bloqueo de sus datos personales, y los demás que le reconozca la normativa chilena.
Las solicitudes se realizan a contacto@repuestop.cl o por los canales que RepuesTop habilite, y se responden dentro de los plazos legales. RepuesTop puede pedir antecedentes para verificar la identidad del solicitante antes de responder. En el caso de la portabilidad, RepuesTop entrega los datos en un formato electrónico estructurado y de uso común. La exportación de datos incluye la ficha del taller, sus citas (como taller o como cliente) y las opiniones que el usuario escribió.
Cuando el tratamiento se basa en la autorización del usuario, como ocurre con la ubicación, este puede retirarla en cualquier momento, sin efecto retroactivo.

10. SEGURIDAD
RepuesTop adopta medidas razonables de seguridad técnica, administrativa y organizacional para proteger los datos contra acceso no autorizado, pérdida, alteración, filtración o mal uso. Entre ellas, los datos bancarios se guardan cifrados y la aplicación móvil impide capturar la pantalla donde se muestran.
Ningún sistema es absolutamente seguro. El usuario debe proteger sus credenciales, no compartir sus claves y avisar a RepuesTop si detecta accesos no autorizados.

11. MENORES DE EDAD
RepuesTop está dirigido a personas mayores de edad. No se permite el registro de menores de edad como compradores, vendedores, talleres ni captadores.

12. NOTIFICACIONES
RepuesTop envía notificaciones en el teléfono y correos transaccionales relacionados con seguridad, pagos, pedidos, citas y sus recordatorios, resultados y calificaciones, fallas nuevas dentro del alcance de un taller y los comentarios y diagnósticos sobre una falla, los premios del servicio Diagnóstico, reclamos, mediaciones, cambios de los documentos legales y funcionamiento de la cuenta. El usuario puede desactivar las notificaciones en el teléfono desde sus ajustes; los correos esenciales sobre sus operaciones y su cuenta se seguirán enviando.
RepuesTop no envía comunicaciones comerciales o promocionales. Si en el futuro lo hace, pedirá antes la autorización correspondiente.

13. CAMBIOS A ESTA POLÍTICA
RepuesTop podrá modificar esta Política de Privacidad por cambios legales, tecnológicos, operativos o de seguridad. Los cambios relevantes se informarán mediante la Plataforma, un aviso al iniciar sesión, correo u otro canal disponible.
Cuando corresponda, RepuesTop solicitará una nueva aceptación digital de la Política de Privacidad.

14. CONTACTO Y RECLAMOS ANTE LA AUTORIDAD
Para consultas o solicitudes sobre datos personales, privacidad o ejercicio de derechos, el usuario puede escribir a contacto@repuestop.cl o utilizar los canales habilitados en la Plataforma.
Sin perjuicio de lo anterior, el usuario puede presentar reclamos ante el Servicio Nacional del Consumidor (SERNAC) y, en materia de datos personales, ante la Agencia de Protección de Datos Personales una vez que entre en funciones conforme a la Ley N° 21.719.`;

/**
 * Secciones agregadas para el sitio web: la politica del movil no cubria cookies
 * ni el reclamo ante la autoridad. PENDIENTE DE REVISION LEGAL.
 */
export const PRIVACIDAD_WEB_EXTRA = `15. COOKIES Y ALMACENAMIENTO LOCAL EN EL SITIO WEB
RepuesTop utiliza almacenamiento local en el navegador únicamente para operar la Plataforma: mantener la sesión iniciada, proteger la cuenta, conservar el carrito y el pedido en curso, los favoritos, las direcciones guardadas, el saldo de Monedas y las preferencias de avisos, y recordar el vehículo y las patentes consultadas para mostrar repuestos compatibles. Si el usuario llega mediante el enlace de un captador, también se guarda el código de referido mientras dure la visita. La ubicación del navegador no se guarda en este almacenamiento (ver sección 5). Todas estas tecnologías son necesarias para prestar el servicio que el usuario solicita.

El sitio no utiliza cookies ni tecnologías de publicidad, marketing, analítica de audiencia, elaboración de perfiles ni seguimiento entre sitios. No hay rastreadores de terceros incorporados y no se venden ni ceden datos personales mediante estas tecnologías. Algunas páginas cargan recursos de Google: las fuentes tipográficas, el botón de inicio de sesión y el mapa del perfil de un taller. Al cargarlos, Google recibe la dirección IP y los datos del navegador del visitante, y el mapa puede usar cookies propias de Google conforme a sus políticas. Las tiendas pueden ver un video tutorial alojado en YouTube, en su modo de privacidad mejorada (youtube-nocookie.com): no se carga hasta que la tienda lo abre, y YouTube solo guarda datos en el navegador si se reproduce.

RepuesTop utiliza un servicio externo de monitoreo de errores para detectar y corregir fallas de la Plataforma. Ese servicio recibe el detalle técnico del error y la ruta del sitio donde ocurrió, con los identificadores numéricos y los datos sensibles de la dirección removidos antes del envío. No recibe datos de contacto, datos bancarios, contraseñas ni grabaciones de la sesión del usuario. El tratamiento se funda en el interés legítimo de mantener la seguridad, la disponibilidad y el correcto funcionamiento del servicio, y no en el consentimiento. Los servidores de este proveedor se encuentran fuera de Chile, conforme a lo indicado en la sección 7.

Al no existir tecnologías opcionales, la Plataforma no solicita una autorización de cookies: muestra un aviso informativo con el detalle de lo que se almacena, consultable en cualquier momento desde la sección de cookies del Centro de Ayuda. Si en el futuro RepuesTop incorpora tecnologías de analítica, marketing o perfilamiento, estas se mantendrán desactivadas hasta que el usuario otorgue una autorización libre, informada, específica e inequívoca, sin casillas preseleccionadas y revocable en cualquier momento.

El usuario puede además eliminar en cualquier momento el almacenamiento local desde la configuración de su navegador; hacerlo cerrará su sesión y vaciará el carrito.

Este esquema considera la Ley N° 21.719, que regula la protección y el tratamiento de datos personales y entra en vigencia el 1 de diciembre de 2026. RepuesTop actualizará esta política si cambian las obligaciones aplicables o la configuración tecnológica del sitio.`;
