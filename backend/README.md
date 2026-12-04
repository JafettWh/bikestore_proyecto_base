# BikeStore API

API REST CRUD con Node.js, Express, MySQL, bcrypt, JWT y React/Vite en el frontend. La base está normalizada a partir del ER/MER de `docs/Diagramas_BD`; conserva productos, pedidos y usuarios mediante estados en vez de borrado físico.

## Requisitos

- Node.js 20 o superior.
- MySQL 8 (o MariaDB compatible con `CHECK`, JSON y FULLTEXT).
- Gmail con verificación en dos pasos si se habilita recuperación por correo.

## Preparar MySQL y el backend

Desde la raíz del repositorio importa el esquema:

```powershell
mysql -u root -p < sql\bikestore.sql
```

Si ya importaste un esquema anterior y conservas datos, haz primero una copia de seguridad y aplica solo las migraciones pendientes que correspondan a su versión. En el esquema previo con nombres en español y estado logístico: ejecuta `2026-11-29-support-split-payments.sql` si aún no está aplicada; ejecuta `2026-12-02-normalize-product-category-relation.sql` solo si `producto` todavía tiene una FK directa a `seccion`; y luego ejecuta `2026-12-02-align-schema-to-model.sql`. Cada migración se ejecuta una sola vez. La última conserva pedidos, líneas y pagos, copia las imágenes y tallas a sus tablas modeladas, y elimina atributos fuera del modelo; los datos históricos de entrega se reducen al perfil del usuario. No ejecutes migraciones históricas sobre una base creada con el SQL actual.

Configura el backend:

```powershell
cd backend
Copy-Item .env.example .env
npm install
npm run dev
```

Edita `backend/.env` con el usuario/contraseña MySQL y reemplaza `JWT_SECRET` con una cadena aleatoria de al menos 32 caracteres. El archivo `.env` está ignorado por Git. `ADMIN_CREATION_PASSWORD` (valor solicitado para desarrollo: `admin123`) autoriza crear o promover usuarios a administrador; cámbiala antes de compartir o desplegar el entorno. En el primer inicio se crean los usuarios de prueba indicados por `SEED_*`; cambiar esas variables no altera las contraseñas de usuarios que ya existan en la base.

La API escucha en `http://localhost:3000`; comprueba su estado en `GET /api/health`. En desarrollo acepta puertos locales de Vite (por ejemplo, `5173` y `5174`); en producción solo acepta los orígenes definidos en `CORS_ORIGIN`.

Para probar los endpoints con Postman o RapidAPI Client, consulta la guía [Pruebas de API](../docs/Pruebas_API_Postman_RapidAPI.md), con ejemplos de autenticación, CRUD, carrito, compras y validaciones.

### Cuentas locales de prueba

Las credenciales de desarrollo están en `backend/.env.example`:

- Administrador: `admin@bikestore.local` / `BikeStoreAdmin2026!`
- Cliente: `cliente@bikestore.local` / `BikeStoreCliente2026!`

Son solo para desarrollo local. Cámbialas antes de compartir el entorno. El seed crea contraseñas con bcrypt y no las devuelve en respuestas.

## Recuperación de contraseña con Gmail

La API envía códigos de 6 dígitos por SMTP de Gmail; guarda como máximo un hash vigente en la fila del usuario y vence en 15 minutos. Un nuevo código reemplaza al anterior; hay límite de intentos, el código se valida una sola vez y los campos temporales se limpian al restablecer la contraseña. No se conserva un historial de códigos. El token temporal de restablecimiento también vence. Configuración:

1. Inicia sesión en la cuenta Gmail que enviará los códigos y activa la verificación en dos pasos.
2. En la seguridad de esa cuenta, genera una **Contraseña de aplicación** para BikeStore. Google solo muestra esa clave al crearla; no uses la contraseña normal de Gmail.
3. En `backend/.env` (no en el frontend), completa `GMAIL_USER` con la dirección remitente y `GMAIL_APP_PASSWORD` con la contraseña de aplicación. Escríbela sin espacios. Opcionalmente, `MAIL_FROM` define el remitente visible; si se deja vacío, usa `GMAIL_USER`.
4. Deja `SMTP_HOST=smtp.gmail.com` y `SMTP_PORT=465`. El puerto 465 usa TLS. Si usas Google Workspace y el envío está bloqueado, pide al administrador del dominio que habilite SMTP.
5. Guarda el archivo y reinicia el backend (`cd backend; npm run dev`). Prueba desde el frontend: **Iniciar sesión → ¿Olvidaste tu contraseña?**. Ingresa el correo de una cuenta activa, revisa la bandeja de entrada y spam, confirma el código de 6 dígitos y define la nueva contraseña.

No compartas ni subas `GMAIL_APP_PASSWORD`: `backend/.env` es local e ignorado por Git. Sin esas variables el resto de la API funciona, pero la recuperación por correo responde que falta configurar el envío. Si Gmail rechaza el acceso, confirma que copiaste la contraseña de aplicación correcta, que el usuario corresponde a la misma cuenta y que reiniciaste el backend. Cada código vence en 15 minutos; al reenviar, el anterior deja de ser válido.

Endpoints del flujo: `POST /api/auth/password/forgot`, `POST /api/auth/password/verify` y `POST /api/auth/password/reset`.

## API principal

| Método | Ruta | Acceso | Función |
|---|---|---|---|
| POST | `/api/auth/register` | Público | Registro con bcrypt y aceptación de términos |
| POST | `/api/auth/login` | Público | Autenticación y JWT |
| GET/PATCH | `/api/auth/me` | Sesión | Consultar/actualizar el perfil |
| GET | `/api/products`, `/api/products/:id` | Público | Catálogo activo, búsqueda, filtro y detalle |
| GET | `/api/products/manage` | Admin | Buscar/filtrar todos los productos |
| POST/PUT | `/api/products`, `/api/products/:id` | Admin | Crear/actualizar producto |
| PATCH | `/api/products/:id/deactivate`, `/api/products/:id/reactivate` | Admin | Inactivar o reactivar producto |
| GET | `/api/products/images` | Admin | Listar imágenes guardadas para asignarlas a productos |
| GET/POST | `/api/admin/users` | Admin | Consultar y crear usuarios |
| PUT/PATCH | `/api/admin/users/:id` | Admin | Actualizar, inactivar o reactivar cuentas |
| GET/POST | `/api/orders/mine`, `/api/orders` | Cliente | Historial y compra con pago simulado |
| GET | `/api/admin/dashboard`, `/api/admin/dashboard/export` | Admin | Métricas e información para informes |

El pago es simulado: no se almacenan números de tarjeta ni CVV. Las rutas administrativas comprueban JWT y rol en el servidor; las cuentas inactivas pierden acceso de inmediato. Se conserva al menos un administrador activo.

## Modelo y trazabilidad documental

El esquema implementa las diez tablas del ER: `usuario`, `rol`, `seccion`, `categoria`, `producto`, `imagen_producto`, `talla_producto`, `pedido`, `detalle_pedido` y `pago`. Las imágenes y tallas son valores relacionados con el producto, no columnas repetidas en `producto`. Cada compra admite uno, dos o tres métodos simulados (tarjeta, PSE y efectivo); los importes se validan para sumar el total, calculado a partir del precio base y un 19% adicional. El checkout recibe productos y cantidades, bloquea filas, valida precios y existencias, y crea pedido, detalle, pagos y descuento de stock en una sola transacción, sin modificar el esquema. El número visible `BS-<id_pedido>` se deriva del identificador, no se guarda por separado. Los datos de entrega se actualizan en el perfil del usuario porque el modelo no conserva una copia por pedido; por eso el historial muestra los datos actuales del perfil. Los carritos viven en `localStorage` (separados por cuenta), no reservan existencias y no tienen tabla ni sesión en el backend. Las claves foráneas, restricciones `UNIQUE`, `CHECK`, estados y transacciones protegen relaciones y stock. Las rutas administrativas siempre requieren JWT de administrador; la contraseña de autorización para asignar el rol admin se valida en el backend.

Las contraseñas nuevas requieren al menos 8 caracteres y no pueden superar 72 bytes UTF-8 (límite de bcrypt). El usuario puede cambiarlas desde su perfil tras verificar la contraseña actual; un administrador también puede restablecerlas desde el panel de edición de usuarios. En ambos flujos se almacenan con bcrypt.

| Flujo e historias según los archivos HU | CU / RF | Datos y API | Superficie React |
|---|---|---|---|
| Catálogo y detalle (HU01–HU02) | CU-01–02; RF-01–04 | `seccion`, `categoria`, `producto`, `imagen_producto`, `talla_producto`; `GET /api/products` | `HomePage`, `ProductDetailPage` |
| Carrito (HU02, HU07–HU08) y persistencia | CU-06–07; RF-05–08 | `localStorage` por cuenta; sin tablas ni endpoints de carrito | `CartContext`, catálogo y `CartPage` |
| Registro, sesión, recuperación y roles (HU03–HU06) | CU-03–05; RF-13–16, RF-30 | `usuario` (un hash temporal de recuperación), `rol`; `/api/auth/*` | `AuthPage`, `perfilpage` |
| Compra y pago simulado (HU09) | CU-08; RF-09–12 | `pedido`, `detalle_pedido`, `pago`; `POST /api/orders` | `CheckoutPage` y confirmación de compra |
| CRUD y búsqueda de productos (HU10–HU13) | CU-09–12; RF-17–20 | `producto` se relaciona con `categoria`, y esta con `seccion`; `imagen_producto`, `talla_producto`; `/api/products/*` | `ProductFormModal`, `AdminDashboardPage` |
| Dashboard y alertas (HU17) | CU-13; RF-21–25 | Pedidos/detalles, productos y categorías; `GET /api/admin/dashboard` | `AdminDashboardPage` |
| Exportación de informes (HU18) | CU-14; RF-26 | Datos agregados del dashboard; `GET /api/admin/dashboard/export` | `documents.js`, `AdminDashboardPage` |
| Gestión de usuarios (HU14–HU16) | CU-15–17; RF-27–29, RF-31 | `usuario`, `rol`; `/api/admin/users/*` | `UserFormModal`, `AdminDashboardPage` |

Hay diferencias de numeración entre los renglones de trazabilidad de `Requerimientos_BikeStore.md` y los nombres/contenido de algunas HU: la tabla asocia RF-08 a HU09 aunque el archivo HU09 es compra; RF-09–12 apunta a HU10 aunque el flujo de compra está en HU09; RF-17 apunta a HU11 aunque CU-09 y la HU de registro de productos lo asocian a HU10; CU-13/RF-21–25 corresponde a HU17 y CU-14/RF-26 a HU18 (la tabla de RF indica HU18/HU19). La gestión de usuarios también tiene desplazamientos en algunas referencias HU de la tabla. La implementación sigue los flujos y criterios de aceptación escritos en los CU y archivos HU, y conserva intactos los documentos fuente.
