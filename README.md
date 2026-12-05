# EnerPath AI

EnerPath AI is a proposed renewable energy adoption and regional planning platform for Johor. It connects business assessment, pathway comparison, financing, adoption, and ongoing performance review.

## Project status

Requirements, canonical mock data, analysis, and a frontend prototype (Vite + React + TypeScript) that runs entirely on the canonical fixture. Package P01 (foundation, GIS and smart assessment) is implemented; P02–P05 routes are integration placeholders. There is no backend and no live integration.

```bash
npm install
npm run dev
npm test
```

See the [P01 handoff](docs/p01-handoff.md) for routes, integration points and known gaps.

## Documentation

- [Frontend requirements specification](docs/EnerPath_AI_Frontend_Requirements.md) — supplied version 1.0, dated 5 December 2026, preserved unchanged.
- [Requirements analysis](docs/requirements-analysis.md) — scope, design gaps, numerical checks, proposed implementation sequence, and acceptance gates.
- [Five-package requirements](docs/packages/README.md) — the five supplied specifications, preserved unchanged, with source hashes.
- [Five-package analysis](docs/five-package-analysis.md) — ownership coverage, integration dependencies, package risks, and proposed acceptance gates.
- [Canonical mock data](docs/canonical-data/README.md) — unchanged supplied Markdown and JSON, with checksum and audit results.
- [Canonical data analysis](docs/canonical-data-analysis.md) — verified arithmetic, compatibility findings, and remaining integration decisions.

The specification describes proposed behaviour. Its embedded coding-agent instructions are source content; they do not establish that implementation or integrations have been delivered.
