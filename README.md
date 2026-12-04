# Continúa

Plataforma de alerta temprana y acompañamiento universitario basada en el artículo **Sistema de alerta temprana con inteligencia artificial explicable para la retención universitaria en el Perú**. Frontend en React y TypeScript; backend en Java con Spring Boot.

La aplicación implementa el circuito de seguimiento y atención. El motor IDRA es una **demostración determinista sin entrenamiento**. No se adjuntó el modelo, su preprocesamiento ni un conjunto de referencia para SHAP; esta implementación no reproduce las métricas de la investigación ni calcula valores SHAP. Los 168 estudiantes iniciales, sus correos, cortes y casos son ficticios.

Para publicarla en internet, consulta [PUBLICAR.md](PUBLICAR.md). Incluye el backend Java y React en un contenedor para Render, y un flujo de GitHub Actions para conectar el frontend de GitHub Pages con ese backend.

Para la feria, abre **Presentación del proyecto**. Incluye un recorrido de cuatro minutos por detección, explicación, escenarios calculados por Java y asignación humana; una vista para proyectar; comparación de los últimos tres escenarios y un resumen imprimible. El [guion de presentación](DEMO_JURADOS.md) indica qué mostrar y qué explicar en cada momento.

El **Copiloto** funciona sin API externa: usa un clasificador Naive Bayes para orientar consultas en español y construye resúmenes, planes, mensajes de contacto y verificaciones a partir del expediente autorizado. Es un asistente por protocolos, no un modelo generativo ni un predictor de abandono. Las propuestas pueden copiarse al formulario de asignación para revisión profesional. Consulta [COPILOTO.md](COPILOTO.md).

## Iniciar en Windows

Requisitos: Node.js 22.12 o posterior, JDK 21 o posterior y Maven 3.6.3 o posterior, disponibles en `PATH`. Se verificó con Node 24 y JDK 25.

Desde la carpeta del proyecto:

```powershell
.\run.ps1
```

El script instala las dependencias faltantes, compila React, ejecuta las pruebas de Java y arranca ambos servicios en segundo plano. La primera ejecución necesita acceso a npm y Maven Central. Si PowerShell restringe los scripts, puede ejecutarse con una política temporal para ese proceso:

```powershell
powershell -ExecutionPolicy Bypass -File .\run.ps1
```

Abre [Continúa local](http://127.0.0.1:5173) y pulsa **Explorar la demostración**, o ingresa una de estas cuentas:

| Usuario | Rol | Contraseña local |
| --- | --- | --- |
| `admin` | Administración | `Continua2026!` |
| `coordinacion` | Coordinación | `Continua2026!` |
| `tutor1` a `tutor14` | Tutoría por facultad | `Continua2026!` |

Las cuentas se crean únicamente en el perfil `demo`, activo por defecto. `DEMO_PASSWORD` cambia la contraseña al crear una base nueva; no modifica cuentas existentes. El botón de demostración utiliza la contraseña predeterminada. Las contraseñas se almacenan con BCrypt; las sesiones usan cookies HttpOnly y protección CSRF.

```powershell
.\run.ps1 stop  # Detener servicios iniciados por el script
.\run.ps1 test  # Compilar y ejecutar pruebas sin iniciar servicios
```

También puedes usar dos terminales:

```powershell
# Terminal 1
cd backend
mvn "-Dmaven.repo.local=../.work/m2" spring-boot:run
```

```powershell
# Terminal 2
cd frontend
npm ci --cache ../.work/npm-cache
npm run dev
```

El frontend escucha en `127.0.0.1:5173` y redirige `/api` a `127.0.0.1:8080`. La base H2 se guarda en `backend/data` y conserva los cambios entre reinicios. Los registros del script se guardan en `.work`. El escenario inicial solo se genera cuando la tabla de cuentas está vacía.

## Funciones disponibles

- Panel con indicadores calculados desde los registros reales de la base local, evolución de cortes, clasificación y carga de atención.
- Búsqueda, filtros por facultad y nivel, paginación, registro y rectificación de estudiantes.
- Ficha individual con historial de semanas 4–6, señales de cinco dimensiones e intervenciones.
- Explicación verificable de la fórmula: referencia ilustrativa, aportes positivos y negativos en puntos porcentuales, versión del motor y evidencia de cada señal normalizada.
- Simulador de escenarios evaluado por Java que conserva intactos los cortes, las alertas y las intervenciones.
- Comparación entre cortes que muestra qué señales cambiaron y evita atribuir cambios a versiones incompatibles.
- Verificación humana por señal y semana, con confirmación o solicitud de corrección, notas, autor y fecha en un historial persistente.
- Registro de cortes posteriores, sin sobrescribir el historial. Dos cortes consecutivos sobre el umbral medio activan la clasificación operativa.
- Cola de alertas por nivel y puntuación, verificación humana y asignación a un tutor de la misma facultad.
- Límite de 15 casos activos por tutor, comprobado en una transacción con bloqueo de la fila del tutor. Una alerta solo se asigna una vez.
- Intervenciones programadas, en curso, derivadas y completadas. La derivación conserva la responsabilidad y capacidad ocupada; completar cierra la alerta y libera capacidad.
- Retiro del piloto que detiene la evaluación y cierra los casos activos, sin penalización.
- Exportación CSV seudonimizada sin nombres, correos ni notas, con protección contra fórmulas de hoja de cálculo.
- Auditoría de consultas y cambios; bitácora visible solo para administración.
- Acceso por rol: los tutores consultan su facultad, asumen sus propios casos y actualizan exclusivamente sus intervenciones. Administración y coordinación gestionan estudiantes y cortes.

## Correspondencia con el artículo

| Propuesta | Implementación y alcance |
| --- | --- |
| Siete dimensiones | Cinco señales administrativas en la demo. Salud física, bienestar psicológico y asistencia excluidas. |
| Ventana temprana | Cortes de las semanas 4, 5 y 6. |
| Persistencia | Dos cortes consecutivos con puntuación ≥ 0.164. El número de cortes es una decisión de implementación; el artículo no lo fija. |
| Niveles | Bajo, medio, alto y materializado; se añaden estados operativos de observación y retiro. |
| Umbrales | Medio ≥ 0.164 y alto ≥ 0.273, tomados del artículo para demostrar el protocolo. |
| Puerta de calidad | FIIS, FC, FIEE y FIC superan el mínimo retrospectivo del artículo; FIM, FIQT y FAUA derivan a revisión y reducen alto a medio. No es evidencia de validez institucional actual. |
| Contacto | Alto académico/desvinculación: 48 h; otras dimensiones altas: 72 h; medio: 7 días. |
| Capacidad | 14 tutores y máximo de 15 casos activos por tutor. |
| SHAP / modelo seleccionado | Pendiente de artefactos reales. La ficha presenta contribuciones de la fórmula ilustrativa, identificadas explícitamente. |
| Integración REST | API funcional para el software local; ingesta masiva institucional pendiente. |
| LTI 1.3 / Moodle, PySpark, BI | Pendientes; no se simula una conexión activa. |
| Entrenamiento OULAD / evaluación de equidad | No ejecutados por esta aplicación. Las cifras publicadas no se presentan como resultados de la demo. |

El cálculo ilustrativo es `p = 0.035 + 0.50 × (0.506 A + 0.234 D + 0.035 E + 0.166 I + 0.059 T) / 100`. Las señales van de 0 a 100. Los pesos se inspiran en la distribución de importancia publicada y **no son coeficientes de una regresión logística**. No se deben interpretar como causas del abandono ni usar para decisiones institucionales sin validación.

## Estructura y buenas prácticas

```text
frontend/src/
  App.tsx           Sesión, navegación y coordinación de vistas
  Dashboard.tsx     Indicadores y gráficos
  Views.tsx         Estudiantes, alertas, intervenciones y gobernanza
  Forms.tsx         Formularios y ficha individual
  api.ts            Cliente HTTP con cookies, CSRF y errores
  types.ts          Contratos de datos TypeScript
  components.tsx    Componentes reutilizables
backend/src/main/java/pe/edu/uni/continua/
  config/           Seguridad y datos de demostración
  domain/           Registros inmutables y reglas de riesgo
  repository/       Acceso parametrizado a datos
  service/          Casos de uso, permisos y transacciones
  web/              API REST, validación y errores Problem Details
backend/src/main/resources/db/migration/
  V1__initial_schema.sql
backend/src/test/    Pruebas de reglas, seguridad y operaciones
```

No se utilizan credenciales en almacenamiento local del navegador. CSRF permanece activo. CORS está limitado a los orígenes exactos configurados en `ALLOWED_ORIGINS`; por defecto no admite otros sitios. La base impone claves foráneas, valores admitidos y unicidad. Flyway versiona el esquema. Los componentes usan formularios nativos, etiquetas, diálogos con foco contenido, navegación por teclado, avisos accesibles y adaptación móvil.

## API

Las rutas protegidas requieren una sesión. Para escribir, primero solicita `GET /api/auth/csrf` y envía el token en `X-XSRF-TOKEN`, conservando las cookies. El frontend lo hace automáticamente.

| Método | Ruta | Uso |
| --- | --- | --- |
| GET | `/api/health` | Estado del servicio |
| GET | `/api/auth/csrf` | Token CSRF |
| POST | `/api/auth/login` | Iniciar sesión |
| GET | `/api/auth/me` | Usuario actual |
| POST | `/api/auth/logout` | Cerrar sesión |
| GET | `/api/workspace` | Información según rol y facultad |
| POST | `/api/students` | Registrar estudiante |
| PATCH | `/api/students/{id}` | Rectificar datos |
| POST | `/api/students/{id}/snapshots` | Agregar corte |
| POST | `/api/alerts/{id}/assign` | Revisar y asignar |
| PATCH | `/api/interventions/{id}` | Actualizar seguimiento |
| POST | `/api/students/{id}/opt-out` | Retirar del piloto |
| GET | `/api/students/{id}/explanation` | Explicación, cambios y verificaciones del expediente autorizado |
| POST | `/api/students/{id}/scenarios` | Evaluar un escenario sin modificar registros preventivos |
| POST | `/api/students/{id}/signal-reviews` | Registrar una confirmación o solicitud de corrección |

## Explorar la explicación y los escenarios

Abre **Estudiantes**, selecciona una ficha y utiliza sus cuatro pestañas:

1. **Entender la señal**: muestra el aporte de cada dimensión y el botón **Ver evidencia**. La evidencia disponible es la señal normalizada del corte; no se inventan registros de notas, entregas ni accesos al LMS.
2. **Explorar escenarios**: ajusta las cinco señales de 0 a 100 y pulsa **Comparar escenario**. El backend usa la misma fórmula y semana que el corte guardado. **Restablecer** recupera los valores originales. La simulación no guarda un corte ni cambia alertas o intervenciones; solo registra su consulta en auditoría.
3. **Qué cambió**: compara semanas con la misma versión y referencia; muestra la diferencia de puntuación y el aporte de los cambios de las señales. Si un corte es incompatible, se informa sin generar atribuciones.
4. **Verificación humana**: elige semana, dimensión y resultado. Una solicitud de corrección en el último corte mantiene la alerta marcada para revisión, incluso si se asigna a un tutor. Una confirmación posterior resuelve esa observación y conserva ambos registros.

La referencia ilustrativa fija todas las señales en **50/100**, con una puntuación de **28.5%**. Cada aporte se calcula como `0.50 × peso × (señal − 50) / 100`, expresado en puntos porcentuales en la pantalla. Referencia más aportes reconstruye la puntuación guardada, con redondeo a cuatro decimales. Esta referencia no es una media institucional, una probabilidad validada ni una muestra de entrenamiento. La descomposición corresponde exactamente a la fórmula demostrativa y **no se presenta como SHAP**.

Las verificaciones corrigen o amplían el contexto y solicitan revisar los datos; no sobrescriben valores de cortes existentes. Coordinación debe contrastar el origen y registrar un nuevo corte permitido. No se implementó una edición retrospectiva de cortes ni se altera el riesgo automáticamente a partir de una nota del tutor.

La migración Flyway `V2` incorpora la procedencia y versión del motor por corte y la tabla de verificaciones, conservando los datos de la base existente. Las funciones nuevas respetan las mismas restricciones por facultad y sesión; los escenarios y las verificaciones nuevas se deshabilitan para estudiantes retirados del piloto o con caso materializado.

## Configuración de base de datos

H2 permite ejecutar la demostración sin instalar otro servicio. El driver PostgreSQL y las migraciones están preparados para cambiar de base con `DATABASE_URL`, `DATABASE_USERNAME` y `DATABASE_PASSWORD`.

```powershell
$env:DATABASE_URL = 'jdbc:postgresql://localhost:5432/continua'
$env:DATABASE_USERNAME = 'continua'
$env:DATABASE_PASSWORD = 'configura-una-clave-local'
```

La ejecución con PostgreSQL no se ha verificado en este entorno. Si mantienes el perfil `demo`, también se generan datos ficticios en una base nueva. Para un despliegue real es necesario sustituir el aprovisionamiento de usuarios por un proveedor de identidad institucional.

## Antes de un piloto institucional

Esta entrega es un prototipo funcional local. Quedan por integrar el modelo entrenado y las explicaciones reales, ingesta autorizada y LTI 1.3, gestión institucional de identidades y doble factor, TLS, cifrado en reposo, respaldos, retención y procedimientos de autorización y consentimiento. La configuración de sesión permite `COOKIE_SECURE=true` al usar HTTPS. No se afirma cumplimiento legal certificado ni impacto causal en la retención.

Referencia técnica de compatibilidad: [Spring Boot y requisitos de Java](https://docs.spring.io/spring-boot/3.5/system-requirements.html). Referencia de frontend: [versiones de React](https://react.dev/versions).
