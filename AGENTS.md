# Carmencita — Frontend

## Contexto y continuidad

- Antes de editar, leer `C:\Users\chris\Desktop\Proyectos\información\Proyectos\Carmencita-Proyecto\handoff.md` y la bitácora ISO más reciente de su carpeta `bitacora`.
- Intentar MCP de Obsidian; si no entrega el contenido, usar esos archivos directamente e informar del fallback.
- Confirmar siempre rutas, rama, comportamiento y pruebas en el repositorio real. Las notas históricas pueden describir otras copias.
- Al cerrar, actualizar la zona volátil del handoff y añadir la sesión a la bitácora del día; no reescribir historial.

## Alcance y reglas

- Migración incremental: reutilizar componentes y flujos válidos del legacy, adaptándolos al contrato y modelo nuevos.
- Trabajar en `feature/<modulo>` desde `dev`. Integrar solo cambios verificados; `main` representa una versión integrada.
- No desplegar ni activar servicios externos. Las pruebas usarán datos sintéticos y servicios locales controlados.
- No guardar secretos, tokens, contraseñas ni respaldos/datos personales en Git o en el vault.
- Las guardas de interfaz no sustituyen la autorización del backend.
- Las autorías y revisiones deben corresponder a contribuciones reales; no alterar historia ni fechas para simular participación.
