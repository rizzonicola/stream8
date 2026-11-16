import { useCallback, useRef, useState } from 'react';
import { Container, Box, Button, Stack, Alert, Snackbar } from '@mui/material';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import MediaCard from '../components/MediaCard';
import PageHeader from '../components/ui/PageHeader';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import EmptyState from '../components/ui/EmptyState';
import { useHistory } from '../context/HistoryContext';
import { readJsonFile } from '../utils/customConfigParser';
import { t } from '../i18n';

function historyMeta(lang, entry) {
  return [
    entry.year,
    entry.viaService ? `${t(lang, 'history_via')} ${entry.viaService}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

export default function HistoryPage({ lang, onOpenDetail, onOpenSearch, onPrefetch }) {
  const { history, removeEntry, restoreEntries, clearHistory, exportHistory, importHistory } =
    useHistory();
  const [confirmClear, setConfirmClear] = useState(false);
  const [message, setMessage] = useState(null);
  const [removed, setRemoved] = useState([]);
  const fileInputRef = useRef(null);

  // Un solo handler stabile condiviso da tutte le card, invece di una
  // chiusura per ogni voce della cronologia ricreata ad ogni render
  // (la cronologia può contenere fino a 100 elementi).
  const handleRemove = useCallback(
    (item) => {
      const entries = removeEntry(item._key);
      if (entries.length > 0) setRemoved(entries);
    },
    [removeEntry]
  );

  const handleUndo = useCallback(() => {
    restoreEntries(removed);
    setRemoved([]);
  }, [restoreEntries, removed]);

  const handleImport = async (file) => {
    if (!file) return;
    try {
      const text = await readJsonFile(file);
      importHistory(text);
      setMessage({ type: 'success', text: t(lang, 'history_import_success') });
    } catch (e) {
      setMessage({
        type: 'error',
        text: e.message || t(lang, 'history_import_error'),
      });
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 3, sm: 4 }, pb: { xs: 8, sm: 10 } }}>
      <PageHeader
        title={t(lang, 'history_title')}
        subtitle={t(lang, 'history_subtitle')}
        action={
          <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
            <Button
              color="error"
              startIcon={<DeleteOutlineRoundedIcon />}
              onClick={() => setConfirmClear(true)}
              disabled={history.length === 0}
              size="small">
              {t(lang, 'settings_history_clear')}
            </Button>
            <Button
              startIcon={<DownloadRoundedIcon />}
              onClick={exportHistory}
              disabled={history.length === 0}
              size="small">
              {t(lang, 'settings_history_export')}
            </Button>
            <Button
              startIcon={<UploadFileIcon />}
              onClick={() => fileInputRef.current?.click()}
              size="small">
              {t(lang, 'settings_history_import')}
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              hidden
              onChange={(e) => {
                handleImport(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </Stack>
        }
      />

      {message && (
        <Alert severity={message.type} sx={{ mb: 2.5 }} onClose={() => setMessage(null)}>
          {message.text}
        </Alert>
      )}

      {history.length === 0 ? (
        <EmptyState
          icon={<SearchRoundedIcon />}
          title={t(lang, 'empty_history')}
          body={t(lang, 'empty_history_body')}
          action={
            <Button variant="contained" onClick={onOpenSearch}>
              {t(lang, 'search')}
            </Button>
          }
        />
      ) : (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
            gap: { xs: 2, sm: 2.5 },
          }}>
          {history.map((entry) => (
            <Box
              key={entry._key}
              sx={{ contentVisibility: 'auto', containIntrinsicSize: '0 300px' }}>
              <MediaCard
                item={entry}
                fullWidth
                onSelect={onOpenDetail}
                onRemove={handleRemove}
                removeLabel={t(lang, 'history_remove')}
                onPrefetch={onPrefetch}
                secondaryText={historyMeta(lang, entry)}
              />
            </Box>
          ))}
        </Box>
      )}

      <ConfirmDialog
        open={confirmClear}
        title={t(lang, 'settings_history_clear')}
        body={t(lang, 'confirm_clear_history')}
        confirmLabel={t(lang, 'remove')}
        cancelLabel={t(lang, 'cancel')}
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          clearHistory();
          setConfirmClear(false);
        }}
      />

      <Snackbar
        open={removed.length > 0}
        autoHideDuration={6000}
        onClose={() => setRemoved([])}
        message={t(lang, 'history_removed')}
        action={
          <Button color="inherit" size="small" onClick={handleUndo}>
            {t(lang, 'undo')}
          </Button>
        }
      />
    </Container>
  );
}
