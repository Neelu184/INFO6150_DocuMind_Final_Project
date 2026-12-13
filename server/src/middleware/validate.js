const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

module.exports = (req, _res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  next(new AppError('Validation failed', 400, result.array().map((e) => ({ field: e.path, message: e.msg }))));
};
