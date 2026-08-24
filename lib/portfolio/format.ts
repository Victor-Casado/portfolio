export function formatProjectMeta(label: string, year?: string) {
  return year ? `${label} · ${year}` : label;
}
