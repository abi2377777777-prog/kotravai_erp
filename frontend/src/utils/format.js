import confetti from 'canvas-confetti';

export function pickLangText(item, lang, enKey = 'nameEn', taKey = 'nameTa') {
  if (!item) return '';
  if (lang === 'ta') return item[taKey] || item[enKey] || '';
  return item[enKey] || item[taKey] || '';
}

export function formatCurrency(amount) {
  const num = Number(amount || 0);
  return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function celebrateSuccess() {
  try {
    confetti({
      particleCount: 70,
      spread: 65,
      origin: { y: 0.65 },
      colors: ['#C85A32', '#D99B16', '#2E6F40', '#37498A'],
    });
  } catch {
    // ignore if headless/canvas unavailable
  }
}
