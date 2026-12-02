# Carmencita — Frontend nuevo

React, TypeScript y Vite. Se conserva el acceso y administración inicial existentes
en `dev`, adaptados a los contratos nuevos del backend. Los módulos están
implementados para validación local; no implica aceptación productiva, importación
de datos antiguos ni validación real de proveedores externos.

## Desarrollo local

Las páginas públicas y el área interna se cargan bajo demanda mediante
`React.lazy`/`Suspense`; tracking no descarga los módulos de gestión/carga/ML.
Dentro del área interna, cada módulo también se solicita al abrirlo: acceder a
Usuarios no descarga carga 3D, envíos, reclamos ni reportes.

El panel de evaluación de carga muestra el modelo supervisado CART y sus
comparaciones pareadas. Permite registrar un benchmark JSON anonimizado con
paquetes ofrecidos y baseline manual independiente; no certifica como real un
conjunto sintético ni autoriza retirar el motor anterior por pasar pruebas.
Esto reduce transferencia inicial, no acredita por sí solo ahorro energético o
carbono. Se conserva la preferencia de movimiento reducido y no hay polling
periódico de formularios, salud o modelos.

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

## Alcance implementado y aceptación pendiente

- Implementados y verificados localmente: agencias y usuarios contextuales,
  clientes/destinos, cotización y tarifas, pre-registro/admisión, cobros,
  comprobantes beta, tracking/entrega, carga 3D, entrenamiento/evaluación,
  exportación CSV, recojos, ayuda progresiva y reclamos con evidencias.
- Rutas públicas: `/cotizar`, `/pre-registro`, `/pagar`, `/tracking` y `/reclamos`.
  El asistente se integra en los formularios canónicos, no mantiene una copia
  paralela de las reglas ni ejecuta acciones autónomas. El checkout está
  deshabilitado por defecto y no simula aprobaciones; el SDK externo solo se
  carga al existir configuración explícita de pruebas en Backend.
- Los tests de proveedor/tokenización usan dobles. Las pruebas de navegador con
  API real solo registran cobros sintéticos en la base local.
- Modelos sin evaluación representativa aceptada no habilitan recomendaciones;
  las imágenes de reclamos se sanean/almacenan en el servidor y no tienen URL pública.
- Compensaciones de reclamos requieren revisión independiente de AGENCY_ADMIN,
  sin que SECRETARY o ADMIN global puedan autocertificarlas.
- Autorización final de cada operación en el servidor; la interfaz no es frontera de seguridad.
- Revisión de vulnerabilidades heredadas del tooling antes de una liberación.
- Última auditoría local: 16 vulnerabilidades de desarrollo, 0 omitiendo devDependencies.
  La corrección completa implica actualizar Vitest/tooling mayor; no se ejecutó
  `audit fix --force` ni se considera resuelta por no ir en el bundle productivo.
- Ningún despliegue cloud está autorizado en esta etapa.
- Contexto y distribución de módulos en el vault enlazado desde `AGENTS.md`.
