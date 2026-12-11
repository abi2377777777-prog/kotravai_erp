const { resolveLanguage } = require('../utils/i18n');

function languageMiddleware(req, _res, next) {
  req.lang = resolveLanguage(req);
  next();
}

module.exports = { languageMiddleware };
