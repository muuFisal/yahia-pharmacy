import { AppProviders } from '@/app/providers';
import { AppRouter } from './app/routes';
import AppErrorBoundary from './components/layout/AppErrorBoundary';

function App() {
  return (
    <AppProviders>
      <AppErrorBoundary>
        <AppRouter />
      </AppErrorBoundary>
    </AppProviders>
  );
}

export default App;
