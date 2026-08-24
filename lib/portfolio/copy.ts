export function formatCopy(
  template: string,
  values: Record<string, string | number>,
) {
  return template.replace(/\{([a-zA-Z0-9]+)\}/g, (token, key: string) =>
    key in values ? String(values[key]) : token,
  );
}
