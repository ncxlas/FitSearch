# FitSearch

Plataforma web responsiva que conecta a personas que buscan mejorar su salud, condición física o alimentación con profesionales y establecimientos de salud, deporte y bienestar, mediante búsqueda geolocalizada, un asistente de inteligencia artificial y un gestor de alimentación por lenguaje natural.

Proyecto Capstone (PTY4614) — Duoc UC, Escuela de Informática y Telecomunicaciones, sección 003D, sede Melipilla.

> **Estado (27-11-2026):** Fase 2. El Sprint 5 (02 al 22-11-2026) terminó su período; su cierre formal sigue sujeto a las condiciones de `Sprint 5/Cierre_Tecnico_Sprint5_2026-11-16.md` (aceptaciones del PO, horas y acuerdos de retrospectiva). Después se integraron en main el menú lateral contraído (SC-40, PR #81), los ajustes de navegación y perfil (PR #82), la navegación, el tema oscuro y la portada (PR #84) y las mejoras aprobadas por el PO el 24-11-2026 (PR #85 a #91): límite de intentos e integración continua (SC-41), descargar mis datos y eliminar la cuenta (SC-42), historial de peso (SC-43), plan de comidas y «Plan de macronutrientes» (SC-44), compartir el progreso con un profesional (SC-45) y planes enviados por el chat (SC-46). El 26-11-2026 se sumó la mejora del asistente de IA (SC-47): recomienda profesionales reales, «¿Cómo voy hoy?», valoración de respuestas, respuesta en vivo y uso del perfil solo con permiso. El 27-11-2026 se trabajaron, en la rama `feat/mejoras-feedback-usuario`, las doce mejoras del feedback de una usuaria (SC-49): buscador en toda la aplicación, accesos a las citas, confirmación de asistencia, comidas por unidad casera, varios lugares de atención, «Mis documentos», RUT único, cambio de cuenta y otras.

Verificación con la rama de la SC-49: 828 pruebas backend, 641 frontend y los 14 scripts contra MySQL real aprobados (`test:mysql:feedback` es nuevo). Planilla: 303 casos (CP-001 a CP-303), 302 aprobados y CP-025 pendiente de acceso real con Google. Registro de Defectos: 59, con 56 corregidos, 2 cerrados y 1 abierto (56). DAS 1.43, Plan de Pruebas 1.0.4 y Manual Técnico General 1.2. Pendiente: aceptación del PO de SC-40 a SC-47 y SC-49, revisión de otro integrante (DoD-04) y actualización manual del Drive.

## Equipo

| Integrante | Rol Scrum | Foco de desarrollo |
|---|---|---|
| Rodrigo Cárcamo Rojas | Product Owner | Backend, datos e IA |
| Luis Méndez | Scrum Master | Backend, base de datos y frontend |
| Nicolás Silva | Desarrollador | Frontend |

## Alcance del MVP

- Registro, inicio de sesión y perfiles de usuario y profesional (roles: usuario, profesional, administrador).
- Directorio de profesionales y establecimientos con búsqueda geolocalizada, vista de mapa y lista.
- Asistente de orientación en salud y bienestar (Groq, plan gratuito) que recomienda profesionales reales (los más cercanos, los mejor evaluados o los verificados), resume cómo va el día y, si la persona lo autoriza, personaliza sus respuestas con su perfil.
- Gestor de alimentación: registro de comidas en lenguaje natural y seguimiento de calorías y macronutrientes.
- Reserva básica de horas: el profesional publica su disponibilidad y el usuario reserva indicando brevemente lo que necesita.
- Despliegue con contenedores Docker.

Fuera de alcance este semestre: pagos, integración con calendarios externos, verificación avanzada de profesionales e integración con wearables. El asistente entrega orientación general y no reemplaza la atención de un profesional de salud.

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | React + Vite, JavaScript, CSS mobile-first |
| Backend | Node.js + Express (API REST) |
| Base de datos | MySQL 8 + Prisma (ORM y migraciones) |
| Autenticación | JWT + bcryptjs, control de acceso por roles |
| Mapas | MapLibre GL JS con teselas de OpenFreeMap (datos de OpenStreetMap), sin clave ni facturación |
| IA | Groq (plan gratuito, API compatible con OpenAI) con un cliente genérico configurable por `.env` |
| Contenedores | Docker + docker-compose (frontend con Nginx, backend, MySQL) |
| Pruebas | Backend: Jest + Supertest · Frontend: Vitest + Testing Library · Postman/Insomnia |

## Estructura del repositorio

El repositorio sigue la estructura exigida por la asignatura: el código de la aplicación está en `FASE 2/Evidencias Proyecto/Evidencias de sistema/` y todo el resto de la documentación del proyecto en `FASE 2/Evidencias Proyecto/Evidencias de documentación/`.

```
FitSearch/
├── FASE 1/                # Evidencias de la Fase 1 (individuales y grupales)
├── FASE 2/                # Evidencias de la Fase 2
│   ├── Evidencias Individuales/
│   ├── Evidencias Grupales/        # Guía 2.4, informe 2.6 y planilla de evaluación del avance
│   └── Evidencias Proyecto/
│       ├── Evidencias de documentación/   # DAS, DoD, diagramas, sprints (con sus capturas), plan de pruebas, control (matriz de cambios y EDT) y manuales técnico y de usuario
│       └── Evidencias de sistema/         # Código de la aplicación
│           ├── frontend/          # React + Vite
│           │   └── src/
│           │       ├── pages/         # Pantallas de la aplicación (y sus pruebas)
│           │       ├── components/    # Componentes de UI reutilizables (perfil/, diseno/ y profesionales/)
│           │       ├── context/       # Estado global de la sesión
│           │       ├── services/      # Cliente de la API REST y validaciones
│           │       ├── assets/        # Logos de FitSearch
│           │       └── tests/         # Configuración y utilidades de pruebas
│           ├── backend/           # Node.js + Express
│           │   ├── prisma/            # Esquema, migraciones, datos iniciales y script de creación de la BD
│           │   ├── src/
│           │   │   ├── routes/        # Definición de endpoints
│           │   │   ├── controllers/   # Orquestan las peticiones
│           │   │   ├── services/      # Lógica de negocio, correo e IA
│           │   │   ├── models/        # Acceso a datos (Prisma / MySQL)
│           │   │   ├── middlewares/   # Autenticación, validación y manejo de errores
│           │   │   ├── validators/    # Reglas de validación por endpoint
│           │   │   └── config/        # Variables de entorno
│           │   └── tests/             # Pruebas unitarias y de integración
│           ├── shared/            # Reglas y catálogos comunes a frontend y backend (reglas.json)
│           ├── .env.example       # Variables de docker-compose.yml (FS-HU-11)
│           └── docker-compose.yml # mysql + backend + frontend (backend/Dockerfile, frontend/Dockerfile)
├── FASE 3/                # Evidencias de la Fase 3: diarios 3.1 y presentación final (HTML y PDF)
└── README.md
```

En los pasos siguientes, las rutas `backend/` y `frontend/` son relativas a la carpeta del código. Para llegar a ella desde la raíz del repositorio:

```bash
cd "FASE 2/Evidencias Proyecto/Evidencias de sistema"
```

## Requisitos previos

El [Manual Técnico](FASE%202/Evidencias%20Proyecto/Evidencias%20de%20documentaci%C3%B3n/Manual%20T%C3%A9cnico/Manual_Tecnico_FitSearch.pdf) (Word y PDF, versión 1.0 del 24-11-2026) reúne requerimientos, herramientas, instalación con Docker y local, configuración, casos de uso, módulo de administración, modelo entidad-relación y diccionario de datos de las 32 tablas. El [Manual de Usuario](FASE%202/Evidencias%20Proyecto/Evidencias%20de%20documentaci%C3%B3n/Manual%20de%20Usuario/Manual_de_Usuario_FitSearch.pdf) explica, paso a paso y con capturas, cada función del usuario, del profesional y del administrador. El [Manual Técnico General](FASE%202/Evidencias%20Proyecto/Evidencias%20de%20documentaci%C3%B3n/Manual%20T%C3%A9cnico/Manual_Tecnico_General.md) se conserva como referencia rápida de la API y el diagnóstico, y el manual de Docker complementa el despliegue con contenedores.

- Node.js 20 LTS o superior y npm
- MySQL 8
- Docker y Docker Compose (para el despliegue en contenedores)
- Clave gratuita de Groq para el asistente IA (opcional: sin ella responde en modo de prueba). El mapa no requiere clave

## Instalación (ambiente local)

### 1. Clonar el repositorio

```bash
git clone https://github.com/rodriacr/FitSearch.git
cd FitSearch
```

### 2. Base de datos

1. Abrir `backend/prisma/crear_base_datos.sql` y reemplazar `CAMBIAR_CONTRASENA` (2 veces) por una contraseña propia. No guardar el archivo con la contraseña real.
2. Ejecutar el script con un usuario administrador de MySQL (por ejemplo, `root` en MySQL Workbench). Crea las bases `fitsearch` y `fitsearch_shadow` y el usuario `fitsearch`.

> Si `npm run db:migrate` muestra `Unknown authentication plugin 'sha256_password'`, el usuario quedó con un método de autenticación que Prisma no admite. Ejecutar en Workbench (con `root`): `ALTER USER 'fitsearch'@'localhost' IDENTIFIED WITH caching_sha2_password BY 'tu_contraseña';` y reintentar.

### 3. Variables de entorno del backend

```bash
cd backend
cp .env.example .env
```

Completar `backend/.env`:

| Variable | Descripción |
|---|---|
| `PORT` | Puerto de la API (por defecto 3000) |
| `TRUST_PROXY` | Vacío en desarrollo. `1` si un proxy (nginx) reenvía las peticiones a la API, para que el límite de intentos use la IP real del cliente (Docker ya lo trae así) |
| `DATABASE_URL` | Conexión a MySQL con el usuario y la contraseña del paso 2 |
| `SHADOW_DATABASE_URL` | Base auxiliar que Prisma usa para crear migraciones (solo desarrollo) |
| `JWT_SECRET` | Cadena larga y aleatoria para firmar los tokens |
| `JWT_EXPIRES_IN` | Duración de la sesión (por defecto `8h`) |
| `BCRYPT_COST` | Costo del hash de contraseñas (por defecto 10) |
| `JWT_REMEMBER_EXPIRES_IN` | Duración de la sesión cuando se marca "Recordarme" (por defecto `30d`) |
| `FRONTEND_URL` | Dirección del frontend usada en el enlace de recuperación (por defecto `http://localhost:5173`) |
| `RECOVERY_TOKEN_MINUTES` | Vigencia del enlace de recuperación de contraseña (por defecto 60) |
| `SMTP_HOST`, `SMTP_PORT` | Servidor de correo (por defecto Gmail: `smtp.gmail.com`, 465) |
| `SMTP_USUARIO`, `SMTP_CONTRASENA` | Cuenta que envía los correos (la del proyecto: `fitsearchoficial@gmail.com`) y su contraseña de aplicación de Google, con o sin los espacios con que Google la muestra |
| `SMTP_REMITENTE` | Remitente visible: `"FitSearch <fitsearchoficial@gmail.com>"` (si se deja vacío, se usa `FitSearch <SMTP_USUARIO>`) |
| `IA_API_KEY` | Clave del proveedor del asistente IA (Groq: crearla gratis en https://console.groq.com/keys) |
| `IA_URL_BASE`, `IA_MODELO` | Proveedor compatible con OpenAI (por defecto Groq: `https://api.groq.com/openai/v1` y `openai/gpt-oss-120b`) |
| `IA_MENSAJES_POR_DIA` | Mensajes que cada usuario puede enviar al asistente por día (por defecto 30) |

Mientras falte `SMTP_USUARIO` o `SMTP_CONTRASENA` esté vacía o diga `CAMBIAR`, ningún correo sale: el enlace de recuperación de contraseña y los avisos de la agenda se muestran en la consola del backend (útil en desarrollo), y al arrancar el backend avisa qué falta. Para enviarlos de verdad, la cuenta de Gmail del proyecto necesita la verificación en dos pasos y una contraseña de aplicación (16 letras) en `SMTP_CONTRASENA`; `cd backend && npm run smtp:comprobar` comprueba la conexión sin enviar nada. Todos los correos (recuperación de contraseña y avisos de la agenda) usan la misma plantilla, con el diseño definido por el PO el 11-11-2026: encabezado con el logo y el lema, ícono según el aviso, saludo, panel con el detalle de la cita (fecha, horario, modalidad, tipo de atención y estado), «¿Qué debes hacer?», botón, el enlace escrito por si el botón no se ve, nota, despedida y aviso de mensaje automático, más una versión de solo texto. Está hecha con tablas y estilos en línea para Gmail, Outlook y el celular, y sus imágenes (`backend/src/recursos/correo`) van adjuntas dentro del correo, porque la app no tiene todavía una dirección pública desde donde cargarlas; `npm run smtp:plantillas -- --guardar <carpeta>` los guarda como HTML para revisarlos y `npm run smtp:plantillas -- --destinatario <correo> --enviar` envía una muestra de cada uno (8 correos, con datos de ejemplo y «[Muestra]» en el asunto). Al publicar la app, `FRONTEND_URL` debe ser su dirección pública, porque con ella se arman los enlaces; Gmail permite unos 500 destinatarios por día. Al restablecer la contraseña se cierran todas las sesiones abiertas de la cuenta, y `npm run test:mysql:acceso` comprueba con MySQL real el registro, el inicio de sesión, la recuperación, las cuentas creadas con Google y el acceso con Google (33 comprobaciones, con el correo simulado). Mientras `IA_API_KEY` esté vacía, el asistente IA responde en modo de prueba, sin consultar al proveedor.

Opcional en `frontend/.env`: `VITE_GOOGLE_CLIENT_ID` con el ID de cliente OAuth de Google. Sin esta variable, el botón "Continuar con Google" aparece desactivado.

### 4. Backend

```bash
cd backend
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

`db:migrate` crea las tablas a partir de las migraciones versionadas y `db:seed` carga los roles (usuario, profesional, administrador). La API queda disponible en `http://localhost:3000/api` (verificación: `GET /api/salud`).

### 5. Frontend

En otra terminal:

```bash
cd frontend
npm install
npm run dev
```

La aplicación queda en `http://localhost:5173`. Vite reenvía las llamadas a `/api` hacia el backend.

> Si cambias `shared/reglas.json` con `npm run dev` en marcha, reinicia el frontend: Vite puede seguir usando la versión anterior del archivo.

## API disponible (Sprints 1 a 4)

### Navegación de la aplicación

Sin sesión, la raíz (`/`) muestra la portada pública. Después de registrarse (con correo o con Google), la cuenta elige una sola vez cómo usar FitSearch en `/elegir-perfil`: como usuario sigue al asistente de perfil de 4 pasos (`/perfil`) y como profesional entra a su propio espacio (`/profesional/inicio`). Cambiar el tipo de cuenta después lo hace un administrador.

En la portada pública, «Más herramientas para tu bienestar» es una cinta horizontal de movimiento continuo y vuelta sin corte: muestra una tarjeta en móvil, dos desde 40rem, tres desde 64rem y cuatro desde 90rem. Avanza a 45px/s en ventanas del carrusel menores de 900px y a 70px/s en las mayores. Se puede arrastrar o recorrer con las flechas y pausar/reanudar. Se detiene con el foco dentro de la cinta, fuera de pantalla y en pestañas ocultas; con movimiento reducido solo se recorre manualmente. Conserva las cinco herramientas y sus destinos. Las copias visuales completan el ciclo sin repetir opciones para lectores de pantalla ni para Tab, y sus enlaces activan la herramienta correspondiente.

Las animaciones de la portada continúan al pasar el cursor: se retiró la pausa por hover de la cinta decorativa, la vitrina de objetivos y el carrusel de herramientas. Se conservan la pausa manual, la pausa al enfocar controles o enlaces y la preferencia de movimiento reducido. Las opciones del header y el acceso Iniciar sesión muestran un contorno tenue al pasar el mouse, sin subrayado; el foco de teclado mantiene su contorno visible.

Después del hero, las secciones y el pie aprovechan el ancho de la ventana con márgenes laterales fluidos de 1rem a 4rem, sin el límite anterior de 1240px. En escritorio, los encabezados de especialidades y herramientas reparten título y descripción entre ambos lados; el asistente combina texto a la izquierda con una conversación más amplia a la derecha, y el bloque profesional sitúa el ejemplo a la izquierda y sus beneficios a la derecha. Desde 80rem, Cómo funciona distribuye su introducción y los tres pasos en dos columnas. En móvil se conserva la lectura vertical y el desplazamiento horizontal queda dentro de los carruseles.

- **Usuario:** el logo y la raíz llevan al Inicio (`/inicio`), que reúne accesos rápidos, objetivo, progreso, próximas citas y profesionales destacados (FS-HU-21). En celular, los accesos rápidos, las especialidades y los profesionales destacados son carruseles: se deslizan con el dedo y tienen flechas a los costados, que aparecen solo cuando hay más tarjetas hacia ese lado; desde 640 px vuelven a su grilla. Las pestañas de Comidas funcionan igual cuando no caben en la pantalla. Desde ahí accede a Profesionales, Centros de salud (`/centros-salud`) y Gimnasios (`/gimnasios`) con su lista, mapa y ficha (FS-HU-25), Favoritos, Mis citas (`/citas`), Asistente IA (`/asistente`, FS-HU-07), Comidas (`/comidas`, FS-HU-09 y FS-HU-10), Mensajes (`/mensajes`, FS-HU-31) y su perfil.
- **Profesional:** Inicio con clima, tareas y resumen semanal (`/profesional/inicio`), Mi agenda con el calendario de la semana (`/profesional/agenda`), Clientes (`/profesional/clientes`, FS-HU-27), Mensajes (`/profesional/mensajes`, FS-HU-31), Reportes (`/profesional/reportes`, FS-HU-28), Configuración (`/profesional/configuracion`, FS-HU-29), su perfil con la ficha pública (`/profesional/perfil`) y la vista previa de cómo lo ven los usuarios (`/profesional/perfil/publico`).
- **Administrador:** panel en `/admin` (Dashboard, Profesionales, Verificaciones, Usuarios y Reportes; FS-HU-12).

Las pantallas con sesión comparten una columna de navegación con la marca FitSearch, las secciones y «Más». En escritorio con mouse, la columna permanece contraída a los íconos y muestra solo el logo; al acercar el mouse o recorrerla con el teclado aparecen el nombre FitSearch y los nombres de las opciones sobre el contenido, sin desplazarlo. En pantallas táctiles grandes se mantiene completa. En móvil, el encabezado compacto muestra la marca centrada y el botón del menú; el panel lateral conserva el foco, se cierra con Escape y devuelve el foco al botón que lo abrió. La barra inferior mantiene los íconos con nombres accesibles. En el menú del usuario, el acceso al perfil queda debajo de Notificaciones; en el profesional queda debajo de Reportes. Usa la foto de la cuenta, o sus iniciales si no tiene foto o no carga; la selección se distingue con un anillo. La campana queda marcada mientras su panel compacto está abierto y lo despliega junto al botón pulsado, ajustándolo a los bordes de la pantalla y actualizándolo al desplegar el nav, desplazarlo o redimensionar la ventana. Los íconos laterales miden 26px; la barra móvil y el botón Más, 28px. La columna comparte el fondo del cuerpo, sin líneas de separación; sus opciones se centran verticalmente y Más permanece al pie. «Más» permite cambiar entre claro y oscuro y cerrar sesión; el tema se conserva en el navegador y se aplica también a los diálogos y avisos. La identidad del usuario y del profesional se presenta centrada. Se retiró el acceso duplicado «Pedir recomendación» del nav y el bloque de categorías del asistente, conservando sus tarjetas de acción, sugerencias y consejos. Si se abre una ruta protegida sin sesión, después de iniciar sesión se vuelve a ella con sus filtros.

### Directorio de profesionales — FS-HU-03, FS-HU-05 y FS-HU-22 a FS-HU-24

La ruta `/profesionales` busca por texto (nombre, especialidad o palabra clave) y filtra por especialidad, comuna, distancia máxima, calificación mínima y modalidad, con orden por nombre, cercanía, calificación o cantidad de reseñas. Los filtros quedan en la dirección de la página para compartir la búsqueda; la ubicación del navegador se redondea a unos 100 m, se usa solo en memoria y nunca va en la dirección. Cada profesional tiene su ficha (`/profesionales/:id`) con reseñas, y la página `/favoritos` lista los guardados.

Después de actualizar esta rama, ejecutar en backend `npm run db:generate` y `npm run db:migrate`. Para cargar **datos ficticios opcionales** (12 profesionales con comuna y modalidad, y reseñas de demostración), ejecutar primero `npm run db:seed` y luego `npm run db:seed:profesionales` (solo desarrollo; no crea credenciales de acceso).

Detalle de la entrega original del listado: [FS-HU-03 — Listado de profesionales](FASE%202/Evidencias%20Proyecto/Evidencias%20de%20documentaci%C3%B3n/Sprint%202/FS-HU-03_Listado_profesionales.md).

| Método | Ruta | Autenticación | Descripción |
|---|---|---|---|
| GET | `/api/salud` | No | Estado de la API |
| POST | `/api/auth/registro` | No | Crea la cuenta (siempre con el rol `usuario`) y devuelve el token; el tipo de cuenta se elige después en `/elegir-perfil` |
| POST | `/api/auth/login` | No | Inicia sesión y devuelve el token (`recordar: true` para una sesión de 30 días) |
| POST | `/api/auth/google` | No | Inicia sesión o crea la cuenta con el token de Google Identity Services (exige correo verificado; FS-HU-16) |
| POST | `/api/auth/recuperar` | No | Envía el enlace para restablecer la contraseña (responde lo mismo exista o no el correo) |
| POST | `/api/auth/restablecer` | No | Cambia la contraseña con el código del enlace (vence en 60 minutos y sirve una vez) |
| POST | `/api/auth/logout` | Bearer JWT | Cierra la sesión |
| GET | `/api/perfil` | Bearer JWT | Datos del usuario, perfil completo, pasos pendientes del asistente y requerimiento calórico estimado |
| PUT | `/api/perfil/tipo-cuenta` | Bearer JWT | Guarda el tipo de cuenta elegido en `/elegir-perfil` (`usuario` o `profesional`) y devuelve un token nuevo con el rol confirmado; responde 409 si ya se había elegido (FS-HU-02) |
| PUT | `/api/perfil` | Bearer JWT (rol usuario) | Guarda peso, altura, edad, sexo y actividad física |
| PUT | `/api/perfil/objetivos` | Bearer JWT (rol usuario) | Guarda objetivo principal, comidas al día y horas de sueño (FS-HU-18) |
| PUT | `/api/perfil/salud` | Bearer JWT (rol usuario) | Guarda condiciones médicas, medicamentos y alergias (FS-HU-19; solo valores de `shared/reglas.json`) |
| GET | `/api/profesionales/mi-ficha` | Bearer JWT (rol profesional) | Ficha propia del profesional (FS-HU-04) |
| PUT | `/api/profesionales/mi-ficha` | Bearer JWT (rol profesional) | Crea o actualiza la ficha propia: especialidad, modalidad y descripción. Presencial y ambas requieren comuna, dirección y coordenadas dentro de Chile (SC-28). Solo online guarda comuna, dirección, establecimiento y coordenadas en null, aunque el cuerpo incluya una ubicación anterior (FS-HU-04, SC-24) |
| GET | `/api/profesionales/mi-ficha/ubicacion` | Bearer JWT (rol profesional) | Coordenadas de la `comuna` y la `direccion` de atención, buscadas en Nominatim (OpenStreetMap) con una consulta por segundo y caché de 24 horas; responde `lat`, `lng`, la `precision` (`exacta`, `calle` o `comuna`) y lo que encontró; 404 si la comuna no existe en Chile y 503 si Nominatim no responde (FS-HU-04, SC-28) |
| GET | `/api/clima` | Bearer JWT (rol profesional) | Clima actual para el Inicio del profesional (Open-Meteo, caché de 30 minutos). Usa las coordenadas de la ficha presencial; sin ubicación o si atiende solo online, usa Santiago como referencia |
| GET | `/api/profesionales` | Bearer JWT (rol usuario) | Listado paginado (12 por página) con `q`, `especialidad`, `region` (una de las 16 regiones de `shared/regiones.json`), `comuna`, `modalidad`, `calificacionMin`, `verificado` (`true`: solo verificados, SC-47), `distanciaKm` (2, 5, 10 o 25, requiere `lat` y `lng`), `orden` (`nombre`, `cercania`, `calificacion`, `resenas`), `pagina` y `limite`; devuelve `profesionales`, `total`, `totalPaginas` y `hayMas` |
| GET | `/api/profesionales/filtros` | Bearer JWT (rol usuario) | Especialidades, regiones con sus comunas y comunas disponibles para los filtros (las comunas con su nombre oficial) |
| GET | `/api/profesionales/:id` | Bearer JWT | Ficha pública, resumen de calificaciones, reseña propia y si la persona puede calificar |
| PATCH | `/api/profesionales/:id/verificar` | Bearer JWT (rol administrador) | Compatibilidad FS-HU-12: requiere solicitud pendiente, cuenta activa, RUT e identidad/título actuales; responde `{ id, verificado: true }`, 409 sin requisitos o 404 si no existe |
| GET | `/api/profesionales/:id/resenas` | Bearer JWT | Reseñas paginadas (5 por página) con el autor abreviado |
| PUT | `/api/profesionales/:id/resenas` | Bearer JWT (rol usuario) | Crea o reemplaza la reseña propia: `puntaje` de 1 a 5 y `comentario` opcional de 10 a 500 caracteres (FS-HU-24) |
| DELETE | `/api/profesionales/:id/resenas` | Bearer JWT (rol usuario) | Elimina la reseña propia |
| GET | `/api/favoritos` | Bearer JWT (rol usuario) | Profesionales favoritos del usuario (FS-HU-23) |
| PUT | `/api/favoritos/:profesionalId` | Bearer JWT (rol usuario) | Guarda un favorito (idempotente) |
| DELETE | `/api/favoritos/:profesionalId` | Bearer JWT (rol usuario) | Quita un favorito (idempotente) |
| GET | `/api/establecimientos` | Bearer JWT (rol usuario) | Centros de salud o gimnasios activos (FS-HU-25): `categoria` obligatoria (`centro_salud` o `gimnasio`), `region`, `comuna`, `distanciaKm` (2, 5, 10 o 25, requiere `lat` y `lng`), `orden` (`nombre` o `cercania`), `pagina` y `limite`; cada uno trae su dirección, ubicación, `distanciaKm` y `totalProfesionales` |
| GET | `/api/establecimientos/filtros` | Bearer JWT (rol usuario) | Regiones con sus comunas y comunas con establecimientos activos de la `categoria` |
| GET | `/api/establecimientos/:id` | Bearer JWT (rol usuario) | Ficha de un establecimiento activo con sus profesionales asociados (nombre, especialidad, modalidad y si está verificado); 404 si no existe o se desactivó |

**Filtro por región (14-11-2026):** en Profesionales, Centros de salud y Gimnasios se elige primero la región y la lista de comunas muestra solo las de esa región; si la comuna elegida no es de la región nueva, se quita. Solo aparecen regiones y comunas con resultados. La lista oficial de las 16 regiones y 346 comunas (según el Código Único Territorial) está en `shared/regiones.json`; una comuna guardada sin tildes o en minúsculas (por ejemplo «san antonio») se reconoce y se muestra con su nombre oficial.

Las rutas de la agenda y las reservas (`/api/disponibilidades`, `/api/profesionales/:id/disponibilidades` y `/api/reservas`) se describen en su sección, más abajo. Las del panel del administrador están bajo `/api/administrador` y las solicitudes y documentos de verificación del profesional bajo `/api/verificaciones` (FS-HU-12).

Los errores se responden como `{ "error": "mensaje", "detalles": { "campo": "mensaje" } }`.

### Verificación básica de profesionales — FS-HU-12

Implementada en el Sprint 3 (PR #15, #19 y #20). Estaba prevista para el Sprint 5 «si hay capacidad»; el 12-10-2026 el Product Owner la reubicó en el Sprint 3 y la aceptó. El endpoint solo admite administradores con sesión; usuario y profesional reciben 403, sin sesión responde 401 y un id inválido devuelve 400. La ficha propia no permite modificar `verificado`. Las fichas aprobadas muestran el ícono de escudo y «Verificado» en el listado, el Inicio y el perfil profesional.

El panel autorizado incluye Dashboard, Profesionales, Verificaciones, Usuarios y Reportes; Configuración queda fuera y Contenido está planificado para el Sprint 5 (FS-HU-30). Las cuentas administrativas se preparan con `npm run admin:promover -- --correo correo-de-la-cuenta --confirmar`. Una ficha comienza en `sin_solicitud`; solo el envío explícito con documentos vigentes entra a Pendientes. Rechazo, revocación y cambio de especialidad exigen documentos y solicitud nuevos. Los PR #19 y #20 están fusionados. Se admiten diez cargas por tipo y trámite y la vigencia se determina por IDs. Detalle y evidencia: [FS-HU-12 — Verificación](FASE%202/Evidencias%20Proyecto/Evidencias%20de%20documentaci%C3%B3n/Plan%20de%20Pruebas/FS-HU-12_Verificacion.md).

### Panel del administrador (11-11-2026)

El administrador comparte el menú lateral, el encabezado móvil y la barra inferior con los otros espacios. La campana lateral avisa las verificaciones pendientes y «Más» conserva la salida de la cuenta. Cada pantalla tiene un propósito y no repite a otra:

- **Dashboard** (operativo): la cola de verificaciones por antigüedad (con días de espera y documentos), cuatro cifras de los últimos 7 días frente a los 7 anteriores (cuentas nuevas, reservas, reseñas y preguntas al asistente), la actividad diaria de 14 días, las últimas cuentas y el estado de la plataforma.
- **Reportes** (análisis de 30 días, 90 días o 12 meses frente al período anterior): crecimiento por tipo de cuenta, demanda (reservas por estado, cancelación, profesionales con reservas y especialidades más pedidas), oferta (estado de verificación, especialidades, comunas y días para verificar), calidad de las reseñas y uso de las funciones. Se descarga en CSV.
- **Verificaciones** es la cola de trabajo (de la solicitud más antigua a la más reciente) y **Profesionales** el directorio, con calificación y reservas.

Los gráficos (cifras con comparación, columnas apiladas y barras) están en `frontend/src/components/graficos`, con colores validados para daltonismo, detalle al pasar el mouse o enfocar y una tabla para lectores de pantalla. Los días se cortan en la hora de Chile.

| Método | Ruta | Autenticación | Descripción |
|---|---|---|---|
| GET | `/api/administrador/dashboard` | Bearer JWT (rol administrador) | Cola de verificación, cifras de 7 días, actividad de 14 días, últimas cuentas y estado de la plataforma |
| GET | `/api/administrador/reportes` | Bearer JWT (rol administrador) | Reportes de `dias` = 30, 90 o 365 (por semana o por mes) frente al período anterior |
| GET | `/api/administrador/alertas` | Bearer JWT (rol administrador) | Verificaciones pendientes, para la campana |
| GET | `/api/administrador/profesionales` | Bearer JWT (rol administrador) | Con `vista=cola` (por antigüedad, días de espera y documentos) o `vista=directorio` (por nombre, calificación y reservas) |

### Contenido del administrador — FS-HU-30

En `/admin/contenido` el administrador agrega, edita, desactiva y elimina las especialidades, los alimentos de Comidas y los establecimientos (centros de salud y gimnasios, con su comuna y su ubicación). Lo que está en uso no se elimina: la API responde 409 con el uso y la pantalla ofrece desactivarlo, para que no aparezca en elementos nuevos sin perder el historial. Las especialidades pasaron de `shared/reglas.json` a la tabla `especialidades`: las usan la ficha del profesional, el buscador de la portada y el asistente IA, siempre solo las activas, y renombrar una actualiza las fichas que la usan. Un alimento desactivado deja de aparecer al registrar comidas y en el asistente.

Los establecimientos tienen además su cuenta de Instagram (opcional): se puede escribir `@usuario`, `usuario` o pegar el enlace del perfil, y se guarda solo el usuario. Las tarjetas y la ficha de Gimnasios y Centros de salud la muestran con un enlace que se abre en otra pestaña. La migración `20261111130000_gimnasios_san_antonio` agrega la columna `instagram` y 11 gimnasios de la comuna de San Antonio (incluye Llolleo y Barrancas), con nombre y dirección del directorio público de gimnasios de San Antonio de AgendaPro (revisado el 11-11-2026), Instagram de sus perfiles públicos (4 de 11 lo tienen) y coordenadas de OpenStreetMap a nivel de calle. Es aditiva y no duplica si se vuelve a aplicar.

Antes de iniciar el backend, ejecutar `npm run db:generate` y `npm run db:migrate`: la migración `20261104120000_contenido_administrador` crea `especialidades` con las cinco del catálogo anterior y agrega `activo` a `alimentos` y a `establecimientos`, y `comuna` a `establecimientos`, sin borrar datos.

| Método | Ruta | Autenticación | Descripción |
|---|---|---|---|
| GET | `/api/especialidades` | Pública | Nombres de las especialidades activas, en orden alfabético |
| GET | `/api/administrador/contenido/:catalogo` | Bearer JWT (rol administrador) | `especialidades`, `alimentos` o `establecimientos`, con `q`, `estado` (`activos` o `inactivos`) y `pagina`; cada elemento trae `activo` y `enUso` |
| POST | `/api/administrador/contenido/:catalogo` | Bearer JWT (rol administrador) | Agrega un elemento (201); 409 si ya existe uno con ese nombre |
| PUT | `/api/administrador/contenido/:catalogo/:id` | Bearer JWT (rol administrador) | Edita un elemento; renombrar una especialidad actualiza las fichas que la usan |
| PATCH | `/api/administrador/contenido/:catalogo/:id/estado` | Bearer JWT (rol administrador) | Activa o desactiva el elemento con `activo` (`true` o `false`) |
| DELETE | `/api/administrador/contenido/:catalogo/:id` | Bearer JWT (rol administrador) | Elimina un elemento sin uso (204); 409 con `detalles.enUso` si está en uso |
| GET | `/api/administrador/contenido/establecimientos/ubicacion` | Bearer JWT (rol administrador) | Busca la ubicación de un establecimiento con `comuna` y `direccion` (Nominatim, igual que la ficha del profesional) |

### Disponibilidad, reservas y mapa — FS-HU-13, FS-HU-14 y FS-HU-06

El profesional publica bloques en Mi agenda; el usuario reserva desde la ficha con un mensaje de 10 a 500 caracteres. El profesional confirma y cualquiera de los participantes cancela. Se conserva el historial. La API protege la propiedad y una transacción impide dos reservas activas simultáneas para el mismo bloque. Además, cada usuario puede tener como máximo una reserva activa (pendiente o confirmada) de un horario futuro con cada profesional; si no, la API responde 409 con `detalles.motivo = limite_por_profesional` (decisión del PO del 12-10-2026). Las fechas y horas se interpretan en `America/Santiago`.

Antes de iniciar el backend, ejecutar `npm run db:generate` y `npm run db:migrate`. La nueva migración agrega `disponibilidades` y `reservas` sin borrar datos existentes. Las rutas principales son `/api/disponibilidades`, `/api/profesionales/:id/disponibilidades` y `/api/reservas`.

La lista y el mapa se ven juntos (SC-27): en escritorio la lista va a la izquierda y el mapa, fijo, a la derecha; en celular, el mapa va arriba de la lista. Elegir un marcador, o «Ver en el mapa» en una tarjeta, muestra el detalle del profesional bajo el mapa y marca su tarjeta. El mapa se puede ocultar (`?mapa=oculto`) sin perder filtros ni página. El mapa usa MapLibre GL JS y las teselas de OpenFreeMap, que no requieren clave; si no carga, continúa disponible el listado. Para SMTP, configurar las credenciales en `backend/.env` y ejecutar `npm run smtp:comprobar`. La dirección de un destinatario no sustituye las credenciales del remitente.

Los PR #21 y #22 están fusionados en `main` (12-10-2026); el PO aceptó FS-HU-13 y FS-HU-14 el 12-10-2026 y FS-HU-06 el 26-10-2026, después de aprobarse CP-078 con el mapa real. El 12-10-2026 se comprobaron el envío real de correos (SMTP) y Google Maps real con una Demo Key, sin facturación; desde el 15-10-2026 el mapa usa MapLibre GL JS con OpenFreeMap, sin clave (SC-18, PR #27). [Alcance, API, instalación y pruebas](FASE%202/Evidencias%20Proyecto/Evidencias%20de%20documentaci%C3%B3n/Sprint%203/Disponibilidad_Reservas_Mapa.md). El DAS (versión 1.30) y sus diagramas están en el Drive del equipo.

### Agenda semanal, reservas y espacio del profesional (FS-HU-27 a FS-HU-29 y FS-HU-31)

El 09-11-2026 el PO pidió mejorar la agenda, las reservas y el espacio del profesional y tomó FS-HU-27, FS-HU-28, FS-HU-29 y FS-HU-31. La migración `20261109120000_mejoras_agenda_y_profesional` solo agrega columnas opcionales o con valor por defecto y cuatro tablas (`bloqueos_agenda`, `lista_espera`, `chats` y `mensajes_chat`), y `20261110120000_reintento_de_avisos` agrega dos columnas opcionales para reintentar los avisos; ejecutar `npm run db:generate` y `npm run db:migrate` antes de iniciar el backend.

- **Mi agenda** (`/profesional/agenda`): calendario de la semana con una fila por hora y los horarios coloreados por estado (libre, por confirmar, confirmada y día bloqueado), la hora actual y, en pantallas angostas, un día a la vez. Al elegir un horario se ve su detalle (cliente, mensaje, modalidad y primera visita) para confirmar, cancelar o escribirle; un clic en un espacio libre propone publicar a esa hora. Permite publicar varios bloques de una vez (`POST /api/disponibilidades/serie`), bloquear fechas (`/api/agenda/bloqueos`; no se puede bloquear un día con reservas activas) y muestra las solicitudes por confirmar y cuántas personas esperan una hora (`GET /api/agenda/semana?desde=AAAA-MM-DD`). El formulario anterior con el calendario del mes sigue en la pestaña Horarios del perfil.
- **Reserva**: al reservar se pregunta si es la primera visita y, si el profesional atiende de ambas formas, si será presencial u online. El buscador muestra en cada tarjeta la próxima hora libre y hasta tres horas; cada una abre la ficha con esa hora elegida (`?hora=ID`). Hay un filtro «Con horas libres» (hoy, 3 o 7 días) y el orden «Disponibles antes». El buscador sugiere especialidades según el objetivo del perfil.
- **Lista de espera** (`/api/profesionales/:id/lista-espera`): si el profesional no tiene horas, el usuario puede pedir «Avísame si se libera una hora»; al publicarse un horario o cancelarse una reserva futura se le escribe una vez y sale de la lista. Si dos publicaciones coinciden, cada persona recibe un solo aviso; si el correo falla, sigue en la lista para el próximo.
- **Avisos por correo y recordatorios**: reserva nueva (al profesional), confirmación o cancelación (a la otra persona) y recordatorio 24 horas antes de la cita confirmada (el servidor revisa cada 10 minutos y envía uno por cita; si el correo falla, lo reintenta en la revisión siguiente, sin duplicarlo). Sin SMTP configurado se escriben en la consola del backend.
- **Reseñas verificadas**: una reseña nueva exige una cita confirmada con el profesional que ya ocurrió y queda marcada «Cita verificada»; las anteriores al 09-11-2026 se conservan sin el sello. La ficha filtra por positivas (4 y 5 estrellas) y negativas (1 y 2).
- **FS-HU-27 Clientes y FS-HU-28 Reportes** (PR #50, Nicolás Silva): Clientes (`/profesional/clientes` y el historial de cada persona en `/profesional/clientes/:id`; `GET /api/profesional/clientes` y `/:id`), con la cantidad de citas, las realizadas, la próxima y la última, sin correo ni información de salud; Reportes (`/profesional/reportes`, `GET /api/profesional/reportes?semanas=4..26`): reservas por semana de la cita y por estado (realizadas, confirmadas, pendientes, sin confirmar y canceladas), calificación promedio y el resumen de la semana en curso que muestra el Inicio del profesional. El 11-11-2026 el equipo eligió esta versión y retiró la que traía este PR, que duplicaba las mismas rutas.
- **FS-HU-29 Experiencia y configuración**: años de experiencia, formación, a quién atiende, número de registro en la Superintendencia de Salud (con enlace para comprobarlo) y precio referencial, que se muestran en la ficha pública (`/api/profesionales/mi-ficha/experiencia`); y la configuración (`/profesional/configuracion`, `/api/profesionales/mi-ficha/configuracion`): confirmar reservas automáticamente, avisos por correo y recordatorios a los clientes.
- **FS-HU-31 Mensajes** (`/mensajes` para el usuario y `/profesional/mensajes` para el profesional): un solo chat por usuario y profesional, con el historial de todas sus reservas (el aviso de cada reserva y su mensaje inicial aparecen dentro del chat). Solo lo ven sus dos participantes (para cualquier otra cuenta responde 404) y sigue abierto aunque una reserva se cancele. Tiene un buscador por palabras que no distingue mayúsculas ni tildes, lista los resultados y lleva al mensaje elegido. Cada uno puede eliminar el chat, con confirmación: se borra solo para quien lo elimina y, si vuelven a escribirse, reaparece solo con lo nuevo; cuando los dos lo eliminan, los mensajes que ninguno ve se borran de la base. En la lista de chats del usuario, cada profesional muestra su especialidad en una etiqueta junto al nombre (11-11-2026), que baja a la línea siguiente si el nombre es largo; en la del profesional no se repite «Cliente». La campana del menú lateral avisa los mensajes sin leer. Los enlaces desde una reserva abren el chat de esa pareja (`/mensajes?reserva=ID`). Rutas `GET|POST /api/chats`, `GET /api/chats/no-leidos`, `GET|DELETE /api/chats/:id` y `POST /api/chats/:id/mensajes`.

Con esto Clientes, Mensajes, Reportes y Configuración del profesional dejan de ser «Próximamente». Comprobación con MySQL real: `cd backend && npm run test:mysql:mejoras` (85 comprobaciones, con cuentas temporales que se borran al final y con el envío de correos simulado, incluidos sus fallos).

### Asistente IA — FS-HU-07 y FS-HU-08

La usuaria o el usuario conversa en `/asistente` con un asistente de orientación general en salud, alimentación y actividad física: historial de conversaciones (las fijadas primero), sugerencias, acciones rápidas y un aviso permanente de que no reemplaza a un profesional. Solo ante una situación crítica (por ejemplo, un hueso roto o dificultad para respirar) la respuesta indica llamar al SAMU (131), y ante señales de riesgo suicida, al *4141; la API lo agrega aunque el modelo no lo diga, y las molestias leves no llevan ese aviso (SC-26). Cada cuenta puede enviar 30 mensajes por día (hora de Chile); borrar una conversación no devuelve el cupo.

El proveedor es Groq, con plan gratuito y una API compatible con OpenAI (DAS 1.25, D33, SC-25). El backend usa un cliente genérico, así que otro proveedor compatible se configura solo con `IA_URL_BASE`, `IA_MODELO` e `IA_API_KEY`. Al proveedor solo viajan las instrucciones del asistente y los últimos 10 mensajes de la conversación; el perfil, y aparte la información de salud, solo si la persona lo autoriza (SC-47), y nunca el nombre, el correo ni el teléfono. Sin `IA_API_KEY` el asistente responde en modo de prueba.

Cuando corresponde, el asistente recomienda una de las especialidades activas del catálogo que administra el administrador (FS-HU-30): el modelo lo marca en una línea final, el backend lo valida, lo quita del texto y lo guarda en `mensajes.especialidad`, y bajo la respuesta la pantalla muestra profesionales reales de esa especialidad (FS-HU-08, DAS D34; desde la SC-47, ver más abajo). El banner «¿Necesitas una recomendación?» del menú abre un chat nuevo con la pregunta ya escrita (`/asistente/nuevo?inicio=profesional`).

Antes de iniciar el backend, ejecutar `npm run db:generate` y `npm run db:migrate`: la migración `20261021120000_asistente_ia` agrega `conversaciones`, `mensajes` y `uso_asistente` sin borrar datos existentes, y `20261022120000_recomendacion_profesional` agrega la columna `mensajes.especialidad`.

| Método | Ruta | Autenticación | Descripción |
|---|---|---|---|
| GET | `/api/asistente/estado` | Bearer JWT (rol usuario) | Modo (`ia` o `simulado`), límite diario y mensajes restantes hoy |
| GET | `/api/asistente/conversaciones` | Bearer JWT (rol usuario) | Conversaciones propias (las fijadas primero) con la vista previa del último mensaje |
| POST | `/api/asistente/conversaciones` | Bearer JWT (rol usuario) | Inicia una conversación con el primer `mensaje` (1 a 1000 caracteres) y devuelve la respuesta (201), con la `especialidad` recomendada o `null` y los alimentos agregados en `comidasAgregadas` |
| GET | `/api/asistente/conversaciones/:id` | Bearer JWT (rol usuario) | Conversación propia con sus mensajes (404 si no existe o es de otra cuenta) |
| POST | `/api/asistente/conversaciones/:id/mensajes` | Bearer JWT (rol usuario) | Envía un `mensaje` y devuelve la respuesta (201), con la `especialidad` recomendada o `null` y los alimentos agregados en `comidasAgregadas`; 429 al llegar al límite diario y 503 si el proveedor falla (el mensaje no se guarda) |
| PATCH | `/api/asistente/conversaciones/:id` | Bearer JWT (rol usuario) | Fija o desfija con `fijada` (máximo 5 fijadas; 409 al superar) |
| DELETE | `/api/asistente/conversaciones/:id` | Bearer JWT (rol usuario) | Elimina la conversación y sus mensajes (204) |
| PATCH | `/api/asistente/mensajes/:id` | Bearer JWT (rol usuario) | SC-47: guarda la `valoracion` de una respuesta (1, -1 o `null`) y la `modalidad` (`presencial` u `online`) y el `criterio` (`cercania`, `calificacion` o `verificados`) elegidos en la tarjeta; 404 si es ajena, 409 si la respuesta no recomienda profesionales y 400 si se pide online por cercanía |
| PUT | `/api/asistente/permiso-perfil` | Bearer JWT (rol usuario) | SC-47: guarda el `permiso` para usar el perfil (`no`, `perfil` o `perfil_salud`) |

### Mejora del asistente de IA (SC-47, 26-11-2026)

- **Profesionales reales, no un filtro.** Cuando la persona necesita un profesional, bajo la respuesta aparece una tarjeta con la especialidad recomendada:
  - Si no dijo cómo quiere atenderse, pregunta **«¿Cómo prefieres atenderte?»** (presencial u online). Si ya lo dijo («cerca de mi casa», «online», «con buenas reseñas», «verificado»), el backend lo detecta en sus mensajes y no pregunta.
  - **Presencial:** pide la ubicación del navegador (solo en memoria) y muestra los 3 más cercanos a menos de 25 km. Si no hay cercanos, o si niega la ubicación, lleva al buscador con la especialidad y la modalidad ya filtradas, como antes.
  - **Online:** muestra los 3 mejor evaluados.
  - Las pestañas permiten ver «Más cerca», «Mejor evaluados» o solo «Verificados», y «Con hora hoy», sin gastar mensajes. Lo elegido se recuerda al volver a la conversación.
  - **Reservar en el chat:** cada profesional tiene «Reservar» con sus próximas horas; el mensaje parte con lo que escribió la persona y la reserva queda hecha recién al confirmar, con las mismas reglas que en la ficha.
  - La IA solo elige la especialidad: los nombres, las estrellas, la verificación y las horas salen de la base de datos, así que nunca inventa profesionales.
- **«¿Cómo voy hoy?»:** el modelo llama a la función `resumen_del_dia` y el backend responde con las calorías, los macronutrientes y el agua de hoy frente al plan, más un consejo. Los datos del día no viajan a la IA.
- **«¿Te sirvió?»:** cada respuesta se valora con 👍 o 👎; el panel del administrador muestra el porcentaje de respuestas útiles de los últimos 7 días.
- **Sugerencias para seguir** bajo la última respuesta (por ejemplo, «¿Cómo voy hoy?»).
- **Respuesta en vivo:** el texto aparece mientras se escribe (Server-Sent Events con `Accept: text/event-stream` en los mismos POST; eventos `texto`, `fin` y `error`).
- **Perfil solo con permiso:** antes de empezar, el asistente pregunta si puede usar los datos del perfil (edad, sexo, peso, estatura, actividad física, objetivo, comidas al día, horas de sueño y plan del día) y, con una casilla aparte, la información de salud. Se cambia bajo el campo del mensaje, se incluye en «Mis datos» y se borra al eliminar la cuenta.
- Migraciones `20261126120000_mejora_asistente` (columnas `modalidad`, `criterio`, `resumen_dia` y `valoracion` en `mensajes`) y `20261126130000_permiso_perfil_asistente` (`permiso_perfil_ia` y `permiso_perfil_ia_fecha` en `usuarios`), con restricciones CHECK. DAS 1.42 (D48 a D50).
- Evidencia: [Mejora del asistente de IA](FASE%202/Evidencias%20Proyecto/Evidencias%20de%20documentaci%C3%B3n/Plan%20de%20Pruebas/Mejora_Asistente_IA_2026-11-26.md).

### Mejoras del feedback de una usuaria (SC-49, 27-11-2026)

Una usuaria probó FitSearch y pidió doce mejoras, aprobadas por el PO (DAS 1.43, D51 a D56):

- **Buscador en toda la aplicación.** «Buscar en FitSearch» (Inicio) responde con tus datos (próxima cita, cuánto peso has bajado, calorías y agua de hoy), acciones concretas (registrar una comida, meta de peso, confirmar o anular una hora, documentos, configuración, cambiar de cuenta), secciones y especialidades. Con el campo vacío ofrece ideas. «Preguntarle al asistente IA» queda al final, aparte, y abre el asistente con la pregunta escrita (`/asistente/nuevo?pregunta=`).
- **Accesos a las citas.** «Consultar hora», «Confirmar hora» y «Anular hora» en el Inicio y en la portada (sin sesión, piden iniciar sesión y vuelven a la opción).
- **Tarjetas de especialidad que se expanden.** Las cinco especialidades del catálogo explican qué hacen, cuándo conviene consultarlas y qué esperar.
- **Confirmación de asistencia.** El recordatorio de 24 h invita a confirmar; en Mis citas, el grupo «Confirmar asistencia». El profesional recibe un correo (si mantiene los avisos) y un mensaje automático en el chat, y su agenda muestra «Asistencia confirmada».
- **Comidas por unidad casera.** Plato, porción, taza, vaso, unidad, cucharada, cucharadita, mililitros o litros. Los gramos salen de tu medida propia, de la del alimento (94 equivalencias cargadas) o de la general; puedes ajustar «1 plato = 180 g» y recordarlo.
- **«Antes de elegir».** Se abre como ventana al entrar a Profesionales, con «Entendido» y «No volver a mostrar»; el recuadro sigue al final de la página.
- **Varios lugares de atención.** El profesional agrega otros lugares en su perfil (hasta 4) y elige el lugar al publicar horarios; nunca chocan entre lugares. El mapa dibuja un marcador por lugar, el detalle ofrece «Ver horas en …» y la reserva tiene una agenda por lugar. El buscador mide la distancia al lugar más cercano y filtra por la comuna de cualquiera.
- **«Mis documentos».** Recetas, licencias, exámenes y otros papeles (PDF, JPG o PNG de hasta 5 MB), agrupados por quién los entregó. Se suben o se guardan desde el chat («Guardar en mis documentos»); el profesional y la persona se envían documentos por el chat. El Inicio muestra los últimos tres bajo «Próximas citas». Los archivos van en `DOCUMENTS_STORAGE_DIR` (por defecto `backend/storage/documentos`, fuera de Git; `docker-compose.yml` agrega su volumen).
- **RUT único por tipo de cuenta.** Con dígito verificador, guardado sin puntos y con guion. La cuenta de usuario lo indica al reservar su primera hora (o en su información personal); la profesional, en su verificación. El profesional ve el RUT del paciente en su agenda.
- **«Otra» condición médica** con su descripción.
- **Cambiar de cuenta sin cerrar sesión** desde «Más › Cambiar de cuenta», en celular y escritorio: las cuentas quedan guardadas en el navegador (con «Recordarme» o solo hasta cerrarlo), se agregan iniciando sesión una vez y se pueden quitar del equipo. «Cerrar sesión» cierra solo la cuenta activa y pasa a la siguiente.
- Migraciones `20261127120000_condicion_otra_salud`, `20261127121000_asistencia_confirmada`, `20261127122000_unidades_comidas`, `20261127123000_rut_unico`, `20261127124000_documentos_usuario` y `20261127125000_lugares_profesional`.

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/api/auth/sesion` | Bearer JWT | Datos vigentes de la cuenta del token (para cambiar a una cuenta guardada) |
| POST | `/api/reservas/:id/asistencia` | Bearer JWT (rol usuario) | Confirma la asistencia a una cita confirmada y futura; 409 si está pendiente, cancelada o pasada |
| GET, POST | `/api/documentos` | Bearer JWT (usuario o profesional) | Lista los documentos propios (y los profesionales con chat) o sube uno: archivo binario con `tipo`, `titulo`, `emisor`, `profesionalId`, `fechaDocumento`, `nota` y `nombre` en la consulta |
| GET, DELETE | `/api/documentos/:id/archivo`, `/api/documentos/:id` | Bearer JWT (dueño) | Descarga o elimina un documento propio |
| POST | `/api/chats/:id/documentos` | Bearer JWT (participante) | Envía un documento por el chat |
| GET, POST | `/api/chats/:id/mensajes/:mensajeId/archivo`, `…/guardar-documento` | Bearer JWT (participante) | Abre el documento del mensaje o lo guarda en «Mis documentos» (quien lo recibe, una vez) |
| GET, POST, DELETE | `/api/profesionales/mi-ficha/lugares` | Bearer JWT (rol profesional) | Lista, agrega (con `nombre`, `comuna` y `direccion`) o quita otros lugares de atención |

- Evidencia: [Mejoras del feedback de una usuaria](FASE%202/Evidencias%20Proyecto/Evidencias%20de%20documentaci%C3%B3n/Plan%20de%20Pruebas/Feedback_Usuaria_2026-11-27.md).

### Comidas — FS-HU-09 y FS-HU-10

En `/comidas` la persona registra lo que come: busca un alimento del catálogo (58 alimentos con sus valores por 100 g, aproximados de USDA FoodData Central), indica los gramos y el momento del día (desayuno, media mañana, almuerzo, merienda o cena) y el sistema calcula sus calorías y macronutrientes antes de guardarlo. El resumen muestra las calorías de hoy frente al objetivo diario, el progreso de la semana, las comidas de hoy por momento, los macronutrientes y su objetivo. El objetivo sale del plan de alimentación que rige ese día (ver «Plan de alimentación», más abajo); hasta el 11-11-2026 era el requerimiento del perfil con un reparto fijo de 30/45/25. La pestaña Comidas permite cambiar los gramos o el momento y quitar alimentos, también de días anteriores. Se adelantó del Sprint 5 al Sprint 4 por decisión del PO del 26-10-2026 (SC-30) y el PO la aceptó el 02-11-2026.

La pestaña Estadísticas (FS-HU-26) muestra la semana o el mes: las calorías y los macronutrientes de cada día frente al objetivo diario, y el promedio de los días con registros. Un día sin registros no baja el promedio.

Paneles de Comidas (pedido del PO del 11-11-2026): cada panel explica en una línea qué muestra. En el Resumen, la tarjeta del día dice cuánto falta para la meta («Te faltan 550 kcal», «Llegaste a tu meta» o «Te pasaste por…») y cuántos gramos faltan de cada macronutriente, y compara el día con el promedio de los otros días de la semana; el progreso semanal muestra cada día frente a la meta, con el porcentaje alcanzado, la franja de ±10 % en que un día cuenta como «cerca de la meta» y cuántos días completos quedaron cerca. Las Estadísticas agregan las cifras del período (promedio, días cerca de la meta, diferencia con la meta y días con registro, comparados con la semana o el mes anterior), la comparación del promedio de calorías y macronutrientes con el período anterior, el reparto de calorías frente al del plan y el promedio de calorías de cada comida del día; al pasar el mouse sobre una barra se ve el detalle de ese día. Hoy aún no termina: aparece en los gráficos, pero no cuenta para el promedio ni para los días cerca de la meta. El margen está en `shared/reglas.json` (`comidas.estadisticas.margenMeta`) y `npm run test:mysql:plan` (75 comprobaciones) lo verifica con MySQL real.

También se puede pedir al asistente, por ejemplo «añade 100 g de pollo a mi almuerzo». El modelo llama a la función `agregar_alimentos` y el backend busca cada alimento en el catálogo, lo registra en las comidas de hoy y arma la respuesta, sin otra consulta al proveedor (DAS 1.29, D37). Los alimentos y los mensajes se guardan en una sola transacción: si algo falla no queda ninguna comida a medias y el reintento no la duplica (DAS 1.30). Lo que no está en el catálogo no se agrega y la respuesta lo dice. El chat muestra la tarjeta «Agregado a tus comidas de hoy» con el acceso a Comidas, y el pedido usa uno de los 30 mensajes del día.

Antes de iniciar el backend, ejecutar `npm run db:generate` y `npm run db:migrate`: la migración `20261026120000_comidas` crea `alimentos` (con el catálogo) y `registro_comida` y agrega la columna `mensajes.comidas_agregadas`, sin borrar datos existentes. Solo las cuentas de usuario usan estas rutas; el profesional recibe 403.

| Método | Ruta | Autenticación | Descripción |
|---|---|---|---|
| GET | `/api/comidas/alimentos` | Bearer JWT (rol usuario) | Busca en el catálogo por nombre o sinónimo con `q` (2 a 60 caracteres, sin importar tildes); hasta 12 alimentos con su aporte por 100 g |
| GET | `/api/comidas` | Bearer JWT (rol usuario) | Comidas del día (`fecha` AAAA-MM-DD, por defecto hoy en Chile) agrupadas por momento, con el consumo y el objetivo diario; 400 si la fecha aún no llega |
| GET | `/api/comidas/semana` | Bearer JWT (rol usuario) | Calorías de cada día, de lunes a domingo, de la semana de `fecha`, con el objetivo calórico |
| GET | `/api/comidas/estadisticas` | Bearer JWT (rol usuario) | Estadísticas de la semana (`periodo=semana`, por defecto) o del mes (`periodo=mes`) de `fecha`: calorías y macronutrientes de cada día, el objetivo diario (con el reparto del plan), el promedio de los días con registros, cuántos quedaron cerca de la meta, el período anterior para comparar y el promedio de calorías de cada comida del día |
| POST | `/api/comidas` | Bearer JWT (rol usuario) | Registra `alimentoId`, `gramos` (1 a 2000) y `momento`, y opcionalmente `fecha`; guarda las calorías y los macronutrientes calculados (201) |
| PATCH | `/api/comidas/:id` | Bearer JWT (rol usuario) | Cambia los `gramos` (recalcula el aporte) o el `momento` de un registro propio; 404 si no existe o es de otra cuenta |
| DELETE | `/api/comidas/:id` | Bearer JWT (rol usuario) | Quita un registro propio (204) |

### Plan de macronutrientes y meta de peso (11-11-2026; antes «Plan de alimentación»)

La pestaña «Plan de alimentación» de Comidas reemplaza el reparto fijo. Hay dos formas de plan:

- **Según tu meta** (por defecto): las calorías son el gasto estimado del perfil (Mifflin-St Jeor por la actividad física) ajustado por la meta: −15 % para bajar de peso, sin bajar de 1.200 kcal en mujeres ni de 1.500 en hombres (salvo que el gasto ya sea menor), y +10 % para ganar masa. La proteína va en gramos por kilo según la meta (bajar 1,8; mantener 1,4; ganar masa 2,0; rendimiento 1,6; hasta un 35 % de las calorías), las grasas entre 20 % y 35 % y los carbohidratos con el resto (en «Mejorar rendimiento», 5 g por kilo). Sin peso ni requerimiento se muestra el reparto de referencia (70 kg, 2.300 kcal) sin gramos.
- **Personalizados**: una lista de hasta 10 planes propios con nombre y tres porcentajes (de 5 % a 80 %, que suman 100). Se elige cuál usar; las calorías siguen la meta. El límite de 10 se revisa en la misma transacción que crea el plan, con la cuenta bloqueada: dos solicitudes simultáneas no lo pueden superar (revisión del PR #52). La pantalla avisa lo que sale de los rangos generales (proteínas 10–35 %, carbohidratos 45–65 %, grasas 20–35 %) y cuánta proteína por kilo significa.

El plan elegido rige desde ese día y guarda una copia de los porcentajes: los días anteriores conservan el suyo aunque el plan se edite o se borre. Al borrar el plan en uso vuelve el de la meta.

La **meta de peso** (solo para «Bajar de peso» o «Aumentar masa muscular») guarda el peso al que se quiere llegar y el ritmo semanal (0,25, 0,5 o 0,75 kg para bajar; 0,25 o 0,5 para ganar). El ajuste de calorías pasa a ser el del ritmo (cerca de 7.700 kcal por kilo repartidas en la semana) con el mismo piso de seguridad. Se muestra el avance con el peso del perfil, lo que falta y una fecha estimada. No se acepta un peso bajo un IMC de 18,5 al bajar ni sobre 30 al ganar. Si la meta del perfil cambia, la meta de peso queda guardada pero deja de aplicarse. Como el plan, la meta de peso rige desde el día en que se guarda: crearla, ajustarla o quitarla no cambia el objetivo de calorías de los días anteriores (revisión del PR #52).

Fuentes: Institute of Medicine (rangos AMDR), OMS (alimentación sana e IMC), ISSN 2017 (proteína y ejercicio), Morton y otros 2018, revisión 2015 sobre proteína en déficit calórico, Iraki y otros 2019, declaración conjunta 2016 sobre nutrición deportiva, guía AHA/ACC/TOS 2013 y Hall y otros 2011 (balance de energía). Los enlaces están en la misma pantalla («Cómo se calcula» → «Fuentes»). Es una orientación para adultos sanos; la pantalla lo dice y ofrece buscar nutricionistas.

La migración `20261111120000_plan_alimentacion` crea `planes_personalizados`, `planes_alimentacion` y `metas_peso` (con restricciones CHECK de porcentajes, tipos y dirección del peso), y `20261112120000_metas_peso_por_dia` agrega a `metas_peso` la fecha desde la que rige cada meta y si está activa (una fila por usuario y día). `npm run test:mysql:plan` lo comprueba contra MySQL real (75 comprobaciones, incluidas tres solicitudes simultáneas con 9 planes y la vigencia de la meta de peso por día) con una cuenta temporal que se borra al final.

| Método | Ruta | Autenticación | Descripción |
|---|---|---|---|
| GET | `/api/comidas/plan` | Bearer JWT (rol usuario) | Plan vigente, meta, recomendado, lista de personalizados, meta de peso y sus opciones |
| PUT | `/api/comidas/plan` | Bearer JWT (rol usuario) | Elige el plan desde hoy: `{ tipo: 'meta' }` o `{ tipo: 'personalizado', personalizadoId }` (404 si es ajeno) |
| POST | `/api/comidas/plan/personalizados` | Bearer JWT (rol usuario) | Crea un personalizado (`nombre`, `proteinas`, `carbohidratos`, `grasas`, `usar` opcional); 409 si el nombre se repite o ya hay 10 |
| PUT | `/api/comidas/plan/personalizados/:id` | Bearer JWT (rol usuario) | Edita uno propio; si está en uso, rige con los porcentajes nuevos desde hoy |
| DELETE | `/api/comidas/plan/personalizados/:id` | Bearer JWT (rol usuario) | Borra uno propio; si estaba en uso, desde hoy vuelve el plan de la meta |
| PUT | `/api/comidas/plan/meta-peso` | Bearer JWT (rol usuario) | Guarda `pesoObjetivoKg` y `ritmoSemanalKg`; 400 con el motivo si no corresponde a la meta o al peso actual |
| DELETE | `/api/comidas/plan/meta-peso` | Bearer JWT (rol usuario) | Quita la meta de peso |

### Plan de comidas (SC-44, 24-11-2026)

Comidas tiene ahora cinco pestañas: Resumen, Comidas, **Plan de comidas**, **Plan de macronutrientes** (la que antes se llamaba «Plan de alimentación») y Estadísticas.

- **Plan de comidas:** qué comer cada día y en cada momento (desayuno, media mañana, almuerzo, merienda y cena), con alimentos del catálogo y sus gramos, más notas libres. Un plan es para un día (se repite) o para una semana de lunes a domingo; el editor calcula calorías y macros y copia un día a toda la semana. Hasta 10 planes y uno en uso.
- **Hoy te toca…:** el Resumen muestra las comidas del plan en uso para el día; «Lo comí» abre un diálogo para desmarcar lo que no se comió y ajustar los gramos, y registra solo eso (origen «plan»).
- Rutas `/api/comidas/planes-comida` (`GET`, `POST`, `PUT /:id`, `DELETE /:id`, `PUT /:id/uso` y `POST /:id/registrar`). Tablas `planes_comida` y `plan_comida_items` (migraciones `20261124140000_planes_comida` y `20261124141000_restricciones_planes`). Los planes se incluyen al descargar los datos y se borran al eliminar la cuenta.
- `npm run test:mysql:planes-comida` lo comprueba con MySQL real (12 comprobaciones). Evidencia: [Plan de comidas](FASE%202/Evidencias%20Proyecto/Evidencias%20de%20documentaci%C3%B3n/Plan%20de%20Pruebas/Plan_de_Comidas_2026-11-24.md).

### Historial de peso (SC-43, 24-11-2026)

En **Comidas › Plan**, la tarjeta «Tu peso» anota el peso del día (o de un día del último año, uno por día) y muestra un gráfico del peso contra el ritmo de la meta de peso, el ritmo real de las últimas 8 semanas y la lista de pesajes, desde donde se pueden borrar. El último pesaje queda como peso del perfil, así que las calorías del plan y el avance de la meta se recalculan solos.

- `POST /api/comidas/plan/pesos` (`{ pesoKg, fecha? }`) y `DELETE /api/comidas/plan/pesos/:id` responden el plan completo; `GET /api/comidas/plan` trae `historialPeso` (180 días).
- Tabla `registros_peso` (migración `20261124130000_registro_peso`). Los pesajes se incluyen al descargar los datos y se borran al eliminar la cuenta.
- `npm run test:mysql:peso` lo comprueba con MySQL real (12 comprobaciones). Evidencia: [Historial de peso](FASE%202/Evidencias%20Proyecto/Evidencias%20de%20documentaci%C3%B3n/Plan%20de%20Pruebas/Historial_de_Peso_2026-11-24.md).

### Agua — FS-HU-33

En «Tu progreso» del Inicio, la persona suma el agua que toma en el día:
- «1 vaso» suma 250 ml.
- «Otra cantidad» acepta entre 50 y 2.000 ml por vez.
- «Deshacer» quita la última suma.

También se agrega desde Comidas, como si fuera un alimento. En «Registrar comida», al buscar «agua» aparece primero «Agua». Al elegirla se piden mililitros en vez de gramos y no se pide el momento del día. Se guarda en el agua del día que se está viendo, que es la misma que muestra «Agua hoy», y no suma calorías. El «Resumen nutricional» de Comidas muestra el agua del día con la misma barra que los macronutrientes.

El avance se muestra frente a una meta general de 2.000 ml (`shared/reglas.json`, sección `agua`), y el total de un día no puede pasar de 10.000 ml. El día se corta a medianoche de Chile. La migración aditiva `20261105120000_registro_agua` crea la tabla `registro_agua`, con una fila por suma. Solo las cuentas de usuario usan estas rutas. Dos sumas al mismo tiempo no pueden pasar el máximo del día: cada suma bloquea la cuenta mientras cuenta y guarda. `npm run test:mysql:agua` lo comprueba contra MySQL real, junto con el corte del día en Chile y quitar agua de un día anterior desde Comidas.

| Método | Ruta | Autenticación | Descripción |
|---|---|---|---|
| GET | `/api/agua` | Bearer JWT (rol usuario) | Agua de hoy en Chile, o de la `fecha` (AAAA-MM-DD) que pide Comidas: `totalMl`, `metaMl`, `vasoMl`, `hoy` y cada suma con su hora; 400 si el día aún no llega |
| POST | `/api/agua` | Bearer JWT (rol usuario) | Suma `ml` (entero de 50 a 2.000) al día de hoy, o a la `fecha` (AAAA-MM-DD) que envía Comidas, y responde el día actualizado con `hoy` (201); 400 con el rango permitido si la cantidad no es válida, si el día aún no llega o si el día pasaría de 10.000 ml |
| DELETE | `/api/agua/:id` | Bearer JWT (rol usuario) | Deshace una suma propia de hoy, o de la `fecha` (AAAA-MM-DD) que se ve en Comidas, y responde el día actualizado; 404 si es de otra cuenta o de otro día, y 400 si el día aún no llega |

## Ejecución con Docker

Levanta la aplicación completa en tres contenedores (FS-HU-11): **mysql** (MySQL 8.4), **backend** (API Node.js, sin privilegios) y **frontend** (build de Vite servido por Nginx sin privilegios, que reenvía `/api` al backend). Al arrancar, el backend aplica las migraciones pendientes de Prisma y carga los roles; no hace falta ejecutar `crear_base_datos.sql` ni `npm install`.

Requisitos: Docker Engine con Docker Compose v2. En Windows, Docker Desktop exige Windows 10 22H2 (19045) o Windows 11; en versiones anteriores (por ejemplo Windows 10 LTSC 21H2) se usa Docker Engine dentro de una distribución Ubuntu de WSL 2. Detalle en el Manual Técnico de despliegue.

```bash
cd "FASE 2/Evidencias Proyecto/Evidencias de sistema"
cp .env.example .env        # completar MYSQL_ROOT_PASSWORD, MYSQL_PASSWORD y JWT_SECRET
docker compose up --build
```

| Dirección | Qué es |
|---|---|
| http://localhost:8080 | Aplicación web |
| http://localhost:3000/api/salud | Estado de la API (`{"estado":"ok"}`) |

Las contraseñas de `.env` forman parte de la URL de conexión: usar solo letras y números (por ejemplo `openssl rand -hex 16`). MySQL guarda las contraseñas con que se creó su volumen: si después se cambia `MYSQL_PASSWORD`, el backend se detiene con `P1000` y un mensaje que lo explica; hay que volver a la contraseña original o, si los datos no importan, ejecutar `docker compose down -v`. El resto de las variables es opcional (correo, Google, asistente IA) y está explicado en `.env.example`. Si se cambia `GOOGLE_CLIENT_ID`, reconstruir con `docker compose up --build`, porque el frontend lo recibe al compilarse.

| Comando | Efecto |
|---|---|
| `docker compose up -d --build` | Construye y levanta en segundo plano |
| `docker compose logs -f backend` | Muestra el log de la API (migraciones, enlaces de correo cuando no hay SMTP) |
| `docker compose down` | Detiene y elimina los contenedores; **conserva** los datos (volúmenes `mysql-datos` y `verificaciones`) |
| `docker compose down -v` | Además **borra** la base de datos y los documentos de verificación |
| `docker compose exec -e NODE_ENV=development backend node prisma/seed-profesionales.js` | Carga los profesionales ficticios «Demo» (opcional, solo para revisión) |

Los contenedores se comunican por la red interna de Compose usando el nombre del servicio (`mysql`, `backend`); no se usa `network_mode: host`. Casos de prueba y evidencia: [FS-HU-11 — Docker](FASE%202/Evidencias%20Proyecto/Evidencias%20de%20documentaci%C3%B3n/Plan%20de%20Pruebas/FS-HU-11_Docker.md).

## Límite de intentos en el acceso (SC-41, 24-11-2026)

La API limita los intentos en las rutas de acceso y responde `429` con la cabecera `Retry-After` y un mensaje que dice cuánto esperar (las pantallas lo muestran como cualquier otro error):

| Ruta | Límite |
|---|---|
| `POST /api/auth/login` | 5 fallos seguidos por correo y 20 por dirección IP; después, espera de 1 minuto que se duplica con cada fallo nuevo hasta 15 minutos. Un ingreso correcto borra los fallos del correo |
| `PUT /api/perfil/cuenta` (confirmar la identidad al cambiar el correo) | 5 fallos por cuenta, con la misma espera progresiva |
| `POST /api/auth/recuperar` | 3 enlaces por correo y 10 por IP cada hora (exista o no la cuenta) |
| `POST /api/auth/restablecer` | 10 por IP cada 15 minutos |
| `POST /api/auth/registro` | 10 cuentas por IP cada hora |
| `POST /api/auth/google` | 30 por IP cada 15 minutos |

Los contadores viven en la memoria de la API (un solo proceso) y empiezan de cero si se reinicia; las peticiones mal formadas no cuentan. Con Docker, nginx reenvía `/api` y `TRUST_PROXY=1` permite leer la IP real del cliente; en un servidor público conviene publicar solo el puerto web, porque si la API queda expuesta directo un cliente podría inventar su IP en `X-Forwarded-For` (el límite por correo sigue funcionando igual). Diseño en el DAS (QS8 y D41) y evidencia en [Límite de intentos y CI](FASE%202/Evidencias%20Proyecto/Evidencias%20de%20documentaci%C3%B3n/Plan%20de%20Pruebas/Limite_Intentos_y_CI_2026-11-24.md).

## Mi cuenta: descargar mis datos y eliminar la cuenta (SC-42, 24-11-2026)

«Privacidad y datos» está en **Mi perfil** (usuario) y en **Configuración** (profesional), por la Ley 21.719 de datos personales, vigente desde el 1 de diciembre de 2026.

- **Descargar mis datos** (`GET /api/perfil/mis-datos`): un archivo `fitsearch-mis-datos-AAAA-MM-DD.json` con la cuenta, el perfil, la salud, las comidas, el agua, los planes y metas, las citas, las reseñas, los chats y las conversaciones con el asistente; en el profesional, también su ficha, su agenda, sus documentos (sin el archivo) y las reseñas recibidas. No incluye la contraseña ni identificadores internos.
- **Eliminar mi cuenta** (`DELETE /api/perfil/cuenta`): hay que escribir ELIMINAR y confirmar con la contraseña o con la cuenta de Google vinculada (mismo límite de intentos que cambiar el correo). Se borran los datos personales, las citas futuras se cancelan y se avisa por correo a la otra parte, y las citas y reseñas pasadas quedan como «Usuario eliminado» o «Profesional eliminado». La cuenta queda anonimizada e inactiva (`usuarios.eliminado_en`) y el correo puede volver a registrarse. Un administrador no puede eliminarse desde la aplicación.

`npm run test:mysql:cuenta` lo comprueba con MySQL real (30 comprobaciones, con cuentas temporales que se borran al terminar). Diseño en el DAS (QS9 y D43) y evidencia en [Mis datos y eliminar cuenta](FASE%202/Evidencias%20Proyecto/Evidencias%20de%20documentaci%C3%B3n/Plan%20de%20Pruebas/Mis_Datos_y_Eliminar_Cuenta_2026-11-24.md).

## Compartir el progreso con un profesional (SC-45, 24-11-2026)

La persona decide qué ve cada profesional con el que tiene un chat (es decir, con quien tuvo al menos una cita). El profesional solo mira; no cambia nada.

- **Desde el chat:** el botón «Compartir mi progreso» abre un diálogo con cinco categorías: perfil y objetivos, información de salud (dato sensible, con su aviso), comidas y agua de los últimos 7 días, peso (pesajes de 90 días y meta) y planes (plan de macronutrientes y plan de comidas en uso). Se puede cambiar o dejar de compartir cuando se quiera.
- **Mi perfil › Privacidad y datos:** la lista de profesionales con acceso y el **registro de accesos** (cuándo se dio, cambió o quitó cada permiso y cuándo el profesional miró, como máximo una vez cada 30 minutos).
- **Espacio del profesional:** «Progreso compartido» en la ficha del cliente, solo con las categorías permitidas; si no comparte, explica cómo hacerlo.
- Rutas `GET/PUT/DELETE /api/compartir/:profesionalId` (persona) y `GET /api/profesional/progreso` y `/api/profesional/progreso/:usuarioId` (profesional). Tablas `permisos_compartir` y `accesos_compartidos` (migración `20261124150000_compartir_progreso`). Eliminar la cuenta borra los permisos y el registro; la descarga de datos los incluye.
- `npm run test:mysql:compartir` lo comprueba con MySQL real (20 comprobaciones). Evidencia: [Compartir progreso](FASE%202/Evidencias%20Proyecto/Evidencias%20de%20documentaci%C3%B3n/Plan%20de%20Pruebas/Compartir_Progreso_2026-11-24.md).

## Planes enviados por el chat (SC-46, 24-11-2026)

El profesional (por ejemplo, un nutricionista) envía un plan por el chat y la persona lo guarda en sus planes con un botón.

- **Profesional:** en el chat con un cliente, «Enviar un plan» ofrece dos opciones:
  - **Plan de comidas** de un día o de una semana, armado con el mismo editor de la persona y el catálogo de alimentos (`GET /api/profesional/alimentos`).
  - **Plan de macronutrientes:** nombre y reparto de proteínas, carbohidratos y grasas que suma 100 %, con un mensaje opcional.
- **Persona:** el plan llega como una tarjeta en el chat, con su detalle. «Guardar en mis planes» lo deja en Comidas › Plan de comidas (con origen «profesional») o en Plan de macronutrientes (como plan personalizado; si el nombre ya existe, queda «Nombre (2)»). Se guarda una sola vez, y el enlace «Ver en…» abre esa pestaña (`/comidas?seccion=…`).
- El profesional ve en la tarjeta si su cliente ya lo guardó.
- Rutas `POST /api/chats/:id/planes` y `POST /api/chats/:id/mensajes/:mensajeId/guardar`. Columnas `adjunto` (JSON) y `guardado_en` en `mensajes_chat` (migración `20261124160000_planes_por_chat`). La descarga de «Mis datos» incluye los planes recibidos.
- `npm run test:mysql:planes-chat` lo comprueba con MySQL real (18 comprobaciones). Evidencia: [Planes por el chat](FASE%202/Evidencias%20Proyecto/Evidencias%20de%20documentaci%C3%B3n/Plan%20de%20Pruebas/Planes_Por_Chat_2026-11-24.md).

## Cierre del proyecto — 03-12-2026

La versión de cierre reúne la portada actualizada, los tres espacios de FitSearch, el directorio de gimnasios y los buscadores sincronizados con sus mapas. Al seleccionar un marcador, la tarjeta se mantiene resaltada al cambiar de página. En móvil, el detalle bajo el mapa ofrece «Ver en la lista».

La agenda distingue lugares de atención. Mis citas reúne los documentos por profesional y ofrece filtros plegables, igual que Reservas del profesional. Comidas compara los planes y admite guardar propuestas del asistente. Los asistentes de usuario, profesional y administración respetan los permisos de cada espacio. Los reportes de administración usan información agregada.

La revisión del 03-12-2026 ejecutó 976 pruebas de backend, 731 de frontend y 15 scripts contra MySQL local, además de la compilación y recorridos de navegador de los tres roles. El esquema de esta versión tiene 38 modelos Prisma y 50 migraciones.

La [revisión de cierre y sus evidencias](FASE%202/Evidencias%20Proyecto/Evidencias%20de%20documentaci%C3%B3n/Plan%20de%20Pruebas/Cierre_Tecnico_FitSearch_2026-12-03.md) contiene los escenarios verificados, las capturas y los límites de la revisión de servicios externos.

## Pruebas

```bash
cd backend && npm test      # Jest + Supertest (unitarias e integración de la API)
cd frontend && npm test     # Vitest + Testing Library (validaciones y pantallas)
npm run lint                # en cada carpeta: ESLint sin errores (DoD-05)
npm audit                   # en cada carpeta: sin vulnerabilidades críticas ni altas (DoD-12)
```

### Integración continua (SC-41)

Cada PR hacia `main` y cada push a `main` corren en GitHub Actions ([`.github/workflows/pruebas.yml`](.github/workflows/pruebas.yml)): lint y Jest del backend; lint, Vitest y build del frontend; y, en un MySQL 8.4 vacío, todas las migraciones, la comprobación de que coinciden con `schema.prisma`, los roles y los scripts `test:mysql:*`. El trabajo «Pruebas completas» resume los tres y es el que se marca como obligatorio en la protección de `main`. Al abrir un PR, la descripción parte con la [plantilla](.github/pull_request_template.md) de la Definition of Done.

Las pruebas de integración del backend simulan el acceso a datos, por lo que no requieren MySQL. Para la agenda y las reservas hay además una comprobación contra MySQL real, que crea sus propios datos temporales y los elimina al terminar:

```bash
cd backend && npm run test:mysql:agenda
```

Para medir el rendimiento (QS1) y la concurrencia de reservas (QS5), con la API levantada:

```bash
cd backend && npm run test:carga
```

Crea 500 profesionales temporales, mide la búsqueda, la ficha y el inicio de sesión con varias conexiones simultáneas (`CARGA_CONEXIONES`, por defecto 20) y prueba 50 reservas simultáneas sobre el mismo horario: cumple solo con 1 respuesta 201 y 49 respuestas 409, sin errores de red ni otros estados. Al terminar borra solo lo que creó en esa ejecución (las cuentas por la marca de sus correos y los centros por sus IDs). Con `-- --guardar-evidencia` guarda el resultado en `Plan de Pruebas`. Si el resultado es «NO CUMPLE» o «ERROR», o si la limpieza deja datos, termina con código 1, después de limpiar y guardar la evidencia (revisión del PR #51, 14-11-2026).

Del mismo modo, `npm run test:mysql:asistente` comprueba el límite diario del asistente con solicitudes simultáneas (y, desde la SC-47, la modalidad y el orden de la recomendación, el resumen del día, la valoración y el permiso del perfil con sus restricciones) y `npm run test:mysql:comidas` comprueba que los alimentos pedidos en el chat y los mensajes se guarden juntos o no se guarde nada. Ninguna de las dos consulta al proveedor de IA. Las dos muestran el resultado en la consola y solo reescriben su evidencia en `Plan de Pruebas` si se agrega la opción, por ejemplo `npm run test:mysql:comidas -- --guardar-evidencia`. `npm run test:mysql:plan` comprueba el plan de alimentación, la lista de personalizados, la meta de peso y las restricciones de sus tablas. `npm run test:mysql:feedback` comprueba con MySQL real las mejoras de la SC-49 (otra condición médica, RUT al reservar, asistencia, comidas por unidad, documentos y lugares de atención, con la geocodificación simulada). `npm run test:mysql:especialidades` comprueba que guardar una ficha y eliminar su especialidad al mismo tiempo no deje la ficha con una especialidad inexistente: una de las dos operaciones espera a la otra (revisión del PR #42).

## Edición de los perfiles (14-11-2026)

`/perfil` conserva el asistente al crear un perfil y ofrece edición por secciones una vez completado: información personal, datos físicos, objetivos y salud. `/profesional/perfil` reúne información y experiencia, conserva las certificaciones y permite abrir la agenda y compartir la ficha pública. Ambos diseños se adaptan a computador y celular.

Guardar la ficha profesional sin modificaciones muestra "No hay cambios pendientes" y no envía otra actualización. Después de guardar una modificación, el botón vuelve a estar disponible para seguir editando sin salir de la página.

Antes de iniciar el backend, ejecutar `npm run db:generate` y `npm run db:migrate`. La migración aditiva `20261114190000_datos_cuenta_perfil` crea `datos_cuenta`, sin modificar los registros actuales de salud ni de profesionales.

- `GET /api/perfil/cuenta` devuelve los datos de la cuenta autenticada; `PUT /api/perfil/cuenta` actualiza únicamente los campos enviados.
- Nombre, teléfono opcional, presentación y enlaces de redes se guardan en el propio perfil. Los enlaces aceptan HTTP/HTTPS; Instagram y LinkedIn deben pertenecer a sus dominios.
- La foto se selecciona como JPG, PNG o WebP de hasta 5 MB. El navegador recorta una copia cuadrada y la comprime antes de enviarla; el servidor limita la copia a 48 KB y comprueba su formato. Se puede reemplazar o quitar y se conserva al recargar. Se muestra en la propia cuenta; no publica fotos de usuarios en el directorio.
- Cambiar el correo exige confirmar la contraseña actual o una credencial de la misma cuenta de Google vinculada. Al guardar, se invalidan las otras sesiones y los enlaces anteriores de recuperación; la sesión actual recibe un token con el mismo vencimiento. Google necesita tener autorizado el origen local en su configuración.

Las pruebas de la API de cuenta incluyen permisos, datos no válidos, correo ocupado, confirmación de identidad, archivos no admitidos, eliminación de foto y cambios concurrentes de sesión.

## Convenciones de trabajo

- Metodología Scrum con sprints de 2 semanas (Sprint 5 de 3 semanas).
- Una historia de usuario se considera terminada solo si cumple la Definition of Done del proyecto.
- Todo el proyecto (código, documentación y evidencias) se entrega en español.

