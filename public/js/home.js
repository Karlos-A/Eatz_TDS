(function () {
  function init() {
    const e = window.eatz;
    const main = document.querySelector('.page-main');
    if (!main || !location.pathname.startsWith('/home')) return;
    main.classList.add('home-dashboard');

    const user = e.user;
    const name = typeof user?.name === 'string' ? user.name.trim() : '';
    const views = {
      user: {
        welcome: 'Bienvenido a Eatz',
        description: 'Explora restaurantes, revisa sus menús y mantén tus pedidos a la mano.',
        actionsTitle: '¿Qué se te antoja hoy?',
        guideKicker: 'Una experiencia sencilla',
        guideTitle: 'Tu próximo pedido, paso a paso',
        guideDescription: 'Descubre un restaurante, elige tus platillos y consulta el avance de tu pedido desde tu cuenta.',
        actions: [
          ['Explorar restaurantes', 'Encuentra opciones y revisa sus menús.', '/restaurants'],
          ['Mis pedidos', 'Consulta el estado de tus pedidos.', '/mis-pedidos'],
          ['Cómo funciona Eatz', 'Conoce los pasos para hacer un pedido.', '#homeGuideTitle']
        ],
        steps: [
          ['01', 'Descubre', 'Explora restaurantes disponibles y encuentra algo que te guste.'],
          ['02', 'Elige', 'Revisa el menú y agrega tus platillos favoritos al carrito.'],
          ['03', 'Da seguimiento', 'Consulta el estado de tus pedidos desde tu cuenta.']
        ]
      },
      client: {
        welcome: 'Tu restaurante, en un solo lugar',
        description: 'Administra tu menú, revisa los pedidos y mantén la información de tu negocio al día.',
        actionsTitle: 'Gestiona tu negocio',
        guideKicker: 'Herramientas para tu restaurante',
        guideTitle: 'Lo esencial, a un acceso de distancia',
        guideDescription: 'Usa los accesos rápidos para atender pedidos, actualizar tu oferta y revisar tu suscripción.',
        actions: [
          ['Panel del restaurante', 'Revisa y actualiza los pedidos recibidos.', '/restaurant-dashboard'],
          ['Administrar menú', 'Mantén tus platillos y precios al día.', '/menu-management'],
          ['Suscripción', 'Consulta el plan y su vigencia.', '/subscription']
        ],
        steps: [
          ['01', 'Revisa pedidos', 'Consulta las órdenes nuevas y actualiza su estado.'],
          ['02', 'Actualiza tu menú', 'Mantén la información de tus platillos vigente.'],
          ['03', 'Revisa tu cuenta', 'Consulta tu suscripción y los datos de tu negocio.']
        ]
      },
      admin: {
        welcome: 'Administra Eatz',
        description: 'Accede a las herramientas para gestionar clientes, suscripciones y actividad de la plataforma.',
        actionsTitle: 'Herramientas de administración',
        guideKicker: 'Control de la plataforma',
        guideTitle: 'Una vista clara de cada área',
        guideDescription: 'Usa los accesos para revisar cuentas, dar seguimiento a suscripciones y consultar reportes.',
        actions: [
          ['Administrar clientes', 'Consulta las cuentas de restaurantes.', '/admin/clients'],
          ['Suscripciones', 'Revisa planes y vigencias.', '/admin/subscriptions'],
          ['Guía de administración', 'Consulta los pasos principales desde este inicio.', '#homeGuideTitle']
        ],
        steps: [
          ['01', 'Gestiona clientes', 'Revisa y administra las cuentas registradas.'],
          ['02', 'Da seguimiento', 'Consulta suscripciones y estados vigentes.'],
          ['03', 'Consulta actividad', 'Usa los reportes para revisar el movimiento.']
        ]
      }
    };
    const view = views[user?.role] || views.user;

    const setText = (id, value) => {
      const element = e.$(id);
      if (element) element.textContent = value;
    };

    setText('homeTitle', name ? `¡Hola, ${name}!` : view.welcome);
    setText('homeDescription', view.description);
    setText('homeActionsTitle', view.actionsTitle);
    setText('homeGuideKicker', view.guideKicker);
    setText('homeGuideTitle', view.guideTitle);
    setText('homeGuideDescription', view.guideDescription);

    const actions = e.$('homeActions');
    if (actions && !actions.dataset.loaded) {
      view.actions.forEach(([label, description, href]) => {
        const link = document.createElement('a');
        link.href = href;
        const title = document.createElement('strong');
        title.textContent = label;
        const detail = document.createElement('span');
        detail.textContent = description;
        link.append(title, detail);
        actions.append(link);
      });
      actions.dataset.loaded = 'true';
    }

    const steps = e.$('homeSteps');
    if (steps) {
      view.steps.forEach(([number, title, description]) => {
        const article = document.createElement('article');
        article.className = 'home-step-card';
        const index = document.createElement('span');
        index.className = 'home-step-card__number';
        index.textContent = number;
        const heading = document.createElement('h3');
        heading.textContent = title;
        const detail = document.createElement('p');
        detail.textContent = description;
        article.append(index, heading, detail);
        steps.append(article);
      });
    }
  }
  document.addEventListener('DOMContentLoaded', init);
})();
