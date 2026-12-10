import {createRoot} from 'react-dom/client';
import {initPerformanceMonitor, registerServiceWorker} from '@/lib/performanceMonitor';
import App from './App.tsx';
import './index.css';

initPerformanceMonitor();
registerServiceWorker();

createRoot(document.getElementById('root')!).render(<App />);
