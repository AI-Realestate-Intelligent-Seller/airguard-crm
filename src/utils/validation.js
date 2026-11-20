export const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value).trim());

/** Run a { field: (value, all) => error|null } map; returns { field: error } for failures only. */
export const validate = (rules, values) =>
  Object.entries(rules).reduce((errors, [field, rule]) => {
    const error = rule(values[field], values);
    return error ? { ...errors, [field]: error } : errors;
  }, {});
