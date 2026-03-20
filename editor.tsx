import React from 'react';
import ReactDOM from 'react-dom/client';

// The Asset Editor component is now routed within the main application (App.tsx)
// and can no longer be run standalone. This file can be deleted.

const rootElement = document.getElementById('root');
if (rootElement) {
  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <div style={{ padding: '2rem', fontFamily: 'sans-serif', color: 'white', backgroundColor: 'black', height: '100vh', textAlign: 'center' }}>
        <h1 style={{ fontSize: '2rem', fontWeight: 'bold' }}>This page is obsolete.</h1>
        <p style={{ marginTop: '1rem', color: '#9ca3af' }}>
          The Asset Editor is now part of the main application and is accessible from the sidebar. Please run the main application from the index.html file.
        </p>
      </div>
    </React.StrictMode>
  );
}