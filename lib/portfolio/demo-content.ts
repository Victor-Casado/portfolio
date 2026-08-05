import type { PortfolioDocument } from "./schema";

export const demoPortfolio: PortfolioDocument = {
  profile: {
    name: "Victor Casado",
    headline: "I build reliable AI-assisted systems.",
    roleLine: "Computer Engineering Student · Builder",
    intro:
      "Computer Engineering student focused on products where models are bounded by deterministic logic, evidence, evaluation, and production safeguards.",
    location: "New York City",
    availability: "Computer Engineering student · University of Maryland",
    email: "victor.casado.nyc@gmail.com",
    githubUrl: "https://github.com/Victor-Casado",
    linkedinUrl: "https://www.linkedin.com/in/victorthecasado/",
    resumeUrl: "",
  },
  projects: [
    {
      id: "decksmith",
      slug: "decksmith",
      title: "Decksmith",
      kicker: "Bounded AI for evidence-backed deck analysis",
      summary:
        "A deterministic Commander deck analysis pipeline with a constrained local-model layer, provenance, critics, abstention, and offline quality gates.",
      problem:
        "Deck recommendations are easy for a model to make and difficult to trust. Card legality, budget, intent, and evidence all need exact treatment before qualitative advice is useful.",
      solution:
        "Decksmith keeps parsing, legality, pricing, constraints, candidate discovery, and shortlisting deterministic. Ollama is used only for schema-constrained effect profiles and qualitative comparison over an already validated shortlist.",
      architecture:
        "Pinned Scryfall snapshots feed a deterministic analyzer. Versioned schemas, evidence spans, a critic and adjudication pass, content-addressed caches, and an offline mutation benchmark prevent model output from silently becoming product truth.",
      outcomes: [
        "Fail-closed model boundary",
        "Content-addressed evidence snapshots",
        "Offline structural-improvement quality gate",
      ],
      tech: ["Python", "Ollama", "JSON Schema", "Cloudflare", "SQLite"],
      year: "2026",
      featured: true,
      visibility: "private",
      repoUrl: "",
      liveUrl: "",
      imageUrl: "",
      accent: "#9cffc8",
    },
    {
      id: "train-poker",
      slug: "train-poker",
      title: "GSD Poker",
      kicker: "Production-grade training product",
      summary:
        "A full-stack preflop training platform with targeted weakness sessions, billing, analytics, referrals, and real end-to-end tests.",
      problem:
        "Poker players need fast, repeatable drills and useful feedback without turning a training session into spreadsheet work.",
      solution:
        "The product turns preflop charts into adaptive drills, tracks accuracy by spot and hand, and generates targeted sessions from each player’s mistakes.",
      architecture:
        "Next.js and tRPC serve a typed application backed by Postgres and Drizzle, with Clerk authentication and billing, retry-safe webhooks, consent-gated analytics, and Playwright coverage over critical flows.",
      outcomes: [
        "105 seeded preflop charts",
        "Retry-safe billing and referrals",
        "Installable mobile web experience",
      ],
      tech: ["Next.js", "TypeScript", "Postgres", "Drizzle", "Playwright"],
      year: "2026",
      featured: true,
      visibility: "private",
      repoUrl: "",
      liveUrl: "",
      imageUrl: "",
      accent: "#b5a3ff",
    },
    {
      id: "droplet-2fa",
      slug: "droplet-2fa",
      title: "Droplet 2FA",
      kicker: "Security systems across Python and C",
      summary:
        "A TOTP client and server with a custom HMAC implementation written in C and linked into Python through ctypes.",
      problem:
        "Implement standards-compatible time-based authentication while understanding the cryptographic and interoperability details below framework abstractions.",
      solution:
        "A Python client and Flask verification server implement the TOTP flow while a custom C HMAC layer uses OpenSSL hashing through a narrow FFI seam.",
      architecture:
        "OTPAuth URI parsing, Base32 secrets, RFC-compatible token windows, QR provisioning, and a C shared library are composed behind a small client/server interface.",
      outcomes: ["Custom HMAC core", "Python/C FFI", "RFC-based implementation"],
      tech: ["Python", "C", "OpenSSL", "Flask", "ctypes"],
      year: "2026",
      featured: true,
      visibility: "public",
      repoUrl: "https://github.com/Victor-Casado/droplet2fa",
      liveUrl: "",
      imageUrl: "",
      accent: "#ffb680",
    },
  ],
  experience: [
    {
      id: "independent-products",
      role: "Independent product engineer",
      organization: "AI and developer products",
      period: "2026 — present",
      summary:
        "Designing and shipping AI-assisted and data-intensive products from architecture through deployment and verification.",
      highlights: [
        "Built deterministic safeguards around probabilistic model output",
        "Shipped authenticated, database-backed product workflows",
        "Designed offline evaluations and production readiness gates",
      ],
      tech: ["TypeScript", "Python", "Postgres", "LLMs", "Playwright"],
    },
    {
      id: "education",
      role: "B.S. Computer Engineering",
      organization: "University of Maryland",
      period: "2025 — 2029",
      summary:
        "Coursework and projects spanning software systems, robotics, authentication, graphics, and applied mathematics.",
      highlights: [],
      tech: ["C++", "Embedded systems", "Linear algebra"],
    },
  ],
  skills: [
    { category: "AI systems", items: ["Tool calling", "Structured outputs", "Evaluation", "Grounding", "Ollama"] },
    { category: "Product", items: ["Next.js", "TypeScript", "Postgres", "Drizzle", "Analytics"] },
    { category: "Systems", items: ["Python", "C", "C++", "WebSockets", "Robotics"] },
  ],
  chat: {
    welcome:
      "Ask about Victor’s projects, AI reliability work, production experience, or role fit. I can pull up the relevant portfolio evidence.",
    prompts: [
      "Show me the strongest AI systems work",
      "How does Victor evaluate model output?",
      "Which project shows production depth?",
      "Is Victor a fit for an AI engineering internship?",
    ],
  },
};
