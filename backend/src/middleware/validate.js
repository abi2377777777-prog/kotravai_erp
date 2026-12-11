const { validationResult } = require('express-validator');
const { AppError } = require('../utils/errors');

function validateRequest(req, _res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    return next(
      new AppError(400, 'VALIDATION_ERROR', {
        errors: result.array().map((err) => ({
          field: err.path || err.param,
          message: err.msg,
          value: err.value,
        })),
      })
    );
  }
  return next();
}

module.exports = { validateRequest };
