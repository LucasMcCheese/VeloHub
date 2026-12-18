import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { installHostAdShield } from './utils/adShield.ts';
import { installDiagnosticsMonitor } from './utils/diagnostics.ts';
import './index.css';

installHostAdShield();
installDiagnosticsMonitor();

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
