# Cierre técnico de FitSearch — 3 de diciembre de 2026

Se revisó la versión local que incorpora el feedback de la usuaria, el directorio de gimnasios y el trabajo de cierre sobre la portada, los asistentes y los flujos móviles. Las capturas se tomaron en la aplicación ejecutada durante la revisión. Las cuentas E2E usan datos de demostración y las capturas de administración ocultan los datos identificables de otras cuentas.

## Alcance funcional

| Área | Comportamiento entregado |
| --- | --- |
| Portada y navegación | Nueva portada pública; accesos adaptados a celular, perfil de cuenta y eliminación de flechas decorativas. |
| Profesionales y gimnasios | Búsqueda y mapa con los mismos filtros. La lista conserva la página actual al seleccionar un marcador. Una ficha de otra página se muestra al principio de la lista, resaltada y una sola vez. En móvil, se revela el detalle bajo el mapa y «Ver en la lista» lleva a la tarjeta. |
| Ubicación y rutas | Ubicación visible cuando ya hay permiso, con control para solicitarla desde el mapa. Las rutas de gimnasios, profesionales y asistente se dibujan en la aplicación con indicaciones. |
| Gimnasios | Ficha de servicios, horario, precios, contactos e imágenes. Reseñas propias y referencia a la valoración pública registrada en el directorio. |
| Citas y documentos | Validación de RUT en la primera reserva, confirmación de asistencia, lugares de atención y documentos por profesional. «Mis citas» y «Mi agenda › Reservas» tienen filtros plegables en móvil. |
| Comidas | Unidades caseras, planes guardados desde el asistente y comparación entre el reparto del plan de comidas y las metas de macronutrientes. |
| Cuenta y chat | Cambio entre cuentas guardadas, gestión de datos, documentos compartidos por chat y acceso al historial de la persona con su profesional. |
| Asistentes | Usuario, profesional y administrador tienen asistentes con funciones según el rol. El administrador recibe datos agregados; los permisos de perfil y los límites de uso se aplican en la API. |

## Revisión ejecutada

| Verificación | Evidencia |
| --- | --- |
| Backend | 976 pruebas de Jest y Supertest aprobadas. |
| Frontend | 731 pruebas de Vitest aprobadas, incluida selección de marcadores fuera de la página y enlace a la tarjeta. |
| Navegador y MySQL | Inicio de sesión de los tres roles, publicación de horario, reserva, confirmación, asistencia, conversación, registro de agua, ficha histórica, filtros móviles, directorios y panel de administración. Los resultados por recorrido están en [la evidencia E2E](./Cierre_Tecnico_2026-12-03/evidencia-e2e.json). |
| MySQL | Comprobaciones de cuentas, agenda, gimnasios, asistentes, comidas, especialidades, progreso compartido y planes. Se corrigió la preparación del caso de reservas de `test:mysql:mejoras` para crear un RUT válido en las cuentas de prueba. |
| Datos | 38 modelos Prisma y 50 migraciones versionadas. La base local usada contenía las 50 migraciones aplicadas. |
| Capturas | [Aplicación actual en escritorio y móvil](./Cierre_Tecnico_2026-12-03/capturas/). Las capturas de directorio se tomaron con el mapa oculto. |

La revisión de la selección y el encuadre de marcadores usó un proveedor de mapa simulado. El acceso con Google de cuentas reales, la entrega SMTP, el servicio público de teselas, OSRM y una consulta al proveedor real de IA se registran por separado de los recorridos aprobados. Los resultados de la integración continua del PR son la referencia para migrar desde una base vacía.

## Correspondencia con las evidencias de entrega

- Los procedimientos para cada rol están en **Manual de Usuario**. La configuración y las integraciones están en **Manual Técnico** y **DAS**.
- La **Matriz de Control de Cambio**, la **Planilla de Casos de Prueba** y el **Registro de Defectos** conservan sus registros históricos e incluyen la revisión de cierre.
- Las capturas y la **Presentación Final del proyecto** se organizan en la carpeta de entrega. La confirmación de carga en Drive precede a la actualización de Trello.

