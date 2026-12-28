const AppError = require('../utils/AppError');

function validate({ body, params, query } = {}) {
  return (req, _res, next) => {
    const issues = [];

    if (params) {
      const result = params.safeParse(req.params);
      if (!result.success) {
        issues.push(...result.error.issues.map((i) => ({ location: 'params', field: i.path.join('.'), message: i.message })));
      } else {
        req.params = result.data;
      }
    }

    if (query) {
      const result = query.safeParse(req.query);
      if (!result.success) {
        issues.push(...result.error.issues.map((i) => ({ location: 'query', field: i.path.join('.'), message: i.message })));
      } else {
        req.query = result.data;
      }
    }

    if (body) {
      const result = body.safeParse(req.body);
      if (!result.success) {
        issues.push(...result.error.issues.map((i) => ({ location: 'body', field: i.path.join('.'), message: i.message })));
      } else {
        req.body = result.data;
      }
    }

    if (issues.length > 0) {
      return next(new AppError('Validation failed', 400, 'VALIDATION_ERROR', issues));
    }

    return next();
  };
}

module.exports = { validate };
