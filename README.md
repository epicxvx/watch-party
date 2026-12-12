# WATCH PARTY — MVP inicial

## Requisitos
- Node.js 18 o superior
- npm

## Ejecutar localmente
```bash
npm install
npm start
```
Abre http://localhost:3000 en dos navegadores o dispositivos. Crea una sala y comparte el enlace sin la clave de líder.

## Incluido
- Salas por enlace.
- Líder con permisos exclusivos para cambiar video, pausar, reproducir y saltar.
- Chat en vivo.
- YouTube mediante IFrame API.
- Videos directos MP4/WebM.
- Integración de OneDrive/Google Drive cuando el enlace sea realmente insertable y el proveedor permita el iframe.
- Interfaz adaptable y botón de pantalla completa.

## Límites importantes de esta versión
1. Las salas se guardan en memoria: reiniciar el servidor elimina las salas. Para producción se recomienda Redis y PostgreSQL.
2. No se puede sincronizar de forma fiable el interior de reproductores de terceros que bloquean el control externo. OneDrive/Drive y otros proveedores pueden requerir enlaces de inserción oficiales o permisos específicos.
3. No se admite cualquier URL arbitraria como iframe por seguridad. Añade dominios revisados a `allowed` en `public/app.js`.
4. La sincronización real de YouTube requiere implementar callbacks adicionales del IFrame API para mantener el estado del líder; este MVP sincroniza comandos y busca corregir diferencias, pero el navegador puede bloquear autoplay hasta que cada invitado interactúe.
5. El botón de pantalla completa amplía el reproductor. Ninguna página web puede garantizar ocultar permanentemente la interfaz del navegador en todos los dispositivos. Para una experiencia instalada, convertirlo en PWA.
6. Usar únicamente videos propios, autorizados o que el proveedor permita compartir. El acceso a contenido adulto debe limitarse a personas adultas y respetar las reglas del sitio fuente.

## Antes de producción
- HTTPS obligatorio.
- Autenticación fuerte del líder y expiración de salas.
- Rate limiting, moderación y límites de tamaño/frecuencia del chat.
- Redis adapter para Socket.IO si hay varias instancias.
- Persistencia, limpieza automática de salas y métricas.
- CSP y lista estricta de dominios de reproductores permitidos.
- Pruebas en Android, iOS y escritorio.
