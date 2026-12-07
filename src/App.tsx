import { AppProviders } from '@/src/app/providers/AppProviders';
import { AppRoutes } from '@/src/app/routes/AppRoutes';

/**
 * Root WORKSIM application component.
 */
export default function App() {
  return (
    <AppProviders>
      <AppRoutes />
    </AppProviders>
  );
}
