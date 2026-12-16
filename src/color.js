// Hex and HSV, for the colour picker. h is 0–360; s and v are 0–1.
export const isHexColor = value => /^#[0-9a-f]{6}$/i.test(value);

// Accepts what people paste: with or without #, and the short #f0a form. Null when it isn't a colour.
export function parseHex(text) {
  const digits = text.trim().replace(/^#/, '').toLowerCase();
  const full = /^[0-9a-f]{3}$/.test(digits) ? [...digits].map(digit => digit + digit).join('') : digits;
  return isHexColor(`#${full}`) ? `#${full}` : null;
}

export function hexToHsv(hex) {
  const [r, g, b] = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const range = max - Math.min(r, g, b);
  let h = 0;
  if (range > 0) {
    if (max === r) h = ((g - b) / range + 6) % 6;
    else if (max === g) h = (b - r) / range + 2;
    else h = (r - g) / range + 4;
  }
  return { h: h * 60, s: max === 0 ? 0 : range / max, v: max };
}

export function hsvToHex({ h, s, v }) {
  const channel = n => {
    const k = (n + h / 60) % 6;
    const value = v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
    return Math.round(value * 255).toString(16).padStart(2, '0');
  };
  return `#${channel(5)}${channel(3)}${channel(1)}`;
}
