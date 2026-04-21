import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import App from './App';
import './styles/globals.css';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: '#0d1a2d',
            color: '#e8edf5',
            border: '1px solid #1e2d45',
            borderRadius: '12px',
            fontFamily: 'Plus Jakarta Sans, sans-serif',
          },
          success: { iconTheme: { primary: '#00e5a0', secondary: '#04080f' } },
          error: { iconTheme: { primary: '#ff4f7b', secondary: '#04080f' } },
        }}
      />
    </BrowserRouter>
  </React.StrictMode>
);
