// Shared express-validator rules for user fields (sign-up, login, profile and admin user forms).
// isString() first rejects objects such as { "$gt": "" } (NoSQL injection).
const { body } = require('express-validator');

exports.emailRule = (field = 'email') => body(field)
  .isString().withMessage('Email is required').bail()
  .trim().toLowerCase()
  .isEmail().withMessage('Enter a valid email address')
  .isLength({ max: 254 }).withMessage('Email is too long');

exports.nameRule = (field = 'name') => body(field)
  .isString().withMessage('Name is required').bail()
  .trim()
  .isLength({ min: 2, max: 80 }).withMessage('Name must be 2 to 80 characters');

exports.passwordRule = (field = 'password') => body(field)
  .isString().withMessage('Password is required').bail()
  .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
  // bcrypt only uses the first 72 bytes, so longer passwords are rejected rather than silently cut.
  .isByteLength({ max: 72 }).withMessage('Password must be at most 72 characters')
  .matches(/[A-Za-z]/).withMessage('Password must contain a letter')
  .matches(/\d/).withMessage('Password must contain a number');

exports.departmentRule = (field = 'department') => body(field)
  .optional({ values: 'null' })
  .isString().withMessage('Department must be text').bail()
  .trim()
  .isLength({ max: 80 }).withMessage('Department must be at most 80 characters');
