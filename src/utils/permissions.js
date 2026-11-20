/** Helpers around the permission catalogue served by GET /meta. */

export const expandPermissions = (granted = [], modules = []) => {
  if (granted.includes('*')) return modules.flatMap((m) => m.actions.map((a) => `${m.key}:${a}`));
  return modules.flatMap((m) => m.actions.filter((a) => granted.includes(`${m.key}:${a}`) || granted.includes(`${m.key}:*`)).map((a) => `${m.key}:${a}`));
};

/** [{ module, label, actions: ['View', 'Edit'], full: bool }] for modules with at least one permission */
export const summarizePermissions = (granted = [], modules = [], actionLabels = {}) => {
  const expanded = new Set(expandPermissions(granted, modules));
  return modules
    .map((m) => {
      const actions = m.actions.filter((a) => expanded.has(`${m.key}:${a}`));
      return { module: m.key, label: m.label, actions: actions.map((a) => actionLabels[a] || a), full: actions.length === m.actions.length };
    })
    .filter((m) => m.actions.length);
};

/** Permissions gained and lost when moving from one role to another */
export const permissionDiff = (fromPerms = [], toPerms = [], modules = []) => {
  const before = new Set(expandPermissions(fromPerms, modules));
  const after = new Set(expandPermissions(toPerms, modules));
  return {
    gained: [...after].filter((p) => !before.has(p)),
    lost: [...before].filter((p) => !after.has(p)),
  };
};

export const permissionLabel = (permission, modules = [], actionLabels = {}) => {
  const [moduleKey, action] = permission.split(':');
  const mod = modules.find((m) => m.key === moduleKey);
  return `${actionLabels[action] || action} ${mod?.label?.toLowerCase() || moduleKey}`;
};
