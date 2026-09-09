# Portfolio content

`portfolio.json` is the only runtime source for profile details, project cards,
case studies, links, and interface copy.

Profile facts and project evidence come only from Victor's public LinkedIn
profile, its professional sections, and his authored project posts. Private
LinkedIn areas such as messages, analytics, recruiter settings, and contact
email are excluded. The application validates the file before exposing it; an
incomplete file renders a neutral empty state.

Each project supplies LinkedIn-backed facts to OpenRouter and the data used to
render its card and case-study dialog. The model selects card IDs; the server
ignores IDs that do not exist in this file. Tool descriptions and model-writing
instructions also live in `portfolio.json`, so model-facing authored text can
be reviewed in one place.
