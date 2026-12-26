import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import Pilot from './features/pilot/Pilot';
import './index.css';
import { LessonProvider } from './hooks/LessonContext';
import { UserProvider } from './hooks/useUserProfile';
import { TranslationProvider } from './hooks/useTranslation';

const isPilot = window.location.pathname === '/pilot';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <UserProvider>
      <TranslationProvider>
        <LessonProvider>
          {isPilot ? <Pilot /> : <App />}
        </LessonProvider>
      </TranslationProvider>
    </UserProvider>
  </StrictMode>,
);