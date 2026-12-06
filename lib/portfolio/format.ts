export function formatProjectMeta(label: string, year?: string) {
  // Non-breaking spaces keep "· 2025" from starting a line on its own.
  return year ? `${label}\u00a0·\u00a0${year}` : label;
}
