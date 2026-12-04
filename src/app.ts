import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'node:path';

// Importación de Rutas
import { authRouter } from './routes/auth.routes.js';
import { restaurantRouter } from './routes/restaurant.routes.js';
import { menuItemRouter } from './routes/menuItem.routes.js';
import { orderRouter } from './routes/order.routes.js';
import { adminRouter } from './routes/admin.routes.js';
import { subscriptionRouter } from './routes/subscription.routes.js';

// Importación de Middlewares de Error
import { errorHandler, notFound } from './middlewares/error.middleware.js';
import { isDatabaseReady } from './config/database.js';

export const app = express();
const publicDirectory = path.resolve(process.cwd(), 'public');
const pagesDirectory = path.join(publicDirectory, 'pages');

const sendPage = (fileName: string): express.RequestHandler => {
  return (_request, response) => {
    response.sendFile(path.join(pagesDirectory, fileName));
  };
};

// Middlewares Globales
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        'style-src': ["'self'", "'unsafe-inline'"],
        'script-src': ["'self'", "'unsafe-inline'"],
        'img-src': ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com']
      }
    }
  })
); // Seguridad en headers HTTP, permitiendo los recursos inline actuales
app.use(cors()); // Permite peticiones de otros dominios
app.use(express.json()); // Parsear el body de las peticiones a JSON
app.use(express.static(publicDirectory));

// Rutas de las vistas HTML
app.get('/', sendPage('landingPage.html'));
app.get(['/landing', '/landingPage.html'], sendPage('landingPage.html'));
app.get(['/home', '/home.html'], sendPage('home.html'));
app.get(['/login', '/login.html'], sendPage('login.html'));
app.get(['/registro', '/register', '/registro.html'], sendPage('login.html'));
app.get(['/menu', '/menu.html'], sendPage('restaurant-menu.html'));
app.get(['/restaurants', '/restaurant', '/restaurants.html', '/restaurant.html'], sendPage('restaurants.html'));
app.get(['/restaurant/:id', '/restaurants/:id'], (request, response) => {
  const restaurantId = Array.isArray(request.params.id)
    ? request.params.id[0]
    : request.params.id;
  response.redirect(`/restaurant-menu?id=${encodeURIComponent(restaurantId)}`);
});
app.get(['/restaurant-menu', '/restaurant-menu.html'], sendPage('restaurant-menu.html'));
app.get(['/items', '/item', '/item.html'], sendPage('restaurant-menu.html'));
app.get(['/item/:id', '/items/:id'], (request, response) => {
  const itemId = Array.isArray(request.params.id)
    ? request.params.id[0]
    : request.params.id;
  response.redirect(`/restaurant-menu?id=${encodeURIComponent(itemId)}`);
});
app.get(['/cart', '/carrito', '/carrito.html', '/menu-restaurante'], sendPage('restaurant-menu.html'));
app.get(['/mis-pedidos', '/my-orders', '/my-orders.html', '/orders', '/pedidos'], sendPage('my-orders.html'));
app.get(['/perfil', '/profile'], sendPage('home.html'));
app.get(['/notifications', '/notificaciones', '/client-notifications.html'], sendPage('client-notifications.html'));
app.get(['/restaurant-dashboard', '/dashboard', '/restaurant-dashboard.html'], sendPage('restaurant-dashboard.html'));
app.get(['/menu-management', '/menu-management.html'], sendPage('menu-management.html'));
app.get(['/analytics', '/analytics.html'], sendPage('analytics.html'));
app.get(['/subscription', '/subscription.html'], sendPage('subscription.html'));
app.get(['/admin/clients', '/admin-clients', '/admin-clients.html'], sendPage('admin-clients.html'));
app.get(['/admin/subscriptions', '/admin-subscriptions', '/admin-subscriptions.html'], sendPage('admin-subscriptions.html'));

// Endpoints de Health Checks
app.get('/health', (_req, res) => {
  const databaseReady = isDatabaseReady();
  res.status(databaseReady ? 200 : 503).json({
    status: databaseReady ? 'ok' : 'error',
    message: databaseReady
      ? 'Eatz API is running perfectly'
      : 'Eatz API is unavailable because MongoDB is disconnected',
    database: databaseReady ? 'connected' : 'disconnected'
  });
});

// Registro de Rutas
app.use('/api/auth', authRouter);
app.use('/api/restaurants', restaurantRouter);
app.use('/api/menu-items', menuItemRouter);
app.use('/api/orders', orderRouter);
app.use('/api/admin', adminRouter);
app.use('/api/subscriptions', subscriptionRouter);
// Manejo de Rutas Inexistentes y Errores Globales
app.use(notFound);
app.use(errorHandler);
