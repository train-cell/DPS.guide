import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import { IonApp } from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import { rythmise_pdf_worker } from '@dps/pipeline';
import { OdoiNavigisis } from './navigasi/odoi.js';
import { ParoxeApothekisis } from './apothiki/index.js';
import { AftomatosProgrammatismos } from './eidopoiiseis/aftomatos-programmatismos.js';
import { VaultGate } from './vault/vault-gate.js';

rythmise_pdf_worker('/pdf/pdf-extract.worker.mjs');
import '@ionic/react/css/core.css';
import '@ionic/react/css/normalize.css';
import '@ionic/react/css/structure.css';
import '@ionic/react/css/typography.css';
import '@ionic/react/css/padding.css';
import '@ionic/react/css/text-alignment.css';
import './design/tokens.css';
import './design/themata.css';
import './navigasi/navigasi.css';
import './koinima/koinima.css';

if (!Capacitor.isNativePlatform() && process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, { once: true });
}

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element #root not found in index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <VaultGate>
      <ParoxeApothekisis>
        <AftomatosProgrammatismos />
        <IonApp>
          <IonReactRouter>
            <OdoiNavigisis />
          </IonReactRouter>
        </IonApp>
      </ParoxeApothekisis>
    </VaultGate>
  </StrictMode>,
);
