// Palette pure, senza dipendenze da MUI: così il test di contrasto può
// importarle in Node puro e misurare esattamente i colori dei tre temi.
export const FOCUS_ALPHA = { light: 0.8, dark: 0.72 };

export function buildPalette(mode) {
  const isAmoled = mode === 'amoled';
  const isDarkFamily = mode === 'dark' || isAmoled;

  if (!isDarkFamily) {
    return {
      mode: 'light',
      primary: { main: '#0B6567', dark: '#084B4D', contrastText: '#FFFFFF' },
      secondary: { main: '#D97757' },
      error: { main: '#C4432D' },
      warning: { main: '#8A5A00' },
      success: { main: '#227A4E' },
      info: { main: '#1967A8' },
      background: { default: '#F7F5F1', paper: '#FFFFFF' },
      divider: 'rgba(11, 101, 103, 0.14)',
      text: { primary: '#161A19', secondary: '#5B6664' },
      action: {
        hover: 'rgba(22, 26, 25, 0.045)',
        selected: 'rgba(11, 101, 103, 0.10)',
        focus: 'rgba(11, 101, 103, 0.14)',
      },
    };
  }

  return {
    mode: 'dark',
    primary: { main: '#4FD1C5', dark: '#0F8B8D', contrastText: '#0A1211' },
    secondary: { main: '#8CE5DB' },
    error: { main: '#E2725B' },
    warning: { main: '#E0B15E' },
    success: { main: '#6FCF97' },
    info: { main: '#63B3ED' },
    background: {
      default: isAmoled ? '#000000' : '#14181A',
      paper: isAmoled ? '#0A0A0A' : '#1B211F',
    },
    divider: 'rgba(79, 209, 197, 0.16)',
    text: { primary: '#EAF3F1', secondary: '#9FB4B0' },
    action: {
      hover: 'rgba(234, 243, 241, 0.06)',
      selected: 'rgba(79, 209, 197, 0.12)',
      focus: 'rgba(79, 209, 197, 0.16)',
    },
  };
}
