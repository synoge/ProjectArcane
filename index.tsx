
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { ProjectProvider } from './context/ProjectContext';
import { TaskProvider } from './context/TaskContext';
import { SymbiontProvider } from './context/SymbiontContext';
import { AuthProvider } from './context/AuthContext';
import { TutorialProvider } from './context/TutorialContext';
import { ConfigProvider } from './context/ConfigContext';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <ConfigProvider>
      <AuthProvider>
        <TaskProvider>
          <ProjectProvider>
            <SymbiontProvider>
              <TutorialProvider>
                <App />
              </TutorialProvider>
            </SymbiontProvider>
          </ProjectProvider>
        </TaskProvider>
      </AuthProvider>
    </ConfigProvider>
  </React.StrictMode>
);
