import { MenuItem, TextField } from '@mui/material';
import { SUPPORTED_LANGS, t } from '../../i18n';

/**
 * Selettore lingua condiviso da Impostazioni e dai dialog di primo avvio:
 * la lingua deve essere scegliibile prima del consenso e dell'onboarding,
 * non solo dopo.
 */
export default function LanguageSelect({ lang, value, onChange, sx }) {
  return (
    <TextField
      select
      size="small"
      label={t(lang, 'settings_language')}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      sx={sx}>
      <MenuItem value="auto">{t(lang, 'lang_auto')}</MenuItem>
      {SUPPORTED_LANGS.map((code) => (
        <MenuItem key={code} value={code}>
          {t(lang, `lang_${code}`)}
        </MenuItem>
      ))}
    </TextField>
  );
}
