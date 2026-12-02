# Carmencita — Frontend nuevo

React, TypeScript y Vite. Se conserva el acceso y administración inicial existentes
en `dev`, adaptándolos gradualmente a los contratos nuevos del backend. No es
todavía un reemplazo funcional completo del frontend legacy.

## Desarrollo local

Requiere Node.js 22 y npm:

```powershell
npm ci
Copy-Item .env.example .env
npm run dev -- --host 127.0.0.1
```

Abrir `http://localhost:5173`. En `.env`, usar
`VITE_API_BASE_URL=http://localhost:8000/api/v1` para el backend local.
No mezclar `localhost` y `127.0.0.1` entre los orígenes del navegador y de la API.

El backend debe autorizar ese origen y usar `REFRESH_COOKIE_SECURE=false`
solo durante desarrollo HTTP. No introducir secretos en variables `VITE_*`:
sus valores forman parte de los archivos descargados por el navegador.

## Sesiones

- Login admite las contraseñas largas del administrador (hasta 128 caracteres).
- La sesión se verifica con `/auth/me`; no se toman como autoridad los permisos cacheados.
- El refresh viaja en cookie HttpOnly, nunca en el cuerpo ni en sessionStorage.
- Ante un `401` protegido, se comparte una sola renovación concurrente y se reintenta una vez.
- Un rechazo definitivo limpia el estado local; un error temporal no destruye el almacenamiento recuperable.
- Logout limpia el estado local y solicita la revocación al backend, incluso sin access token.

## Verificación

```powershell
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Los E2E usan una API simulada: validan navegación y comportamiento de interfaz,
no una conexión real a PostgreSQL/Redis ni el comportamiento real de cookies del backend.

La prueba opcional `npm run test:integration` requiere `IDENTITY_TEST_USERNAME`,
`IDENTITY_TEST_PASSWORD` e `IDENTITY_API_BASE_URL` de un entorno local controlado.
No usar credenciales productivas; sin credenciales explícitas se omite la prueba.

## Alcance pendiente

- Implementados y verificados localmente: agencias y usuarios contextuales,
  clientes/destinos, cotización y tarifas, pre-registro/admisión de envíos y registro de cobros.
- Rutas públicas: `/cotizar`, `/pre-registro` y `/pagar`. El checkout está
  deshabilitado por defecto y no simula aprobaciones; el SDK externo solo se
  carga al existir configuración explícita de pruebas en Backend.
- Los tests de proveedor/tokenización usan dobles. Las pruebas de navegador con
  API real solo registran cobros sintéticos en la base local.
- Comprobantes, tracking/entrega, carga/ML, reportes, recojos, asistente y reclamos
  siguen pendientes de sus incrementos.
- Autorización final de cada operación en el servidor; la interfaz no es frontera de seguridad.
- Revisión de vulnerabilidades heredadas del tooling antes de una liberación.
- Ningún despliegue cloud está autorizado en esta etapa.
- Contexto y distribución de módulos en el vault enlazado desde `AGENTS.md`.
