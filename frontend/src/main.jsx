import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { Toaster } from 'react-hot-toast';
import store from './store/store.js';
import App from './App.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <App />
        <Toaster
          position="top-center"
          toastOptions={{
            style: { background: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--line-strong)', fontWeight: 500 },
            success: { iconTheme: { primary: 'var(--accent)', secondary: 'var(--on-accent)' } },
            error: { iconTheme: { primary: 'var(--danger)', secondary: 'var(--surface)' } }
          }}
        />
      </BrowserRouter>
    </Provider>
  </React.StrictMode>
);
