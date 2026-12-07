import { useEffect, type ReactNode } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { ToastViewport } from '@/src/components/ui/Toast';
import { useAuthStore } from '@/src/store/useAuthStore';

/**
 * Props for root application providers.
 */
export interface AppProvidersProps {
  readonly children: ReactNode;
}

/**
 * Initializes global session restoration and wraps the application in BrowserRouter.
 */
export function AppProviders({ children }: AppProvidersProps) {
  const initialize = useAuthStore((state) => state.initialize);

  useEffect(() => {
    initialize();
  }, [initialize]);

  return (
    <BrowserRouter>
      {children}
      <ToastViewport />
    </BrowserRouter>
  );
}
