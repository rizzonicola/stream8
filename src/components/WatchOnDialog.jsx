import { memo, useEffect, useRef, useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  List,
  ListItemButton,
  ListItemAvatar,
  ListItemText,
  Avatar,
  CircularProgress,
  Box,
  IconButton,
  Badge,
  Button,
  Typography,
  Alert,
  Link,
} from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import ErrorRoundedIcon from '@mui/icons-material/ErrorRounded';
import { MAINSTREAM_SERVICES, MAINSTREAM_TMDB_PROVIDER_NAMES } from '../utils/streamingServices';
import { fetchWatchProviders, fetchDetails } from '../api/tmdb';
import { searchAnilistMedia, resolveAnilistForSeason } from '../api/anilist';
import { pickPatternForItem, patternNeedsAnilist } from '../utils/customConfigParser';
import { isSafeHttpUrl, isSafeUrlTemplate } from '../utils/urlSafety';
import { CARD_RADIUS } from '../theme';
import { t } from '../i18n';

// Piccola funzione pura (non dipende dallo stato del componente): tenerla
// fuori evita di ricrearla ad ogni render.
function renderAvatar(svc, isUnavailable, isResolving, bgColor) {
  if (isResolving) {
    return (
      <Avatar sx={{ bgcolor: 'action.disabledBackground' }}>
        <CircularProgress size={18} />
      </Avatar>
    );
  }
  const avatar = (
    <Avatar sx={{ bgcolor: isUnavailable ? 'error.main' : bgColor, fontSize: 13 }}>
      {svc.name[0]}
    </Avatar>
  );
  if (!isUnavailable) return avatar;
  return (
    <Badge
      overlap="circular"
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      badgeContent={<ErrorRoundedIcon sx={{ fontSize: 14, color: 'error.main' }} />}
    >
      {avatar}
    </Badge>
  );
}

/**
 * WatchOnDialog
 * -------------
 * Mostra i servizi attivi dell'utente.
 *  - Servizi mainstream: la disponibilità (TMDb /watch/providers) è già
 *    nota da un'unica chiamata fatta all'apertura del dialog, quindi le
 *    icone dei servizi NON disponibili appaiono subito rosse, senza dover
 *    cliccarle per scoprirlo. Se disponibile, il click usa il link "watch"
 *    di TMDb (JustWatch) per quella regione quando presente — il modo più
 *    vicino a un deep-link reale che una API pubblica di metadata possa
 *    offrire. Nessuna chiamata TMDb viene fatta se l'utente non ha
 *    selezionato alcun servizio mainstream.
 *  - Servizi custom: se il pattern richiede {anilist_id}/{mal_id}, l'ID
 *    viene risolto al volo tramite l'API pubblica di AniList solo al
 *    click (mai in anticipo). Se la risoluzione fallisce, la stessa icona
 *    rossa segnala il problema.
 *    Per le serie anime (item.mediaType === 'anime') la risoluzione segue
 *    l'intera catena di sequel di AniList e somma progressivamente gli
 *    episodi per individuare la stagione/parte AniList corretta anche
 *    quando TMDb accorpa più "parti" (split-cour, es. stagioni divise in
 *    due su AniList) sotto un'unica stagione — vedi resolveAnilistForSeason
 *    in api/anilist.js. Per film e serie non-anime resta la semplice
 *    ricerca per titolo/anno. In entrambi i casi, se la ricerca con il
 *    titolo nella lingua dell'app non trova nulla, si ritenta una volta
 *    con il titolo inglese di TMDb (spesso più vicino a come AniList
 *    indicizza il titolo) prima di arrendersi.
 */
function WatchOnDialog({
  open,
  onClose,
  lang,
  item,
  settings,
  onConfirmWatch,
  onOpenSettings,
  lastServiceName,
  seasons,
  season,
  episode,
  seasonYear,
}) {
  const [providerData, setProviderData] = useState({ names: [], link: null });
  const [loading, setLoading] = useState(true);
  const [providerError, setProviderError] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  // Usato solo per i servizi custom: la loro disponibilità non è nota in
  // anticipo (dipende da una risoluzione AniList fatta al click).
  const [customUnavailableIds, setCustomUnavailableIds] = useState(() => new Set());
  const [resolvingId, setResolvingId] = useState(null);
  // Rispecchia sempre `open` in modo sincrono, leggibile dentro la
  // continuazione asincrona di handlePickCustom qui sotto: senza, se
  // l'utente chiude il dialog mentre la risoluzione AniList è ancora in
  // volo, al termine si aprirebbe comunque il link (e si registrerebbe una
  // voce in cronologia) come se l'utente avesse confermato una scelta che
  // in realtà aveva già annullato chiudendo il dialog.
  const openRef = useRef(open);
  openRef.current = open;

  const mainstreamActive = MAINSTREAM_SERVICES.filter((s) =>
    settings.selectedMainstream.includes(s.id)
  );
  const customActive = settings.customServices;

  useEffect(() => {
    if (!open || !item) return;
    setCustomUnavailableIds(new Set());
    setProviderError(false);

    if (mainstreamActive.length === 0) {
      // Nessun servizio mainstream selezionato: nessuna chiamata TMDb da
      // fare, evitando una richiesta di rete completamente inutile.
      setProviderData({ names: [], link: null });
      setLoading(false);
      return;
    }

    setLoading(true);
    const tmdbType = item.mediaType === 'anime' ? 'tv' : item.mediaType;
    fetchWatchProviders(item.id, tmdbType)
      .then(setProviderData)
      .catch(() => setProviderError(true))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item, retryNonce]);

  if (!item) return null;

  const hasServices = mainstreamActive.length > 0 || customActive.length > 0;
  const episodeContext =
    item.mediaType !== 'movie' && season != null && episode != null
      ? `S${season} · E${episode}`
      : null;
  const context = [item.title, episodeContext].filter(Boolean).join(' · ');

  const isMainstreamAvailable = (svc) => {
    const names = MAINSTREAM_TMDB_PROVIDER_NAMES[svc.id] || [];
    return names.some((n) => providerData.names.includes(n));
  };

  const handlePickMainstream = (svc) => {
    if (!isMainstreamAvailable(svc)) return; // già segnalato in rosso, nessuna azione
    onConfirmWatch({ kind: 'mainstream', service: svc, item, watchLink: providerData.link });
  };

  const handlePickCustom = async (svc) => {
    const pattern = pickPatternForItem(svc.config || {}, item);
    // Difesa in profondità: la stessa validazione viene ripetuta al
    // momento dell'apertura, ma qui evitiamo già di avviare una scheda
    // vuota e una risoluzione AniList per una configurazione che non
    // potrebbe mai produrre un URL http(s) sicuro.
    if (
      typeof pattern !== 'string' ||
      !isSafeHttpUrl(svc.baseUrl) ||
      !isSafeUrlTemplate(pattern)
    ) {
      setCustomUnavailableIds((prev) => new Set(prev).add(svc.id));
      return;
    }
    if (!patternNeedsAnilist(pattern)) {
      // Nessuna risoluzione esterna necessaria: nessuna richiesta di rete
      // aggiuntiva, come deve essere quando questa funzione non serve.
      onConfirmWatch({ kind: 'custom', service: svc, item });
      return;
    }

    // Apre subito la scheda (siamo ancora dentro il click dell'utente):
    // dopo le attese di rete il browser la bloccherebbe come popup. La
    // destinazione viene impostata solo quando l'ID AniList è risolto.
    const pendingTab = window.open('', '_blank');
    if (pendingTab) pendingTab.opener = null;

    setResolvingId(svc.id);
    const year = item.year ? Number(item.year) : undefined;
    const tmdbType = item.mediaType === 'movie' ? 'movie' : 'tv';
    // Solo le serie anime hanno stagioni/split-cour da mappare tramite la
    // catena di sequel; per film (e l'improbabile caso di un servizio
    // custom con {anilist_id} su un titolo non-anime) la ricerca semplice
    // per titolo/anno resta sufficiente e più economica.
    const resolve = (title) =>
      item.mediaType === 'anime'
        ? resolveAnilistForSeason({ title, year, seasons, season, episode, seasonYear })
        : searchAnilistMedia(title, year);

    let anilist = await resolve(item.title);

    // TMDb restituisce item.title nella lingua dell'app (es. italiano),
    // che spesso non corrisponde al titolo/sinonimo con cui AniList indicizza
    // l'anime (di norma inglese/romaji). Se la prima ricerca fallisce e
    // l'app non è già in inglese, si ritenta UNA sola volta con il titolo
    // inglese di TMDb prima di segnalare il servizio come non disponibile:
    // resta comunque "on demand" (parte solo qui, solo se necessario).
    if (!anilist && lang !== 'en') {
      try {
        const enDetails = await fetchDetails(item.id, tmdbType, 'en-US');
        if (enDetails?.title && enDetails.title !== item.title) {
          anilist = await resolve(enDetails.title);
        }
      } catch (err) {
        console.warn('[Stream8 AniList] recupero titolo inglese TMDb fallito:', err);
      }
    }

    // L'utente potrebbe aver chiuso il dialog mentre la richiesta era in
    // volo: in tal caso non ha più senso aggiornare la UI del dialog né,
    // soprattutto, procedere ad aprire un link/registrare una voce in
    // cronologia come se fosse stata una scelta ancora valida.
    if (!openRef.current) {
      pendingTab?.close();
      return;
    }

    setResolvingId(null);

    if (!anilist) {
      pendingTab?.close();
      setCustomUnavailableIds((prev) => new Set(prev).add(svc.id));
      return;
    }
    onConfirmWatch({ kind: 'custom', service: svc, item, anilist, pendingTab });
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography component="span" variant="h6" sx={{ display: 'block', lineHeight: 1.35 }}>
            {t(lang, 'watch_on_dialog_title')}
          </Typography>
          {context && (
            <Typography
              component="p"
              variant="body2"
              color="text.secondary"
              sx={{ mt: 0.25, fontWeight: 400, lineHeight: 1.45 }}>
              {context}
            </Typography>
          )}
        </Box>
        <IconButton onClick={onClose} size="small" aria-label={t(lang, 'close')}>
          <CloseRoundedIcon fontSize="small" />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers sx={{ minHeight: 160 }}>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress size={28} />
          </Box>
        ) : !hasServices ? (
          <Box sx={{ py: 2, textAlign: 'center' }}>
            <Typography variant="subtitle1" component="p" sx={{ fontWeight: 600 }}>
              {t(lang, 'watch_on_setup_title')}
            </Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ mt: 0.5, mb: 2, mx: 'auto', maxWidth: 340, lineHeight: 1.6 }}>
              {t(lang, 'watch_on_setup_body')}
            </Typography>
            <Button
              variant="contained"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}>
              {t(lang, 'watch_on_setup_action')}
            </Button>
          </Box>
        ) : (
          <>
            {providerError && (
              <Alert
                severity="warning"
                sx={{ mb: 1.5 }}
                action={
                  <Button
                    color="inherit"
                    size="small"
                    onClick={() => setRetryNonce((value) => value + 1)}>
                    {t(lang, 'retry')}
                  </Button>
                }>
                {t(lang, 'watch_on_check_error')}
              </Alert>
            )}
            <List disablePadding>
              {mainstreamActive.map((svc) => {
                // Se la verifica TMDb è fallita non sappiamo se il servizio
                // è disponibile: la riga resta utilizzabile (ricerca per
                // titolo) e lo stato lo dice, invece di dichiarare "non
                // trovato" senza prove.
                const isUnavailable = !providerError && !isMainstreamAvailable(svc);
                const isLastUsed = Boolean(lastServiceName) && svc.name === lastServiceName;
                const status = [
                  isUnavailable
                    ? t(lang, 'watch_on_not_found')
                    : providerError
                    ? t(lang, 'watch_on_not_checked')
                    : t(lang, 'watch_on_available'),
                  isLastUsed ? t(lang, 'watch_on_last_used') : null,
                ]
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <ListItemButton
                    key={svc.id}
                    onClick={() => handlePickMainstream(svc)}
                    aria-disabled={isUnavailable || undefined}
                    autoFocus={isLastUsed && !isUnavailable}
                    sx={{
                      borderRadius: `${CARD_RADIUS}px`,
                      mb: 0.5,
                      opacity: isUnavailable ? 0.7 : 1,
                    }}>
                    <ListItemAvatar aria-hidden>
                      {renderAvatar(svc, isUnavailable, false, svc.color)}
                    </ListItemAvatar>
                    <ListItemText
                      primary={svc.name}
                      secondary={status}
                      secondaryTypographyProps={{
                        color: isUnavailable ? 'error.main' : 'text.secondary',
                      }}
                    />
                  </ListItemButton>
                );
              })}
              {customActive.map((svc) => {
                const isUnavailable = customUnavailableIds.has(svc.id);
                const isResolving = resolvingId === svc.id;
                const isLastUsed = Boolean(lastServiceName) && svc.name === lastServiceName;
                const status = [
                  isUnavailable ? t(lang, 'watch_on_not_found') : svc.baseUrl,
                  isLastUsed ? t(lang, 'watch_on_last_used') : null,
                ]
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <ListItemButton
                    key={svc.id}
                    onClick={() => handlePickCustom(svc)}
                    disabled={isResolving}
                    autoFocus={isLastUsed && !isUnavailable}
                    sx={{ borderRadius: `${CARD_RADIUS}px`, mb: 0.5 }}>
                    <ListItemAvatar aria-hidden>
                      {renderAvatar(svc, isUnavailable, isResolving, 'secondary.main')}
                    </ListItemAvatar>
                    <ListItemText
                      primary={svc.name}
                      secondary={status}
                      secondaryTypographyProps={isUnavailable ? { color: 'error.main' } : undefined}
                    />
                  </ListItemButton>
                );
              })}
            </List>
            {mainstreamActive.length > 0 && (
              <Typography
                variant="caption"
                color="text.secondary"
                component="p"
                sx={{ mt: 1.5, lineHeight: 1.6 }}>
                {t(lang, 'watch_on_mainstream_note')}
              </Typography>
            )}
          </>
        )}
        {!loading && mainstreamActive.length > 0 && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
            {t(lang, 'watch_on_justwatch_credit')}{' '}
            <Link href="https://www.justwatch.com" target="_blank" rel="noopener">
              JustWatch
            </Link>
          </Typography>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 2, py: 1.5 }}>
        <Button
          size="small"
          color="inherit"
          onClick={() => {
            onClose();
            onOpenSettings();
          }}>
          {t(lang, 'watch_on_manage')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default memo(WatchOnDialog);
