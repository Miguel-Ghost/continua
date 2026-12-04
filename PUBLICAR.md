# Publicar Continúa

GitHub Pages sirve el frontend compilado de React. Para ejecutar Java se necesita un servidor. El proyecto está preparado para alojar el software completo en Render y conectar el frontend de Pages con el mismo backend.

## 1. Publicar Java y el software completo en Render

Con los cambios de este proyecto subidos al repositorio:

Puedes abrir directamente [Publicar Continúa en Render](https://render.com/deploy?repo=https%3A%2F%2Fgithub.com%2FMiguel-Ghost%2Fcontinua) para importar el Blueprint y revisar el plan antes de crearlo. El inicio de sesión de Render se realiza en tu cuenta.

1. Entra en [Render](https://dashboard.render.com/) y accede con tu cuenta.
2. Selecciona **New → Blueprint** y conecta `Miguel-Ghost/continua`, rama `main`.
3. Render detectará `render.yaml`. Revisa que el servicio `continua` use **Docker** y el plan **Free** y confirma su creación.
4. Espera a que aparezca **Live**. Copia la dirección pública que Render asigne. El nombre puede variar; utiliza la URL real del panel.
5. Abre esa dirección: ya contiene React, Java y los datos ficticios. Prueba **Explorar la demostración** y el simulador desde una ficha de estudiante.
6. Comprueba también `https://TU-SERVICIO.onrender.com/api/health`: debe devolver `{"status":"UP","service":"continua-api"}` (el orden puede variar).

El Dockerfile compila React, ejecuta las pruebas de Java y empaqueta todo en un JAR. Java escucha en `0.0.0.0` y utiliza el puerto que asigna Render. El contenedor se ejecuta sin usuario root.

El plan gratuito sirve para esta demostración: puede suspenderse por inactividad y tardar en arrancar. La base H2 del contenedor se reinicia al perderse el almacenamiento temporal, por lo que los cambios de la demostración pueden desaparecer. Para conservar datos hay que configurar PostgreSQL o almacenamiento persistente. No se crea un servicio de pago ni una base adicional en este Blueprint.

## 2. Conectar GitHub Pages

1. En el repositorio, abre **Settings → Secrets and variables → Actions → Variables → New repository variable**.
2. Nombre: `VITE_API_URL`. Valor: la URL real del backend terminada en `/api`, por ejemplo `https://TU-SERVICIO.onrender.com/api`. Es una dirección pública, no una contraseña.
3. Abre **Settings → Pages**. En **Source**, cambia **Deploy from a branch** por **GitHub Actions**.
4. En **Actions**, abre **Publicar Continúa en GitHub Pages → Run workflow → main → Run workflow**.
5. Cuando los trabajos `build` y `deploy` terminen correctamente, abre [Continúa en Pages](https://miguel-ghost.github.io/continua/) y recarga con `Ctrl+F5`.

El flujo instala dependencias, compila `frontend/` y publica únicamente `frontend/dist`. Configura `/continua/` como ruta base. Cuando cambies `VITE_API_URL`, ejecuta de nuevo el flujo: Vite incorpora esa dirección durante la compilación.

## 3. Inicio de sesión entre sitios

Render admite exactamente el origen `https://miguel-ghost.github.io`, sin `/continua/`, mediante `ALLOWED_ORIGINS`. Las cookies usan HTTPS y `SameSite=None`; las peticiones incluyen credenciales y el token CSRF. La configuración local conserva `SameSite=Strict` y no necesita CORS.

Algunos navegadores bloquean las cookies entre sitios incluso con esta configuración. Desde Pages puedes usar **Abrir versión completa** para entrar directamente en la aplicación de Render, donde interfaz y API comparten origen. No necesitas desactivar la protección del navegador.

## 4. Comprobación local del paquete completo

```powershell
cd frontend
npm ci
npm run build
cd ../backend
mvn -Pweb package
java -jar target/continua-api-1.0.0.jar
```

Abre `http://127.0.0.1:8080`. También puedes construir el contenedor con `docker build -t continua .` y ejecutarlo con `docker run --rm -p 8080:8080 continua`.

## Referencias

- [Vite: despliegue en GitHub Pages](https://vite.dev/guide/static-deploy.html#github-pages)
- [GitHub: qué puede alojar Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)
- [Render: Docker](https://render.com/docs/docker)
- [Render: límites de los servicios gratuitos](https://render.com/docs/free)
