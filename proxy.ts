import NextAuth from 'next-auth';
import { authConfig } from './auth.config';

export const proxy = NextAuth(authConfig).auth;

export const config = {
  // Aplicar proxy de autenticación y protección a todas las rutas excepto recursos estáticos, SEO y APIs
  matcher: ['/((?!api|_next/static|_next/image|sitemap\\.xml|robots\\.txt|.*\\.(?:png|jpg|jpeg|webp|gif|svg|ico|html|txt|xml)$).*)'],
};
