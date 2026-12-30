import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { LiveAnnouncerProvider } from './components/a11y/LiveAnnouncer';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LiveAnnouncerProvider>
      <App />
    </LiveAnnouncerProvider>
  </React.StrictMode>
);
