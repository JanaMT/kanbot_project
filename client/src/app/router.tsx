import { createBrowserRouter, Navigate } from 'react-router';
import { GuestRouteWrapper, ProtectedRouteWrapper } from './components/RouteWrappers';
import { RootLayout } from './components/RootLayout';
import { authRoutes } from '../features/auth/routes';
import { projectsRoutes } from '../features/projects/routes';
import { backlogRoutes } from '../features/backlog/routes';
import { boardRoutes } from '../features/board/routes';
import { sprintsRoutes } from '../features/sprints/routes';
import { lazyPage } from '../shared/lib/lazyPage';
import { landingRoutes } from '../features/landing/routes';

// Fallback route for 404 errors
const NotFoundPage = lazyPage(() => import('./components/NotFoundPage'), (m) => m.NotFoundPage);

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      {
        // Guests only: signed in users are sent on to /projects by GuestRoute.
        element: <GuestRouteWrapper />,
        children: [...landingRoutes, ...authRoutes],
      },
      {
        element: <ProtectedRouteWrapper />,
        children: [
          ...projectsRoutes,
          { path: '/projects/:projectId', element: <Navigate to="backlog" replace /> },
          ...backlogRoutes,
          ...boardRoutes,
          ...sprintsRoutes,
        ],
      },
      { path: '*', Component: NotFoundPage },
    ],
  },
]);
