import type { RouteObject } from 'react-router';
import { lazyPage } from '../../shared/lib/lazyPage';

// Lazy so the landing page (its CSS and animation code) never loads for signed in users.
const LandingPage = lazyPage(() => import('./LandingPage'), (m) => m.LandingPage);

/** Public landing page - rendered with GuestRoute wrapper, so signed in users go to /projects */
export const landingRoutes: RouteObject[] = [{ path: '/', Component: LandingPage }];
