import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import './index.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <Analytics
      beforeSend={(event) => {
        const hashIdx = event.url.indexOf('#');
        return hashIdx >= 0 ? { ...event, url: event.url.slice(0, hashIdx) } : event;
      }}
    />
  </StrictMode>,
);
