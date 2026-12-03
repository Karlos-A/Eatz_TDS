# Eatz - Sistema SaaS de Pedidos Directos para Restaurantes

Proyecto de Backend para la materia **Tecnologías de Desarrollo en el Servidor (Otoño 2026)**.
Autores: **Karlos Acosta** y **Omara Cámara**.

## Entregable 1: Definición y Arquitectura Base

Esta primera iteración establece la infraestructura fundacional del sistema utilizando Node.js, Express, TypeScript y MongoDB ejecutándose en un contenedor de Docker.

### Características Principales
- **Arquitectura en capas:** Separación estricta de responsabilidades (`Routes -> Controllers -> Services -> Models`).
- **Lógica de Negocio Segura:** Los cálculos transaccionales (totales de pedidos) y la validación de propiedad (dueño de un restaurante) se ejecutan de manera aislada en la capa `Services`.
- **Persistencia en MongoDB:** Modelado relacional mediante `ObjectId` para las 4 entidades requeridas (`User`, `Restaurant`, `MenuItem`, `Order`).
- **Autenticación y Roles:** Autenticación *stateless* con **JSON Web Tokens (JWT)** y control de acceso basado en roles (`client` para dueños de restaurante, `user` para comensales).

## Requisitos Previos

- Node.js (v22)
- Docker y Docker Compose
- Insomnia, Postman o cualquier cliente HTTP para realizar pruebas.

## Instalación y Entorno Local

1. Clona este repositorio y navega a la carpeta del proyecto:
   ```bash
   git clone https://github.com/Karlos-A/Eatz_TDS.git
   cd Eatz_TDS
   ```

2. Instala las dependencias del proyecto:
   ```bash
   npm install
   ```

3. Crea tu archivo de variables de entorno copiando la plantilla:
   ```bash
   cp .env.example .env
   ```

4. Levanta el contenedor de MongoDB en segundo plano usando Docker:
   ```bash
   docker compose up -d
   ```

5. Inicia el servidor de desarrollo en Node.js (con recarga automática mediante `tsx`):
   ```bash
   npm run dev
   ```

La aplicación estará disponible y escuchando peticiones en `http://localhost:3000`.

## Scripts Disponibles

- `npm run dev`: Levanta el servidor en modo desarrollo utilizando `tsx watch`.
- `npm run build`: Compila el proyecto de TypeScript a JavaScript estándar en la carpeta `/dist`.
- `npm start`: Inicia la aplicación desde el código compilado para ambientes de producción.
- `npm test`: Ejecuta las pruebas automatizadas.

## Despliegue en Render y MongoDB Atlas

El servicio web ejecuta el backend y entrega la interfaz desde el mismo origen. MongoDB Atlas conserva los usuarios, restaurantes, menús, pedidos y suscripciones; no se deben insertar datos de TV Hub en este proyecto porque su modelo de dominio es Eatz.

### Configuración inicial

1. Crea un cluster de MongoDB Atlas, un usuario de base de datos con permisos `readWrite` únicamente sobre `eatz_db` y una regla de acceso de red adecuada para Render. Copia la URI de conexión de Atlas sin publicarla.
2. Crea el servicio Web de Render a partir de este repositorio usando el Blueprint `render.yaml`. El archivo define Node.js 22, `npm ci && npm run build`, `npm start`, `/health` y desactiva el auto-deploy para que los pushes no omitan CI.
3. En las variables secretas del servicio Render, completa `MONGO_URI`, `JWT_SECRET`, `ADMIN_EMAIL` y `ADMIN_PASSWORD`. Usa valores distintos y robustos; `ADMIN_EMAIL` y `ADMIN_PASSWORD` crean el administrador inicial. Render proporciona `PORT`.
4. En GitHub, agrega el secreto `RENDER_DEPLOY_HOOK` con el Deploy Hook del servicio Render. No lo guardes en el repositorio ni en capturas.
5. En GitHub Actions, el workflow `.github/workflows/ci-cd.yml` instala dependencias, ejecuta `npm test` y `npm run build` en pushes y pull requests a `main`. Solo un push a `main` que complete CI correctamente llega al job que solicita el despliegue de Render.

El endpoint `GET /health` devuelve `200` solo cuando el proceso está conectado a MongoDB y `503` si la base no está lista. Render lo utiliza como health check.

### Carga y validación de datos de Eatz

No hay un catálogo de canales en Eatz. La información equivalente que la aplicación muestra son los restaurantes y sus platillos, servidos desde Atlas por `GET /api/restaurants` y `GET /api/menu-items/restaurant/:id`.

El administrador inicial se crea al arrancar el servicio cuando existen `ADMIN_EMAIL` y `ADMIN_PASSWORD`. Inicia sesión en `POST /api/auth/login` y utiliza el token devuelto para crear un cliente en `POST /api/admin/clients`; el flujo de esa operación también crea su prueba gratuita de suscripción. Con la cuenta cliente, crea un restaurante mediante `POST /api/restaurants` y agrega platillos mediante `POST /api/menu-items`. No insertes contraseñas ni tokens en el repositorio. El catálogo público requiere que el restaurante esté activo y que su suscripción esté vigente.

Para comprobar persistencia, consulta esos endpoints después de insertar la información y vuelve a consultarlos tras un nuevo despliegue o reinicio del servicio. Confirma además los documentos de `restaurants`, `menuitems` (o la colección definida por Mongoose) y las demás colecciones en la base `eatz_db` desde Atlas. La respuesta de `/health` confirma conectividad, no la existencia de datos; ambas verificaciones son necesarias.

### Evidencias de la ejecución

Para documentar la entrega, relaciona el hash del commit con el workflow de GitHub Actions y el evento de despliegue de Render. Incluye capturas legibles de la corrida de pruebas/build, del job de despliegue, de los datos consultados en Atlas, de `/health` y de los restaurantes/menús visibles desde la URL pública. Redacta o excluye URIs, credenciales, secretos y Deploy Hooks.

## Arquitectura

El flujo de una petición HTTP en Eatz sigue un patrón MVC extendido:
1. **Routes & Middlewares:** Reciben la petición, verifican el token JWT (`authenticate`) y validan que el rol tenga permisos (`authorize`).
2. **Controllers:** Extraen los parámetros, el cuerpo del request (JSON) y los datos del usuario logueado (`req.auth`), delegando la tarea al servicio.
3. **Services:** Contienen la lógica de negocio real. Calculan totales consultando los precios en la base de datos, verifican vigencias y lanzan errores HTTP controlados si se rompe una regla de negocio.
4. **Models:** Definen los esquemas y conexiones con **MongoDB** usando Mongoose.

## Documentación de la API

La API RESTful responde y consume formato `application/json`. Todas las rutas protegidas requieren el encabezado `Authorization: Bearer <Token>`.

### Estado real de pagos

Eatz usa pagos **simulados**. Elegir `card` no significa que exista un cargo verificado:
`paymentMode` es `simulated` y `paymentStatus` comienza en `pending`. El endpoint
`POST /api/subscriptions/confirm-payment` permite indicar `paid` o `failed` en pruebas.
No se debe interpretar `paid` como un cargo real hasta integrar un proveedor externo.
La única base de ruta oficial es `/api/subscriptions`; `/api/subscription` no está registrado.

### Visibilidad comercial

El catálogo público solo incluye restaurantes activos cuyo dueño tenga una suscripción
`active` con `endDate` vigente. Esta regla se aplica igualmente en el listado y el detalle.

### Autenticación (`/api/auth`)
| Método | Endpoint | Descripción | Acceso |
| :--- | :--- | :--- | :--- |
| POST | `/register` | Registra una nueva cuenta `user` | Público |
| POST | `/login` | Inicia sesión y devuelve el token JWT | Público |
| GET | `/me` | Devuelve el perfil del token actual | Token válido |

### Administración (`/api/admin`)
| Método | Endpoint | Descripción | Acceso |
| :--- | :--- | :--- | :--- |
| POST | `/clients` | Crea un cliente y su trial | `admin` |
| GET | `/clients` | Lista clientes filtrables por estado | `admin` |
| PATCH | `/clients/:id/status` | Activa o suspende una cuenta (`isActive`) | `admin` |

### Restaurantes (`/api/restaurants`)
| Método | Endpoint | Descripción | Acceso |
| :--- | :--- | :--- | :--- |
| POST | `/` | Da de alta un nuevo restaurante | `client` |
| GET | `/` | Lista los restaurantes activos (acepta query `?search=`) | Público |
| GET | `/:id` | Detalle específico de un restaurante | Público |
| PUT | `/:id` | Actualiza la información (solo por el dueño) | `client` |
| DELETE | `/:id` | Desactiva el restaurante (soft delete) | `client` |

### Menú y Platillos (`/api/menu-items`)
| Método | Endpoint | Descripción | Acceso |
| :--- | :--- | :--- | :--- |
| POST | `/` | Agrega un platillo al catálogo | `client` |
| GET | `/restaurant/:id` | Lista los platillos de un restaurante específico | Público |
| PUT | `/:id` | Actualiza datos (precio, disponibilidad) | `client` |
| DELETE | `/:id` | Elimina definitivamente el platillo | `client` |

### Pedidos Transaccionales (`/api/orders`)
| Método | Endpoint | Descripción | Acceso |
| :--- | :--- | :--- | :--- |
| POST | `/` | Crea un pedido (total calculado en Backend) | `user` |
| GET | `/my-orders` | Lista el historial de pedidos del comensal | `user` |
| GET | `/restaurant/:id` | Bandeja de entrada de órdenes recibidas | `client` |
| PATCH | `/:id/status` | Actualiza el estado (`pending`, `preparing`, etc.) | `client` |
| PATCH | `/:id/cancel` | Cancela un pedido pendiente | `user` |

### Suscripciones (`/api/subscriptions`)
| Método | Endpoint | Descripción | Acceso |
| :--- | :--- | :--- | :--- |
| POST | `/` | Inicia una renovación simulada en estado `pending` | `client` |
| POST | `/confirm-payment` | Confirma o rechaza la renovación simulada | `client` |
| GET | `/me` | Consulta la suscripción y los días restantes | `client` |
| PATCH | `/cancel` | Cancela una renovación pendiente | `client` |
| GET | `/` | Lista suscripciones con filtros de estado y plan | `admin` |
| POST | `/verify-expirations` | Marca suscripciones vencidas como expiradas | `admin` |
