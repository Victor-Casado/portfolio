export function formatProjectMeta(label: string, year?: string) {
  // Non-breaking spaces keep "· 2025" from starting a line on its own.
  return year ? `${label}\u00a0·\u00a0${year}` : label;
}

/** Adds the US country code if the number has none, so it works from abroad. */
export function formatFullPhone(phone: string) {
  return phone && phone.replace(/^(?!\+)1?[\s.-]*/, "+1 ");
}

export function phoneHref(phone: string) {
  return `tel:${formatFullPhone(phone).replace(/[^\d+]/g, "")}`;
}
