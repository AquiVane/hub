# Diseño: Personal → Empleo (seguimiento laboral privado de Vaneh) — 29/12/2026

**Estado:** solo diseño. No hay código ni datos migrados. Está separado del CRM comercial (`_leads`, Prospección, Pymes): no comparte registros, filtros, tablero ni embudo con las ventas.

## Qué existe hoy (revisado)
- **No hay un módulo propio de postulaciones laborales de Vaneh.** Lo único con ese nombre es `js/postulaciones.js` (+ `getPostulacionesCliente` en `data.js`): es el módulo por categoría **para clientes artistas** (castings y búsquedas a las que se postula un cliente, datos en `/data/<clientId>/postulaciones`). No sirve para su búsqueda laboral y no se toca.
- Lo privado de Vaneh vive en el clientId `_personal` (Mis tareas personales). Sirve de base: mismas reglas de acceso, no lo ve ninguna agencia ni colaborador.
- Si ya hay un tracker fuera del Hub (planilla, Drive, etc.) **no lo busqué ni lo leí**: no hay acceso a datos privados de empleo. Hay que decir dónde está para conectar un reporte (solo lectura) en vez de duplicarlo.

## Propuesta
Sección **Personal → Empleo** en el admin, visible solo para el usuario dueño (rol admin de la agencia COSMART, email de Vaneh), guardada en `/data/_personal/empleo` (tipo nuevo, lista de postulaciones). Sin sincronización con CRM, Gestión COSMART, notificaciones al equipo ni mails a terceros.

### Ficha de postulación (campos)
`empresa`, `vacante`, `fuente` (LinkedIn, sitio de la empresa, recomendación…), `enlaceAviso` (https), `cvEnviado` (enlace o nombre + versión), `modalidad` (remoto / híbrido / presencial), `requisitos` (texto), `estado`, `aplicadaEn` (**fecha REAL**), `confirmacion` (`{ recibida: true|false|null, medio, evidencia, en }`), `ultimoContacto`, `proximaAccion` + `fechaLimite`, `cuestionario` (`{ estado: pendiente|respondido, vence, enlace }`), `notas`, `historial` (eventos con fecha).

### Estados
`preparada` → `enviada` → `cv_visto` → `respondio` → `cuestionario_pendiente` / `cuestionario_respondido` → `entrevista` → `descartada` / `cerrada`.
- «Enviada» solo se puede marcar con `aplicadaEn` real. «CV visto» y «respondió» solo con evidencia anotada (captura, mail, notificación): si no hay evidencia, el dato queda en «desconocido».
- `preparada` no cuenta como aplicación: no suma a ningún indicador.

### Alertas (solo para ella, dentro de la sección)
1. **Cuestionario sin responder** (pendiente, y rojo si falta menos de 48 h o ya venció).
2. **Seguimiento vencido** (`proximaAccion` con fecha pasada, postulación abierta).
3. **Sin confirmación**: enviada hace más de 3 días sin confirmación de recepción registrada.
4. Cola «A quién le escribo hoy» de empleo, propia, con la misma lógica de vencidos / hoy / próximos / sin fecha (mismo componente visual, otros datos).

### Reglas
- **Bases de talento no son candidaturas.** Registrar el CV en una base (portales, «dejá tu CV») va en una lista aparte `basesTalento` y **nunca** suma a postulaciones ni a los indicadores de vacantes activas.
- Duplicados: misma empresa + misma vacante (o mismo `enlaceAviso`) = misma ficha.
- Privacidad: nada de esto se envía ni se expone por el conector de Claude ni por integraciones sin autorización nueva de Vaneh; el catálogo de rutas no lo lista.
- Retrocompatible: no toca `postulaciones` de clientes ni ningún dato existente.

### Pendiente para construirlo
Confirmar con Vaneh: (1) si hay un tracker existente y dónde; (2) qué campos de arriba sobran o faltan; (3) si quiere que las alertas lleguen también por mail propio. Después: ruta `/data/_personal/empleo` (ya existe el mecanismo genérico), módulo `js/empleo.js`, tests de fechas y alertas.
