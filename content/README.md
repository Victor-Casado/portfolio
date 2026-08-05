# Portfolio content

`portfolio.json` is the only runtime source for profile details, project cards,
case studies, contact links, and suggested chat prompts.

The file intentionally starts empty. Add only information the portfolio owner
has supplied. The application validates the file before exposing it to the
public pages or the AI guide; an incomplete file renders a neutral empty state.

Each project record supplies both the facts available to OpenRouter and the
trusted data used to hydrate cards. The model can select records and predefined
presentation blocks, but it cannot create portfolio facts or links.
