import React from 'react';
import { detectSystemLang, resolveLang, t } from '../i18n';
import { STORAGE_KEYS } from '../utils/storageKeys';

function savedSettings() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.SETTINGS) || '{}');
  } catch {
    return {};
  }
}

function errorColors() {
  const theme = savedSettings().theme;
  if (theme === 'light') return { background: '#F7F5F2', color: '#1A1A1A' };
  if (theme === 'amoled') return { background: '#000000', color: '#F5F5F5' };
  return { background: '#14181A', color: '#F5F5F5' };
}

/**
 * Se la shell o un chunk on-demand non si caricano (deploy nuovo, rete
 * instabile, WebView ripresa dal background), React smonta l'app e la pagina
 * resta nera. Qui mostriamo un messaggio con "Riprova" invece del vuoto.
 */
export default class AppErrorBoundary extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error('[Stream8] errore non gestito', error, info);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const settings = savedSettings();
    const lang = settings.language ? resolveLang(settings.language) : detectSystemLang();
    const colors = errorColors();
    return (
      <div
        role="alert"
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          padding: 32,
          boxSizing: 'border-box',
          textAlign: 'center',
          background: colors.background,
          color: colors.color,
          fontFamily: '"Manrope", "Roboto Flex", system-ui, sans-serif',
        }}>
        <h1 style={{ margin: 0, fontSize: '1.5rem' }}>{t(lang, 'appName')}</h1>
        <p style={{ margin: 0, fontSize: '1rem' }}>{t(lang, 'load_error')}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{
            padding: '10px 18px',
            border: 0,
            borderRadius: 10,
            background: '#4FD1C5',
            color: '#0B1415',
            font: '700 0.875rem "Manrope", system-ui, sans-serif',
            cursor: 'pointer',
          }}>
          {t(lang, 'retry')}
        </button>
      </div>
    );
  }
}
