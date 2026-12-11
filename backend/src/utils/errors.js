class AppError extends Error {
  constructor(statusCode, messageCode, details = null, fallbackEn = '', fallbackTa = '') {
    super(fallbackEn || messageCode);
    this.statusCode = statusCode;
    this.messageCode = messageCode;
    this.details = details;
    this.fallbackEn = fallbackEn;
    this.fallbackTa = fallbackTa;
    this.isOperational = true;
  }
}

const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = { AppError, asyncHandler };
