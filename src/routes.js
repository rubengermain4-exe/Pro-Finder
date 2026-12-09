// Table des routes. Les pages sont chargées à la demande (code splitting).
export const routes = [
  { path: '/', title: 'Accueil', load: () => import('./pages/home-premium.js') },
  { path: '/annuaire', title: 'Annuaire des professionnels', description: "Trouvez un plombier, électricien, frigoriste, mécanicien ou nounou au Gabon : recherchez par métier et par localité, puis contactez directement le professionnel.", load: () => import('./pages/directory.js') },
  { path: '/pro/:slug', title: 'Profil professionnel', load: () => import('./pages/profile.js') },
  { path: '/entreprise/:slug', title: 'Entreprise', load: () => import('./pages/profile.js') },
  { path: '/contact', title: 'Contact', description: "Une question, une suggestion ou un problème ? Écrivez à l'équipe Pro Finder, l'annuaire des professionnels du Gabon.", load: () => import('./pages/contact.js') },
  { path: '/mentions-legales', title: 'Mentions légales', description: "Mentions légales de Pro Finder, l'annuaire des professionnels du Gabon.", doc: 'mentions', load: () => import('./pages/legal.js') },
  { path: '/conditions-utilisation', title: "Conditions d'utilisation", description: "Conditions d'utilisation de Pro Finder, l'annuaire des professionnels du Gabon.", doc: 'cgu', load: () => import('./pages/legal.js') },
  { path: '/confidentialite', title: 'Politique de confidentialité', description: "Politique de confidentialité de Pro Finder : données collectées, usage et droits des utilisateurs.", doc: 'privacy', load: () => import('./pages/legal.js') },

  { path: '/connexion', title: 'Connexion', noindex: true, mode: 'login', load: () => import('./pages/auth.js') },
  { path: '/inscription', title: 'Inscription', description: "Créez votre compte Pro Finder : particulier pour contacter des professionnels, ou professionnel pour présenter vos services au Gabon.", mode: 'signup', load: () => import('./pages/auth.js') },
  { path: '/mot-de-passe-oublie', title: 'Mot de passe oublié', noindex: true, mode: 'forgot', load: () => import('./pages/auth.js') },
  { path: '/reinitialiser-mot-de-passe', title: 'Nouveau mot de passe', noindex: true, mode: 'reset', load: () => import('./pages/auth.js') },

  { path: '/messages/nouveau/:businessId', title: 'Nouveau message', noindex: true, guard: {}, load: () => import('./pages/messages.js') },
  { path: '/messages/:id?', title: 'Messagerie', noindex: true, guard: {}, load: () => import('./pages/messages.js') },
  { path: '/compte/:section?', title: 'Mon compte', noindex: true, guard: {}, load: () => import('./pages/account.js') },
  { path: '/espace-pro/:section?', title: 'Espace professionnel', noindex: true, guard: { roles: ['professionnel'] }, load: () => import('./pages/pro.js') },
  { path: '/admin/:section?', title: 'Administration', noindex: true, guard: { roles: ['admin'] }, load: () => import('./pages/admin.js') },
];
