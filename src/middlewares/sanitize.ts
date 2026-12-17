import type { RequestHandler } from 'express';

/** Removes keys that start with "$" or contain "." so operators cannot be injected into Mongo queries. */
export function stripOperators(value: unknown): unknown {
  if (Array.isArray(value)) {
    value.forEach(stripOperators);
  } else if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    for (const key of Object.keys(obj)) {
      if (key.startsWith('$') || key.includes('.')) delete obj[key];
      else stripOperators(obj[key]);
    }
  }
  return value;
}

export const sanitizeInput: RequestHandler = (req, _res, next) => {
  stripOperators(req.body);
  stripOperators(req.query);
  stripOperators(req.params);
  next();
};
