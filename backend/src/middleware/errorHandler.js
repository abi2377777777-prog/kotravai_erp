const { sendError } = require('../utils/i18n');

function notFoundHandler(req, res) {
  return sendError(res, req, {
    statusCode: 404,
    messageCode: 'NOT_FOUND',
    details: { path: req.originalUrl },
  });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return sendError(res, req, {
      statusCode: 400,
      messageCode: 'VALIDATION_ERROR',
      details,
    });
  }

  if (err.code === 11000) {
    return sendError(res, req, {
      statusCode: 409,
      messageCode: 'EMAIL_ALREADY_EXISTS',
      details: { duplicateKey: err.keyValue },
      fallbackEn: 'Duplicate key violation.',
      fallbackTa: 'ஏற்கனவே உள்ள தரவு நகல்.',
    });
  }

  if (err.name === 'CastError') {
    return sendError(res, req, {
      statusCode: 400,
      messageCode: 'VALIDATION_ERROR',
      details: { field: err.path, value: err.value },
    });
  }

  const statusCode = err.statusCode || 500;
  const messageCode = err.messageCode || 'INTERNAL_ERROR';

  if (statusCode >= 500 && process.env.NODE_ENV !== 'test') {
    // eslint-disable-next-line no-console
    console.error('[KottravaiERP Error]', err);
  }

  return sendError(res, req, {
    statusCode,
    messageCode,
    details: err.details || null,
    fallbackEn: err.fallbackEn || err.message || '',
    fallbackTa: err.fallbackTa || '',
  });
}

module.exports = { notFoundHandler, errorHandler };
