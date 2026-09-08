const unavailableInformationPattern = /\b(?:current(?:ly)?\s+(?:employment|employer|job)|salary|compensation|remote (?:work )?(?:preference|availability)|accuracy (?:rate|score|metric)|revenue|(?:model|llm) (?:provider|vendor))\b/i;

export function asksForUnavailableInformation(message: string) {
  return unavailableInformationPattern.test(message);
}
