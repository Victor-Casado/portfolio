# Portfolio content

`portfolio.json` is the only runtime source for profile details, project cards,
case studies, links, prompts, and interface copy.

Add only information Victor supplies in conversation or checks into this file.
The current record came from a review of his LinkedIn profile. The application
validates the file before exposing it; an incomplete file renders a neutral
empty state.

Each project supplies facts to OpenRouter and the data used to render its card
and case-study dialog. The model selects card IDs; the server ignores IDs that
do not exist in this file.
