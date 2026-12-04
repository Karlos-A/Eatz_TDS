# Eatz — Sistema SaaS de Pedidos Directos para Restaurantes

Proyecto final para la materia **Tecnologías de Desarrollo en el Servidor (Otoño 2026)** — ITESO.  
Autores: **Omara Nicole Cámara Leyva**, **Karlos Zaid Acosta Dennis** y **Francisco Javier Camacho Gil**.

- **URL pública (Render):** https://eatz-tds.onrender.com
- **Health check:** `GET https://eatz-tds.onrender.com/health`

## Descripción General

Eatz es una plataforma web y API REST que permite a restaurantes locales operar su propio canal digital de pedidos directos mediante suscripción periódica, sin comisiones por transacción. El mismo servicio de Express entrega la API y la interfaz web estática (`public/`).

### Características Principales
- **Arquitectura en capas:** `Routes -> Middlewares -> Controllers -> Services -> Models`.
- **Autenticación y control de roles (RBAC):** JWT *stateless*, contraseñas hasheadas con `bcryptjs`, verificación de estado `isActive` en login y en cada petición autenticada, y tres roles (`admin`, `client`, `user`).
- **Persistencia en MongoDB (Mongoose):** Cinco colecciones principales (`User`, `Restaurant`, `MenuItem`, `Order`, `Subscription`).
- **Suscripciones comerciales:** Prueba gratuita de 31 días (`free_trial`, uso único) al dar de alta un cliente con compensación automática ante fallos, renovación con planes `monthly`, `semiannual` y `annual`, y visibilidad pública filtrada por vigencia activa.
- **Pedidos transaccionales:** Cálculo del total en servidor (aritmética en centavos), transiciones de estado controladas y actualización condicionada para evitar conflictos de concurrencia.
- **Almacenamiento de imágenes en la nube:** Subida de banners de restaurantes y fotos de platillos a **Cloudinary** mediante `multer` en memoria (`multipart/form-data`, JPG/PNG/WebP, máx. 5 MB), con limpieza de archivos reemplazados y fallback local.
- **CI/CD y pruebas automatizadas:** Suite de pruebas con `node --test` + `tsx`, pipeline en GitHub Actions y despliegue automatizado a Render.

## Requisitos Previos

- Node.js `22.x`
- Docker y Docker Compose (para MongoDB local)
- Cuenta de Cloudinary (para subida de imágenes)
- Cliente HTTP como Insomnia o Postman (opcional para pruebas de API)

## Instalación y Entorno Local

1. Clona el repositorio e ingresa a la carpeta:
   ```bash
   git clone [https://github.com/Karlos-A/Eatz_TDS.git](https://github.com/Karlos-A/Eatz_TDS.git)
   cd Eatz_TDS
   ```

2. Instala las dependencias:
   ```bash
   npm install
   ```

3. Crea el archivo `.env` a partir de la plantilla y completa tus valores:
   ```bash
   cp .env.example .env
   ```

   Variables requeridas:
   | Variable | Descripción |
   | :--- | :--- |
   | `PORT` | Puerto HTTP del servidor (default `3000`; Render lo inyecta automáticamente) |
   | `NODE_ENV` | `development` o `production` |
   | `MONGO_URI` | URI de conexión a MongoDB local o MongoDB Atlas |
   | `JWT_SECRET` | Clave secreta para firmar y validar tokens JWT |
   | `JWT_EXPIRES_IN` | Vigencia del token JWT (ej. `24h`) |
   | `ADMIN_EMAIL` | Correo del administrador inicial creado por `seed-admin` |
   | `ADMIN_PASSWORD` | Contraseña del administrador inicial |
   | `CLOUDINARY_CLOUD_NAME` | Nombre del cloud en Cloudinary |
   | `CLOUDINARY_API_KEY` | API Key de Cloudinary |
   | `CLOUDINARY_API_SECRET` | API Secret de Cloudinary |

4. Levanta MongoDB local con Docker:
   ```bash
   docker compose up -d
   ```

5. Inicia el servidor en modo desarrollo:
   ```bash
   npm run dev
   ```

La aplicación estará disponible en `http://localhost:3000`.

## Scripts Disponibles

- `npm run dev`: Ejecuta el servidor en modo desarrollo con recarga automática (`tsx watch`).
- `npm test`: Ejecuta todas las pruebas automatizadas (`src/**/*.test.ts` y `tests/**/*.test.ts`).
- `npm run build`: Compila TypeScript hacia `dist/`.
- `npm start`: Ejecuta la versión compilada (`node dist/server.js`).

## Despliegue, CI/CD y Persistencia

### Pipeline de GitHub Actions y Render
- El archivo `.github/workflows/ci-cd.yml` ejecuta el job **`ci`** (`npm ci`, `npm test`, `npm run build`) en cada `push` y `pull_request` hacia `main`.
- El job **`deploy`** depende de `ci` y solo se ejecuta en `push` a `main`, invocando el secreto `RENDER_DEPLOY_HOOK` de GitHub.
- `render.yaml` configura Node.js 22, `buildCommand: npm ci --include=dev && npm run build`, `startCommand: npm start`, `healthCheckPath: /health` y `autoDeploy: false` para impedir despliegues que omitan CI.
- Las credenciales (`MONGO_URI`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` y `CLOUDINARY_*`) se gestionan únicamente como variables de entorno en Render y nunca se almacenan en el repositorio.

### Verificación de Salud y Persistencia
- `GET /health` devuelve `200 OK` únicamente cuando la conexión con MongoDB Atlas está activa, y `503 Service Unavailable` si está desconectada.
- Los restaurantes, menús (incluyendo sus `imageUrl` de Cloudinary), pedidos y suscripciones persisten en MongoDB Atlas entre reinicios y redespliegues.

## Reglas de Negocio Clave

- **Estado real de pagos:** Eatz utiliza pagos **simulados**. Seleccionar `card` no ejecuta un cargo bancario real: tanto en pedidos como en renovaciones de suscripción, `paymentMode` se registra como `simulated` y `paymentStatus` inicia en `pending`. En suscripciones, `POST /api/subscriptions/confirm-payment` permite confirmar explícitamente `paid` o `failed`.
- **Visibilidad comercial:** El catálogo público (`GET /api/restaurants` y `GET /api/restaurants/:id`) solo expone restaurantes con `isActive: true` cuyo propietario tenga una suscripción `active` y vigente (`endDate >= now`).
- **Control de acceso (`isActive`):** Al suspender una cuenta desde administración, se bloquea tanto el inicio de sesión (`403 ACCOUNT_INACTIVE`) como cualquier token JWT emitido previamente.
- **Imágenes (Cloudinary):** Solo el dueño autenticado (`client`) con suscripción activa puede subir o reemplazar la imagen de su restaurante o de sus platillos. Se aceptan `image/jpeg`, `image/png` e `image/webp` hasta 5 MB.

## Documentación de la API

Todas las rutas JSON consumen y devuelven `application/json`. Las rutas de subida de imagen consumen `multipart/form-data` con el campo `image`. Las rutas protegidas requieren el encabezado `Authorization: Bearer <Token>`.

### Estado del Servicio
| Método | Endpoint | Descripción | Acceso |
| :--- | :--- | :--- | :--- |
| GET | `/health` | Verifica conectividad del servicio y MongoDB (`200` / `503`) | Público |

### Autenticación (`/api/auth`)
| Método | Endpoint | Descripción | Acceso |
| :--- | :--- | :--- | :--- |
| POST | `/register` | Registra una nueva cuenta `user` (rechaza otros roles con `403`) | Público |
| POST | `/login` | Inicia sesión y devuelve el token JWT | Público |
| GET | `/me` | Devuelve el perfil del usuario autenticado | JWT |

### Administración (`/api/admin`)
| Método | Endpoint | Descripción | Acceso |
| :--- | :--- | :--- | :--- |
| POST | `/clients` | Crea una cuenta `client` y activa su `free_trial` de 31 días | `admin` |
| GET | `/clients` | Lista clientes con paginación y filtro `?status=` | `admin` |
| PATCH | `/clients/:id/status` | Activa o suspende una cuenta (`{ isActive: boolean }`) | `admin` |
| PATCH | `/users/:id/status` | Alias administrativo para activar o suspender usuarios | `admin` |

### Restaurantes (`/api/restaurants`)
| Método | Endpoint | Descripción | Acceso |
| :--- | :--- | :--- | :--- |
| POST | `/` | Da de alta un nuevo restaurante | `client` |
| GET | `/` | Lista restaurantes activos con suscripción vigente (`?search=&category=`) | Público |
| GET | `/mine` | Lista los restaurantes del propietario autenticado | `client` |
| GET | `/:id` | Detalle público de un restaurante vigente | Público |
| PUT | `/:id` | Actualiza datos del restaurante (solo dueño) | `client` |
| PATCH | `/:id/image` | Sube o reemplaza la imagen/banner en Cloudinary (`multipart/form-data`, campo `image`) | `client` |
| DELETE | `/:id` | Desactiva el restaurante (*soft delete*) | `client` |

### Menú y Platillos (`/api/menu-items`)
| Método | Endpoint | Descripción | Acceso |
| :--- | :--- | :--- | :--- |
| POST | `/` | Agrega un platillo al menú del restaurante | `client` |
| GET | `/restaurant/:restaurantId` | Lista los platillos de un restaurante | Público |
| PUT | `/:id` | Actualiza datos del platillo (nombre, precio, disponibilidad) | `client` |
| PATCH | `/:id/image` | Sube o reemplaza la foto del platillo en Cloudinary (`multipart/form-data`, campo `image`) | `client` |
| DELETE | `/:id` | Elimina el platillo y limpia su imagen en Cloudinary | `client` |

### Pedidos Transaccionales (`/api/orders`)
| Método | Endpoint | Descripción | Acceso |
| :--- | :--- | :--- | :--- |
| POST | `/` | Crea un pedido (precios y total calculados en servidor) | `user` |
| GET | `/my-orders` | Lista el historial de pedidos del comensal | `user` |
| GET | `/restaurant/:restaurantId` | Bandeja de pedidos recibidos del restaurante | `client` |
| PATCH | `/:id/status` | Actualiza el estado siguiendo transiciones permitidas | `client` |
| PATCH | `/:id/cancel` | Cancela un pedido del comensal mientras está en `pending` | `user` |

### Suscripciones (`/api/subscriptions`)
| Método | Endpoint | Descripción | Acceso |
| :--- | :--- | :--- | :--- |
| POST | `/` | Inicia una renovación simulada (`monthly`, `semiannual`, `annual`) en estado `pending` | `client` |
| POST | `/confirm-payment` | Confirma (`paid`) o rechaza (`failed`) la renovación pendiente | `client` |
| GET | `/me` | Consulta la suscripción actual y los días restantes | `client` |
| PATCH | `/cancel` | Cancela una renovación pendiente | `client` |
| GET | `/` | Audita suscripciones con filtros (`?status=&plan=&page=&limit=`) | `admin` |
| POST | `/verify-expirations` | Marca como `expired` las suscripciones vencidas | `admin` |