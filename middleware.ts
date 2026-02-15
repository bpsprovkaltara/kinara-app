/**
 * Next.js Middleware
 *
 * Runs on every request for authentication and authorization.
 */

export { authMiddleware as middleware, config } from './src/infrastructure/auth/middleware';
