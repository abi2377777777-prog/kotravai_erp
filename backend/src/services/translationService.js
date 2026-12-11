const axios = require('axios');
const env = require('../config/env');

const aiTranslateHttp = axios.create({
  baseURL: env.aiServiceUrl,
  timeout: Math.min(env.aiServiceTimeoutMs, 4000),
  proxy: false,
  headers: { 'Content-Type': 'application/json' },
});

const LOCAL_EN_TO_TA = {
  'clay pot': 'மண் பானை',
  'terracotta pot': 'சுடுமண் பானை',
  'water pot': 'குடிநீர் பானை',
  'clay lamp': 'மண் விளக்கு',
  'cotton saree': 'பருத்திப் புடவை',
  'silk saree': 'பட்டுப் புடவை',
  'handloom towel': 'கைத்தறித் துண்டு',
  'homemade pickle': 'வீட்டு ஊறுகாய்',
  'millet laddu': 'சிறுதானிய லட்டு',
  'wooden chair': 'மர நாற்காலி',
  'wooden toy': 'மரப் பொம்மை',
  'master potter': 'தலைமை குயவர்',
  'master weaver': 'தலைமை நெசவாளர்',
  'master carpenter': 'தலைமை தச்சர்',
  'river clay': 'நதி களிமண்',
  'alluvial clay': 'வண்டல் களிமண்',
  'cotton yarn': 'பருத்தி நூல்',
  'good quality': 'நல்ல தரம்',
};

const LOCAL_TA_TO_EN = Object.fromEntries(
  Object.entries(LOCAL_EN_TO_TA).map(([en, ta]) => [ta, en.replace(/\b\w/g, (c) => c.toUpperCase())])
);

function hasTamil(text = '') {
  return /[\u0B80-\u0BFF]/.test(text);
}

/**
 * Translates text between 'en' and 'ta' via the FastAPI AI microservice (/ai/translate),
 * falling back gracefully without blocking the user if the AI service is offline.
 */
async function translateText(text, sourceLang, targetLang) {
  const cleaned = String(text || '').trim();
  if (!cleaned) {
    return { translatedText: '', translationStatus: 'completed' };
  }
  if (sourceLang === targetLang) {
    return { translatedText: cleaned, translationStatus: 'completed' };
  }

  try {
    const res = await aiTranslateHttp.post('/ai/translate', {
      text: cleaned,
      sourceLang,
      targetLang,
    });
    if (res.data?.translatedText) {
      return {
        translatedText: res.data.translatedText,
        translationStatus: res.data.translationStatus || 'completed',
      };
    }
  } catch {
    // AI microservice unavailable -> try local dictionary fallback
  }

  const localHit =
    sourceLang === 'en' ? LOCAL_EN_TO_TA[cleaned.toLowerCase()] : LOCAL_TA_TO_EN[cleaned];
  if (localHit) {
    return { translatedText: localHit, translationStatus: 'completed' };
  }

  // Retain original value and mark translation pending rather than blocking user
  return { translatedText: cleaned, translationStatus: 'pending' };
}

/**
 * Resolves a { en, ta, translationStatus } object when the client submits
 * single-language input (or both fields).
 */
async function resolveBilingualPair({ enValue = '', taValue = '', singleValue = '', activeLang = 'en' }) {
  let en = String(enValue || '').trim();
  let ta = String(taValue || '').trim();
  const single = String(singleValue || '').trim();

  if (!en && !ta && single) {
    if (activeLang === 'ta' || hasTamil(single)) {
      ta = single;
    } else {
      en = single;
    }
  }

  if (en && ta) {
    return { en, ta, translationStatus: 'completed' };
  }

  if (en && !ta) {
    const { translatedText, translationStatus } = await translateText(en, 'en', 'ta');
    return { en, ta: translatedText, translationStatus };
  }

  if (ta && !en) {
    const { translatedText, translationStatus } = await translateText(ta, 'ta', 'en');
    return { en: translatedText, ta, translationStatus };
  }

  return { en: '', ta: '', translationStatus: 'completed' };
}

module.exports = {
  translateText,
  resolveBilingualPair,
  hasTamil,
};
