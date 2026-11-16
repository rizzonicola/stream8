import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FOCUS_ALPHA, buildPalette } from '../src/themePalette.js';

const themes = {
  light: { palette: buildPalette('light') },
  dark: { palette: buildPalette('dark') },
  amoled: { palette: buildPalette('amoled') },
};

function parseColor(value) {
  if (value.startsWith('#')) {
    const [r, g, b] = value
      .slice(1)
      .match(/../g)
      .map((part) => Number.parseInt(part, 16));
    return { r, g, b, a: 1 };
  }
  const match = value.match(/rgba?\(([^)]+)\)/);
  if (!match) throw new Error(`Colore non supportato: ${value}`);
  const [r, g, b, a = 1] = match[1].split(',').map((part) => Number(part.trim()));
  return { r, g, b, a };
}

function composite(foreground, background) {
  const fg = parseColor(foreground);
  const bg = parseColor(background);
  return {
    r: Math.round(fg.r * fg.a + bg.r * (1 - fg.a)),
    g: Math.round(fg.g * fg.a + bg.g * (1 - fg.a)),
    b: Math.round(fg.b * fg.a + bg.b * (1 - fg.a)),
    a: 1,
  };
}

function luminance(color) {
  const value = typeof color === 'string' ? parseColor(color) : color;
  const channels = [value.r, value.g, value.b].map((channel) => {
    const normalized = channel / 255;
    return normalized <= 0.03928
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(a, b) {
  const first = luminance(a);
  const second = luminance(b);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

function rgbToHex(color) {
  return `#${[color.r, color.g, color.b]
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')}`;
}

test('i temi chiari e scuri mantengono il contrasto AA su testo e pulsanti primari', () => {
  for (const [mode, theme] of Object.entries(themes)) {
    const { primary, background, warning } = theme.palette;
    assert.ok(
      contrast(primary.contrastText, primary.main) >= 4.5,
      `${mode}: testo del pulsante primario sotto 4.5:1`
    );
    assert.ok(
      contrast(primary.main, background.default) >= 4.5,
      `${mode}: primary.main sul background sotto 4.5:1`
    );
    assert.ok(
      contrast(primary.main, background.paper) >= 4.5,
      `${mode}: primary.main sul paper sotto 4.5:1`
    );
    assert.ok(
      contrast(warning.main, background.default) >= 4.5,
      `${mode}: warning.main sul background sotto 4.5:1`
    );
  }
});

test('il focus ring supera 3:1 sulle superfici di ogni tema', () => {
  for (const [mode, theme] of Object.entries(themes)) {
    const { primary, background } = theme.palette;
    const alpha = mode === 'light' ? FOCUS_ALPHA.light : FOCUS_ALPHA.dark;
    const ring = rgbToHex(composite(`rgba(${parseColor(primary.main).r}, ${parseColor(primary.main).g}, ${parseColor(primary.main).b}, ${alpha})`, background.default));
    assert.ok(
      contrast(ring, background.default) >= 3,
      `${mode}: focus ring sul background sotto 3:1`
    );
    assert.ok(
      contrast(ring, background.paper) >= 3,
      `${mode}: focus ring sul paper sotto 3:1`
    );
  }
});

test('il testo primario resta leggibile sulle superfici selezionate chiare', () => {
  const { primary, action, background } = themes.light.palette;
  const selected = rgbToHex(composite(action.selected, background.default));
  assert.ok(contrast(primary.main, selected) >= 4.5, 'primary sul tint selezionato sotto 4.5:1');
});
