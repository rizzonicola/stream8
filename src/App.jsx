import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ThemeProvider, CssBaseline, Box, CircularProgress, Collapse, Alert, Container, Typography } from '@mui/material';
import { SettingsProvider, useSettings } from './context/SettingsContext';
import { HistoryProvider } from './context/HistoryContext';
import { ConsentProvider, useConsent } from './context/ConsentContext';
import { themes, resolveThemeMode } from './theme';
import { resolveLang, t } from './i18n';
import OnboardingDialog from './components/OnboardingDialog';
import ConsentDialog from './components/ConsentDialog';
import ImportSettingsDialog from './components/ImportSettingsDialog';
import NavBar from './components/NavBar';
import {
  useRouter,
  detailPath,
  parseDetailPath,
  pathToView,
  viewToRoute,
  VIEWS,
  ROUTES,
} from './utils/router';
import { decodeSettingsPayload } from './utils/shareSettings';
import { useOnlineStatus } from './utils/useOnlineStatus';

// Le pagine sono caricate on-demand (code-splitting): la Home resta
// immediata, le altre schermate vengono scaricate solo quando servono.
const HomePage = lazy(() => import('./pages/HomePage'));
const DetailPage = lazy(() => import('./pages/DetailPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const InfoPage = lazy(() => import('./pages/InfoPage'));
const HistoryPage = lazy(() => import('./pages/HistoryPage'));
const SearchPage = lazy(() => import('./pages/SearchPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

function PageLoader() {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}>
      <CircularProgress />
    </Box>
  );
}

function AppShell() {
  const { settings, completeOnboarding, importSettings, setLanguage } = useSettings();
  const { hasDecided, setHistoryConsent } = useConsent();
  const { path, navigate, replace, state } = useRouter();
  const isOnline = useOnlineStatus();

  // ---- Importazione impostazioni da link condiviso (vedi utils/shareSettings.js) ----
  // Un link con path `/import-settings?data=...` deve mostrare un avviso di
  // conferma PRIMA di qualunque altra cosa (anche prima del consenso privacy
  // per un utente nuovo): l'utente deve sapere cosa sta per succedere prima
  // di prendere qualsiasi altra decisione nell'app. Solo dopo la conferma, e
  // solo dopo che il consenso privacy è stato dato (subito se già dato in
  // passato, altrimenti tramite il normale ConsentDialog), le impostazioni
  // importate vengono davvero applicate.
  const [importPayload, setImportPayload] = useState(null); // impostazioni decodificate, in attesa di essere applicate
  const [importDialogOpen, setImportDialogOpen] = useState(false); // dialog di conferma "sei sicuro?"
  const importHandledRef = useRef(false);

  useEffect(() => {
    if (importHandledRef.current) return;
    if (!path.startsWith(ROUTES.IMPORT_SETTINGS)) return;
    importHandledRef.current = true;
    const search = path.split('?')[1] || '';
    const payload = decodeSettingsPayload(new URLSearchParams(search).get('data'));
    if (payload) {
      setImportPayload(payload);
      setImportDialogOpen(true);
    } else {
      console.error('[Stream8 Settings] link di importazione mancante o corrotto, ignorato.');
    }
    // Ripulisce subito l'URL (il payload resta comunque in memoria nello
    // stato React): evita che un refresh della pagina ridichieda
    // l'importazione, e non lascia i dati delle impostazioni nella barra
    // degli indirizzi/cronologia del browser più del necessario.
    replace(ROUTES.HOME);
  }, [path, replace]);

  // Applica le impostazioni importate non appena sono soddisfatte entrambe
  // le condizioni: dialog di conferma già chiuso (utente ha detto "sì") e
  // consenso privacy già deciso (dato ora o in passato).
  useEffect(() => {
    if (importPayload && !importDialogOpen && hasDecided) {
      importSettings(importPayload);
      setImportPayload(null);
    }
  }, [importPayload, importDialogOpen, hasDecided, importSettings]);

  const handleImportConfirm = useCallback(() => setImportDialogOpen(false), []);
  const handleImportDecline = useCallback(() => {
    setImportDialogOpen(false);
    setImportPayload(null);
  }, []);

  const lang = resolveLang(settings.language);
  const themeMode = resolveThemeMode(settings.theme);
  const activeTheme = themes[themeMode] || themes.dark;

  // Tiene sincronizzato il colore della barra di stato/indirizzo (e della
  // splash screen in modalità PWA installata) con lo sfondo del tema
  // effettivamente in uso, incluso AMOLED (nero puro).
  useEffect(() => {
    const meta = document.getElementById('theme-color-meta');
    if (meta) meta.setAttribute('content', activeTheme.palette.background.default);
  }, [activeTheme]);

  const detailParams = parseDetailPath(path);
  const pathname = path.split('?')[0].replace(/\/+$/, '') || ROUTES.HOME;
  const isSettings = pathname === ROUTES.SETTINGS;
  const isInfo = pathname === ROUTES.INFO;
  const isHistory = pathname === ROUTES.HISTORY;
  const isSearch = pathname === ROUTES.SEARCH;
  const isImportRoute = pathname === ROUTES.IMPORT_SETTINGS;

  // Le tab di contenuto (Home/Film/Serie/Anime) devono risultare selezionate
  // solo quando siamo davvero su una di quelle viste. Su Impostazioni, Info,
  // Cronologia e 404 nessuna tab deve restare attiva: altrimenti MUI
  // considera Home già selezionata e ignora il click che dovrebbe riportare
  // alla Home.
  const isHome = pathname === ROUTES.HOME;
  const isMovies = pathname === ROUTES.MOVIES;
  const isSeries = pathname === ROUTES.SERIES;
  const isAnime = pathname === ROUTES.ANIME;
  const isContentRoute = isHome || isMovies || isSeries || isAnime;
  const isKnownRoute =
    isContentRoute ||
    isSettings ||
    isInfo ||
    isHistory ||
    isSearch ||
    isImportRoute ||
    Boolean(detailParams);

  const view = isContentRoute ? pathToView(pathname) : VIEWS.HOME;
  const activeView = isContentRoute ? view : undefined;

  const pageTitle = detailParams
    ? state?.title || ''
    : isSettings
      ? t(lang, 'settings_title')
      : isInfo
        ? t(lang, 'info_title')
        : isHistory
          ? t(lang, 'history_title')
          : isSearch
            ? t(lang, 'search_title')
            : !isKnownRoute
              ? t(lang, 'notfound_title')
              : activeView === VIEWS.MOVIES
                ? t(lang, 'nav_movies')
                : activeView === VIEWS.SERIES
                  ? t(lang, 'nav_series')
                  : activeView === VIEWS.ANIME
                    ? t(lang, 'nav_anime')
                    : '';

  // La lingua del documento, il titolo della scheda e la meta description
  // seguono la SPA: senza questo, uno screen reader continua a leggere in
  // italiano anche dopo il cambio lingua e tutte le route condividono lo
  // stesso titolo/descrizione.
  useEffect(() => {
    document.documentElement.lang = lang;
    const appName = t(lang, 'appName');
    document.title = pageTitle ? `${pageTitle} — ${appName}` : t(lang, 'meta_title');
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', t(lang, 'meta_description'));
  }, [lang, pageTitle]);
  const activePage = isSettings
    ? 'settings'
    : isInfo
      ? 'info'
      : isHistory
        ? 'history'
        : isSearch
          ? 'search'
          : undefined;

  const openDetail = useCallback((item) => navigate(detailPath(item), item), [navigate]);
  const changeView = useCallback((v) => navigate(viewToRoute(v)), [navigate]);
  const openSettings = useCallback(() => navigate(ROUTES.SETTINGS), [navigate]);
  const openInfo = useCallback(() => navigate(ROUTES.INFO), [navigate]);
  const openHistory = useCallback(() => navigate(ROUTES.HISTORY), [navigate]);
  const goHome = useCallback(() => navigate(ROUTES.HOME), [navigate]);
  const openSearch = useCallback(() => navigate(ROUTES.SEARCH), [navigate]);
  const prefetchDetail = useCallback(() => {
    import('./pages/DetailPage').catch(() => {});
  }, []);
  // Un link condiviso apre il dettaglio come prima voce della cronologia del
  // browser: in quel caso "indietro" deve tornare alla Home dell'app, non
  // uscire dal sito.
  const goBack = useCallback(() => {
    if (window.history.state && window.history.length > 1) window.history.back();
    else navigate(ROUTES.HOME);
  }, [navigate]);

  // Scorciatoie da desktop: / e Ctrl/Cmd+K portano alla ricerca, tranne
  // quando il focus è già in un campo modificabile o c'è un dialog aperto
  // (altrimenti la route cambierebbe sotto al dialog).
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.defaultPrevented || event.altKey) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"]')) return;
      const isSearchShortcut =
        event.key === '/' ||
        ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k');
      if (!isSearchShortcut) return;
      event.preventDefault();
      openSearch();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [openSearch]);

  // Tiene stagione/episodio sincronizzati nell'URL mentre si è sulla pagina
  // di dettaglio (replaceState: non aggiunge voci alla cronologia del
  // browser per ogni cambio, aggiorna solo quella corrente).
  const updateDetailUrl = useCallback(
    (season, episode) => {
      if (!detailParams) return;
      const base = `/title/${detailParams.mediaType}/${detailParams.id}`;
      const qs = new URLSearchParams();
      if (season != null) qs.set('s', season);
      if (episode != null) qs.set('e', episode);
      const query = qs.toString();
      // Passa lo state corrente (letto al momento della chiamata, non
      // catturato in chiusura) invece di lasciarlo implicitamente a null:
      // altrimenti ogni cambio di stagione/episodio cancellerebbe il seed
      // usato per l'anteprima istantanea di titolo/poster.
      replace(query ? `${base}?${query}` : base, window.history.state);
    },
    // Dipende solo dall'identità del titolo (non dall'intero oggetto
    // detailParams, che include season/episode e cambierebbe riferimento
    // ad ogni loro variazione, causando un giro a vuoto in più).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [replace, detailParams?.mediaType, detailParams?.id]
  );

  const content = useMemo(() => {
    if (detailParams) {
      return (
        <DetailPage
          key={`${detailParams.mediaType}-${detailParams.id}`}
          lang={lang}
          params={detailParams}
          seed={state && state.id === detailParams.id ? state : null}
          onBack={goBack}
          onOpenSettings={openSettings}
          onSeasonEpisodeChange={updateDetailUrl}
        />
      );
    }
    if (isSettings) return <SettingsPage lang={lang} />;
    if (isInfo) return <InfoPage lang={lang} />;
    if (isHistory)
      return <HistoryPage lang={lang} onOpenDetail={openDetail} onOpenSearch={openSearch} onPrefetch={prefetchDetail} />;
    if (isSearch)
      return (
        <SearchPage
          lang={lang}
          path={path}
          replace={replace}
          onOpenDetail={openDetail}
          onPrefetch={prefetchDetail}
        />
      );
    if (!isKnownRoute) return <NotFoundPage lang={lang} onGoHome={goHome} />;
    return (
      <HomePage
        lang={lang}
        view={view}
        onOpenDetail={openDetail}
        onPrefetch={prefetchDetail}
      />
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, lang]);

  const showNavBar = !detailParams;

  return (
    <ThemeProvider theme={activeTheme}>
      <CssBaseline />

      <ImportSettingsDialog
        open={importDialogOpen}
        lang={lang}
        onConfirm={handleImportConfirm}
        onDecline={handleImportDecline}
      />

      <ConsentDialog
        open={!hasDecided && !importDialogOpen}
        lang={lang}
        language={settings.language}
        onLanguageChange={setLanguage}
        onChoose={(acceptHistory) => setHistoryConsent(acceptHistory)}
      />

      {hasDecided && !importDialogOpen && !importPayload && (
        <OnboardingDialog
          open={!settings.onboardingComplete}
          lang={lang}
          language={settings.language}
          onLanguageChange={setLanguage}
          onComplete={(selectedMainstream, customServices) =>
            completeOnboarding(selectedMainstream, customServices)
          }
        />
      )}

      {hasDecided && settings.onboardingComplete && !importDialogOpen && !importPayload && (
        <>
          <Box
            component="a"
            href="#main"
            sx={{
              position: 'fixed',
              top: 'calc(env(safe-area-inset-top, 0px) + 8px)',
              left: 8,
              zIndex: (theme) => theme.zIndex.modal + 1,
              // Nascosto alla vista ma ancora focusabile: niente transform,
              // che su alcune WebView lasciava una striscia visibile in alto.
              width: '1px',
              height: '1px',
              p: 0,
              border: 0,
              overflow: 'hidden',
              clip: 'rect(0 0 0 0)',
              clipPath: 'inset(50%)',
              whiteSpace: 'nowrap',
              '&:focus-visible': {
                width: 'auto',
                height: 'auto',
                overflow: 'visible',
                clip: 'auto',
                clipPath: 'none',
                bgcolor: 'background.paper',
                color: 'text.primary',
                px: 2,
                py: 1,
                borderRadius: 2,
                border: '1px solid',
                borderColor: 'divider',
                textDecoration: 'none',
                fontWeight: 700,
                fontSize: '0.875rem',
              },
            }}>
            {t(lang, 'a11y_skip_to_content')}
          </Box>

          <Collapse in={!isOnline}>
            <Alert severity="warning" square sx={{ borderRadius: 0 }}>
              {t(lang, 'offline_banner')}
            </Alert>
          </Collapse>

          {showNavBar && (
            <NavBar
              lang={lang}
              activeView={activeView}
              activePage={activePage}
              onChangeView={changeView}
              onOpenSettings={openSettings}
              onOpenInfo={openInfo}
              onOpenHistory={openHistory}
              onOpenSearch={openSearch}
            />
          )}

          <Box component="main" id="main" tabIndex={-1} sx={{ outline: 'none' }}>
            <Suspense fallback={<PageLoader />}>{content}</Suspense>

            {isContentRoute && (
              <Container maxWidth="lg" sx={{ pb: 4, pt: 1 }}>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: 'block', textAlign: 'center' }}>
                  {t(lang, 'footer_local_first')}
                </Typography>
              </Container>
            )}
          </Box>
        </>
      )}
    </ThemeProvider>
  );
}

export default function App() {
  return (
    <ConsentProvider>
      <SettingsProvider>
        <HistoryProvider>
          <AppShell />
        </HistoryProvider>
      </SettingsProvider>
    </ConsentProvider>
  );
}
