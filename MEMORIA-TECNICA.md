# Memoria técnica — HUB de COSMART (sistema de gestión)

Documento pensado para adjuntar al trámite de **Inscripción de obra publicada/inédita (Software)** ante la DNDA, vía TAD. Describe qué es el sistema, cómo funciona y su arquitectura técnica — sin exponer código fuente, credenciales ni datos de clientes.

**Mantenimiento**: este documento se actualiza cada vez que se agrega o cambia una funcionalidad importante del sistema. No hace falta que Vaneh lo pida — es una tarea de mantenimiento continuo, igual que `HANDOFF.md`.

---

## 1. Identificación

- **Nombre de la obra**: HUB de COSMART (también referido como "Marketing Hub").
- **Tipo de obra**: software de gestión — plataforma web multi-tenant de administración para agencias de marketing.
- **Titular**: Vanesa Anahí Fernández. "COSMART" es una marca registrada de la titular, no una persona jurídica.
- **Autora y desarrollo**: Vanesa Anahí Fernández, con desarrollo asistido por IA (Claude, de Anthropic) bajo su dirección y especificación en todas las decisiones de producto.
- **Estado**: en producción, en uso activo por COSMART y sus clientes/colaboradores desde agosto de 2026. Desde el 29/08/2026 es multi-tenant: otras agencias pueden darse de alta y usarlo con sus propios clientes.
- **Última actualización de este documento**: 22/10/2026.

## 2. Descripción general (memoria descriptiva)

El HUB de COSMART es un sistema de gestión integral para agencias de marketing digital. Centraliza, para cada agencia y cada uno de sus clientes, la planificación y seguimiento de: tareas internas y de proyecto, calendario y banco de contenidos para redes sociales, campañas de pauta paga (Meta Ads, Google Ads, TikTok Ads, LinkedIn Ads), un CRM de leads potenciales, facturación e informes mensuales, y comunicación entre agencia, colaboradores y clientes (comentarios, menciones, archivos).

Tiene tres tipos de usuario, cada uno con su propio panel:

1. **Administrador de agencia** (ej. Vaneh en COSMART): acceso total a todos los clientes, colaboradores, configuración de la agencia y — solo para el super-admin de COSMART — al listado de todas las agencias registradas en el sistema.
2. **Colaborador**: acceso a los clientes que el administrador le asignó, con los mismos módulos de trabajo (tareas, contenidos, pauta) pero sin las secciones de administración de agencia.
3. **Cliente**: panel propio, de solo lectura/colaboración sobre lo que le corresponde — ve sus tareas, su calendario de contenidos, sus campañas de pauta, sus informes, y puede comentar y subir archivos.

El sistema nació como herramienta interna de COSMART para reemplazar el uso disperso de planillas, WhatsApp y carpetas de Drive entre la agencia y cada cliente, y se convirtió en un producto que otras agencias pueden contratar por suscripción mensual/anual (Mercado Pago o PayPal), operando cada una de forma completamente aislada de las demás.

## 3. Funcionalidades principales

### Gestión de tareas
- Tareas internas de la agencia ("Gestión interna"), tareas personales del equipo ("Mis Tareas") y tareas por cliente, cada una con estado, prioridad, vencimiento, asignado, subtareas (con su propio asignado y estado), archivos adjuntos, comentarios con menciones (`@nombre`) que notifican por email, y visibilidad configurable hacia el cliente.
- Vistas Kanban (arrastrar y soltar), lista y calendario, con filtros por cliente, prioridad, colaborador y vertical de negocio.
- Tareas recurrentes (se reactivan solas según su ciclo: diario/semanal/mensual).
- Proyectos: tareas marcadas como proyecto, con checklist de colaboradores, visibles en una sección agregada.
- **Asignación a "Claude IA"**: una tarea puede asignarse a un pseudo-usuario que la ejecuta automáticamente (usando la clave de IA propia de cada agencia) en el día/horario indicado, dejando el resultado como comentario y marcando la tarea como lista.

### Contenidos para redes sociales
- Banco de contenidos con calendario editorial, filtrable por plataforma, estado del contenido, cuenta y por Orgánico/Pauta/Ambas.
- Vistas especializadas: Feed de Instagram (grilla), Muro de Facebook, Stories, Kanban por estado, banco de ideas.
- Importación masiva desde una plantilla Excel: detecta contenidos ya cargados (por título) para no duplicarlos, muestra qué campos cambiaron y deja elegir reemplazar u omitir fila por fila; permite deshacer una importación completa con un botón; permite además asignar cada contenido a una persona del equipo o del cliente directamente desde el Excel, y una herramienta separada para actualizar en lote solo el estado, las notas o un comentario de varios contenidos ya cargados sin abrir uno por uno.
- Archivos adjuntos por contenido (imágenes, videos, documentos), con vista previa ampliable y almacenamiento en un servicio de archivos en la nube.
- Sección "Links y Archivos" para la agencia y para cada cliente, con límite de almacenamiento gratuito y espacio adicional contratable (suscripción mensual por Mercado Pago o PayPal). Si un cliente excede su espacio sin regularizar el pago, su acceso pasa a solo lectura y, transcurridos dos meses, se bloquea el acceso a sus archivos y links.
- **Guion y modo Teleprompter**: cada pieza de contenido puede tener su guion completo cargado (a mano o por la misma importación masiva de Excel), y abrirse en una vista de pantalla completa pensada para grabar — fondo negro, texto blanco, desplazamiento automático a velocidad ajustable, tamaño de letra configurable y modo espejado.
- **Repositorio de Guiones**: sección propia (separada del calendario de contenidos) para acumular guiones sueltos, vinculados o no a una pieza de contenido — pensada para cargar de una varios guiones (por ejemplo, para grabar muchos videos en una sola sesión) sin necesidad de crear cada contenido primero. Permite vincular un guion existente a un contenido, traer al repositorio el guion que ya esté escrito en un contenido existente, y vincula automáticamente un guion suelto con un contenido nuevo cuando comparten el mismo título. Los guiones se pueden archivar y se listan agrupados por mes y día.
- Dashboard editorial por cliente: mapa de calor de frecuencia de publicación, gráfico de distribución por tipo de contenido, resumen de trabajo realizado en el mes (tareas, subtareas, contenidos publicados y campañas activas).
- Banco de contenidos filtrable también por plataforma y por rango de fechas, combinable con el filtro de Orgánico/Pauta.
- **Contenidos y pauta propios de la agencia**: la agencia (COSMART o cualquier otra que use el sistema) puede usar el mismo módulo de Contenidos, Guiones/Teleprompter y Pauta digital para su propio uso interno, aislado de los datos de sus clientes.

### Pauta digital (campañas pagas)
- Registro de campañas por cliente y plataforma, con presupuesto, gasto, alcance, impresiones, clics, CPM/CPC/CTR, conversiones, ingresos y ROAS (calculado automáticamente), comparado contra un ROAS de equilibrio definido por la agencia.
- Importación masiva de campañas desde Excel.
- Estado "Borrador" para campañas recién cargadas cuyos datos todavía no están confirmados — no cuentan como trabajo terminado hasta que se confirman.
- Asociación de cuentas publicitarias propias de la agencia y de cada cliente (Meta, Google, TikTok, LinkedIn), de carga manual por ahora.

### CRM de leads potenciales
- Tablero Kanban (Potencial → Email Marketing/WhatsApp → Nuevo Cliente → Seguimiento), con alta manual y alimentación automática desde eventos reales del negocio (carritos abandonados, formularios de contacto, imanes de leads, pagos fallidos/exitosos) en las distintas verticales de COSMART.
- Filtro por vertical de negocio y buscador.

### Mapas de calor y analítica de páginas
Sección del panel de administración que muestra, para todas las páginas públicas de la marca, cómo las usa la gente: en qué lugar de la pantalla toca (mapa de clics), hasta dónde baja (mapa de scroll), cuánto tiempo permanece, cuántas veces vuelve, de qué fuente de tráfico llega (redes, buscadores, correo, acceso directo), en qué días y horarios entra y a qué otra página pasa después y qué hace allí. Permite filtrar por vertical de negocio, por página, por dispositivo, por botón, por día y hora, y por fuente. La medición es propia, no utiliza cookies de terceros ni almacena datos personales (solo un identificador anónimo y datos de uso agregados), y respeta la preferencia de "no rastrear" del navegador.

### Facturación e informes
- Recordatorio automático a la agencia para emitir la factura mensual de cada cliente, y recordatorio automático al cliente si no se registra el pago pasado el vencimiento.
- Generación de informes mensuales por cliente (aprobación manual antes de enviarse) y resumen cualitativo periódico para el equipo.
- **Reportes**: sección para subir, mes a mes, un reporte de resultados ya armado (HTML exportado con gráficos) por cliente, navegable desde el panel del cliente para ver los meses anteriores sin depender del envío por mail.

### Guía del panel de administración
- Sección de instrucciones dentro del propio panel de administración, redactada de forma genérica para cualquier agencia o empresa que use el sistema (no específica de COSMART), que explica cada módulo del panel: clientes, gestión interna, mis tareas, colaboradores, proyectos, procesos, ideas, CRM, actividad/informes, asistente de IA y configuración.

### CRM y comunicación
- Comentarios con menciones (`@nombre`) en tareas y contenidos, con notificación automática por email a la persona mencionada.
- Emails transaccionales (bienvenida, asignación de tarea, mención, aprobación de contenido, informe listo, recordatorios de facturación, tareas del día/vencidas del equipo) enviados vía un proveedor externo de email transaccional.
- Webhook saliente configurable por agencia hacia su propio CRM externo, disparado en eventos clave (cliente creado, campaña creada, contenido publicado, tarea completada).
- Widget de asistente con IA embebido en el panel de administración.

### Multi-tenancy y suscripción
- Cualquier agencia externa puede darse de alta con su propia cuenta y operar con sus propios clientes, totalmente aislada de COSMART y de cualquier otra agencia (aislamiento de datos garantizado a nivel de backend, nunca confiando en datos provistos por el cliente HTTP).
- Alta con suscripción mensual o anual, cobro automático vía Mercado Pago o PayPal; una agencia con la suscripción vencida queda bloqueada automáticamente hasta regularizar el pago.
- Recorrido guiado (onboarding) interactivo en el primer ingreso, tanto para el panel de administración como para el panel de cliente, con un cliente de demostración pre-cargado para las agencias nuevas.

## 4. Arquitectura técnica

- **Frontend**: aplicación web (HTML/CSS/JavaScript, sin framework) servida como sitio estático, con tres puntos de entrada según el rol (administrador, colaborador vía el mismo panel de administración, cliente). Responsive, con prioridad explícita en la experiencia mobile.
- **Backend**: API REST corriendo sobre infraestructura serverless de borde (Cloudflare Workers), con autenticación por sesión (token) y control de acceso por rol y por agencia en cada endpoint.
- **Persistencia**: almacenamiento clave-valor distribuido (Cloudflare KV) para usuarios, sesiones, y los datos operativos de cada agencia (clientes, tareas, contenidos, campañas, leads, configuración), con las claves de cada agencia aisladas entre sí.
- **Automatizaciones programadas**: tareas recurrentes del sistema (recordatorios de facturación, resumen diario de tareas del equipo, tareas que vencen, ejecución de tareas asignadas a la IA) corren mediante procesos programados del lado del backend, sin intervención manual.
- **Integraciones externas**: proveedor de email transaccional para todos los envíos automáticos; Mercado Pago y PayPal para el cobro de suscripciones de agencia; un proveedor de modelos de lenguaje (IA) para el asistente embebido y la ejecución automática de tareas asignadas a "Claude IA", con clave propia por agencia.
- **Despliegue**: integración continua — el frontend se publica automáticamente al actualizarse el código; el backend se despliega de forma controlada mediante un flujo de integración continua con verificación previa.

## 5. Historial de cambios relevantes (para actualizar)
- **25/10/2026**: instalación como aplicación en computadoras, celulares y tablets (guía pública por dispositivo) y **modo sin conexión**: el sistema abre y permite seguir trabajando sin internet; los cambios se guardan en el dispositivo y se sincronizan automáticamente al recuperar la conexión, preservando el trabajo de los demás usuarios y registrando quién y cuándo editó cada elemento; cuando dos personas modificaron el mismo elemento, el sistema conserva ambas versiones y la administración elige cuál queda (criterio similar al de los documentos compartidos).
- **18/10/2026**: rediseño responsive del panel (menús inferiores, tarjetas, filtros y acciones compactas en celular); Contenidos reorganizado en cuatro bloques (Banco, Calendario, Ideas, Métricas) con selector Orgánico/Pauta; chat del equipo y asistente con modo oscuro; sección interna de mapa de productos con acceso por login; íconos de instalación como aplicación (PWA).

- **21/09/2026**: nuevo campo de guion por contenido con modo teleprompter a pantalla completa para grabar (fondo negro, texto blanco, desplazamiento automático); repositorio de Guiones como sección propia, para cargar guiones sueltos vinculados o no a un contenido, con vínculo automático por título y traspaso en ambas direcciones con Contenidos; Contenidos, Guiones y Pauta digital disponibles también para el uso interno de la agencia misma (no solo para sus clientes); asignación de contenidos a una persona del equipo o del cliente desde la importación masiva de Excel; filtro del banco de contenidos por plataforma y por rango de fechas; corrección en los archivos adjuntos de tareas y contenidos (subida real a almacenamiento en la nube en vez de embeberse en el registro, evitando que el guardado fallara silenciosamente) con vista previa ampliable; corrección del link de los emails de notificación por mención para que lleven directo al comentario puntual (tarea o contenido) en vez de a la pantalla principal del cliente.
- **19-20/09/2026**: herramienta de actualización rápida en lote (estado, notas, comentario) para varios contenidos ya cargados, sin necesidad de reemplazar el calendario completo.
- **12/09/2026**: tareas recurrentes ahora se clonan en vez de mutarse — la instancia cumplida queda como registro histórico permanente ("Lista", con su propia fecha) en vez de desaparecer al generarse el siguiente ciclo; sección de Reportes mensuales (subida y navegación mes a mes) en el panel de cada cliente; sección de Instrucciones agregada al panel de administración; ideas transformadas en proyecto quedan marcadas como tales en vez de borrarse, evitando duplicar el proyecto; roles del equipo de un cliente ampliados (SMM, Paid Media, Trafficker, Asistente, Líder, PM, y rol libre a texto).
- **07/09/2026**: corrección de detección de duplicados en la importación de contenidos (ahora matchea por título, con la cuenta solo como desempate); botón para deshacer una importación; columna visible de Orgánico/Pauta en el banco de contenidos; estado "Borrador" para campañas de pauta recién cargadas; endpoint de equipo accesible para colaboradores (antes solo veían al admin en listas de asignación si eran admin ellos mismos); mail de tareas del equipo ahora incluye vencidas, no solo las del día.
- **02/10/2026**: se agregó una interfaz de consulta de **solo lectura** para conectar asistentes externos de inteligencia artificial (ChatGPT) a los datos de la propia agencia. La administración genera una credencial propia y revocable, distinta del acceso normal de las personas, que permite únicamente consultar (nunca modificar) información de clientes y de la operación interna, mediante una lista cerrada de campos y con aislamiento estricto entre agencias.
- **03/09/2026 y anteriores**: ver `HANDOFF.md` de este repo y de `cosmart-workers` para el detalle completo, tanda por tanda, de todo lo construido desde el inicio del proyecto (multi-tenancy, CRM de leads, tareas asignadas a IA, sistema de comentarios y menciones, importación de Excel, dashboard editorial, etc.).


## Estadísticas de Instagram y conexión de cuentas por cliente (29/11/2026)
Nueva sección «Estadísticas» del sistema: muestra al administrador de la agencia, y a cada cliente en su propio panel, las estadísticas orgánicas de Instagram (visualizaciones, espectadores, interacciones, seguidores y su evolución a 7, 14, 30, 60 y 90 días, rendimiento por tipo de contenido, público y detalle de cada publicación, con el porcentaje de omisiones de los reels) y las métricas de la publicidad paga. Cada cliente autoriza con su propio usuario de Instagram un acceso de solo lectura que puede retirar cuando quiera; la agencia ve únicamente a sus clientes y cada cliente solo lo suyo. El sistema no publica ni responde nada con esa autorización. Desde el 11/12/2026 la agencia puede además asignar a cada cliente su cuenta de Google Ads, y el cliente ve en su propio panel las métricas de esas campañas (inversión, clics, conversiones, costo por conversión, evolución diaria y detalle por campaña), solo de las cuentas que la agencia le asignó.

---

*Documento de uso interno para trámites de registro de propiedad intelectual. No contiene código fuente ni información sensible de clientes.*

## Conector de inteligencia artificial (Claude) por usuario (29/10/2026)
El sistema permite que cada persona usuaria (la dueña, colaboradores y clientes), si la dueña se lo habilita, conecte su propia cuenta de Claude al Marketing Hub iniciando sesión con su usuario. El asistente opera en el Hub únicamente con los permisos de esa persona, usa la cuota de su propia cuenta de Claude y puede ser desconectado en cualquier momento por la persona o por la dueña. No se comparten credenciales ni se entregan claves fijas.

## Seguidores de Instagram (CRM privado)
Funcionalidad del panel de administración que permite a la agencia armar un inventario privado de los seguidores de su cuenta de Instagram a partir de los archivos oficiales de exportación que entrega Meta. Permite importar varias veces sin duplicar, comparar fotos fechadas de la lista, marcar quién dejó de figurar sin borrar el historial, registrar datos de cada cuenta con su fuente y fecha, y ver un panel de cobertura y de evolución del nicho por cohortes. No se conecta a Instagram ni envía mensajes. Los datos quedan aislados por agencia y solo los ve el administrador.
