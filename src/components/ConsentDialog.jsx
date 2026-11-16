import { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Typography,
  Button,
  Collapse,
  Box,
  Link,
  Stack,
} from '@mui/material';
import LanguageSelect from './ui/LanguageSelect';
import { CARD_RADIUS } from '../theme';
import { t } from '../i18n';

export default function ConsentDialog({ open, lang, language, onLanguageChange, onChoose }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <Dialog open={open} disableEscapeKeyDown fullWidth maxWidth="sm">
      <DialogTitle>{t(lang, 'consent_title')}</DialogTitle>
      <DialogContent dividers>
        <Stack direction="row" justifyContent="flex-end" sx={{ mb: 2 }}>
          <LanguageSelect
            lang={lang}
            value={language}
            onChange={onLanguageChange}
            sx={{ minWidth: 190 }}
          />
        </Stack>

        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          {t(lang, 'consent_body')}
        </Typography>

        <Typography variant="body2" sx={{ mb: 1.5, lineHeight: 1.6 }}>
          {t(lang, 'consent_consequence')}
        </Typography>

        <Link
          component="button"
          type="button"
          variant="body2"
          underline="hover"
          onClick={() => setExpanded((e) => !e)}
        >
          {expanded ? t(lang, 'consent_hide_info') : t(lang, 'consent_more_info')}
        </Link>

        <Collapse in={expanded}>
          <Box
            sx={{
              mt: 1.5,
              p: 2,
              borderRadius: `${CARD_RADIUS}px`,
              bgcolor: 'action.hover',
              whiteSpace: 'pre-line',
            }}
          >
            <Typography variant="body2" color="text.secondary">
              {t(lang, 'consent_details')}
            </Typography>
          </Box>
        </Collapse>
      </DialogContent>
      <DialogActions sx={{ p: 2, flexDirection: { xs: 'column', sm: 'row' }, gap: 1 }}>
        <Button
          variant="outlined"
          onClick={() => onChoose(false)}
          sx={{ width: { xs: '100%', sm: 'auto' }, flex: { sm: 1 } }}>
          {t(lang, 'consent_decline')}
        </Button>
        <Button
          variant="outlined"
          onClick={() => onChoose(true)}
          sx={{ width: { xs: '100%', sm: 'auto' }, flex: { sm: 1 } }}>
          {t(lang, 'consent_accept')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
