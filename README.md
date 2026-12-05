# EnerPath AI

<p align="center">
  <img src="src/assets/brand/enerpath-logo.webp" alt="EnerPath AI" width="240" />
</p>

<p align="center"><b>From Land to Low Carbon</b></p>

<p align="center">A renewable energy decision workspace for Malaysian businesses — from site assessment and solar planning to financing, implementation and performance monitoring.</p>

<p align="center">
  <a href="https://ener-path-ai.vercel.app/"><b>Open Live Demo</b></a>
  &nbsp;·&nbsp;
  <a href="https://ener-path-ai.vercel.app/demo">Choose a Demo Journey</a>
  &nbsp;·&nbsp;
  <a href="#getting-started">Run Locally</a>
</p>

<p align="center">
  <img alt="React 18" src="https://img.shields.io/badge/React-18-149ECA?style=for-the-badge&logo=react&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.6-3178C6?style=for-the-badge&logo=typescript&logoColor=white" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-5-646CFF?style=for-the-badge&logo=vite&logoColor=white" />
  <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" />
  <img alt="Vercel" src="https://img.shields.io/badge/Deployment-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white" />
</p>

## Why EnerPath AI?

Adopting renewable energy involves more than choosing solar panels. A business needs to understand its site, energy demand, investment options, policy requirements, funding and implementation responsibilities — then check whether the installed system performs as expected.

EnerPath AI connects these decisions in one workspace, with Johor industrial businesses and development sites as its demonstration context. It helps stakeholders compare options, prepare supporting documents and follow a project through its lifecycle.

## Explore the platform

| Workspace | What you can do |
| --- | --- |
| **Factory Map & Smart Assessment** | Explore sites, review business and energy information, and identify evidence gaps before planning. |
| **Energy Studio** | Explore a 3D solar layout, evaluate scenarios, save versions and select a preferred option for internal review. |
| **Policy Centre** | Review policy screening, compatibility and requirements relevant to the selected project. |
| **Finance Hub** | Compare financial outcomes, inspect cash flows and funding structure, prepare application documents and review supplier quotations. |
| **Adoption Workspace** | Follow version-specific approvals, property requirements, procurement, financing, installation and commissioning milestones. |
| **Shared Stakeholder View** | Review scoped requests and supporting information in a stakeholder-specific workspace. |
| **Energy Monitor** | Compare generation with original and weather-adjusted forecasts, review alerts, import energy records and inspect the installed system. |
| **Diagnosis & Revision Review** | Investigate performance issues and review proposed changes while preserving the original installed asset and workflow history. |
| **Report Centre** | Present visual, version-aware reports with lifecycle prerequisites, report history and export / print actions. |
| **EnerPath Copilot** | Ask contextual questions and open relevant project actions through a compact floating assistant. |

### Visual reporting

The Report Centre includes eight report types: **Decision brief**, **Technical feasibility**, **Request for quotation**, **Property consent**, **Financing readiness**, **Compliance checklist**, **Projected transition plan** and **Outcome verification**.

Availability follows the selected project's records and scenario version. Missing prerequisites link back to the relevant workflow.

## A connected project lifecycle

```mermaid
flowchart LR
    A[Explore & assess] --> B[Design & evaluate]
    B --> C[Save scenario version]
    C --> D[Select preferred scenario]
    D --> E[Internal review in Adoption]
    E --> F[Consent, procurement & financing]
    F --> G[Installation]
    G --> H[Commissioning]
    H --> I[Monitor & report]
    I --> J[Diagnose & review revisions]
    J --> B
```

Saved, preferred, approved, installed and operational are distinct states. Approvals and execution records stay associated with their exact scenario versions; an expansion proposal does not overwrite the installed system.

## Quick demo walkthrough

Open the **[demo launcher](https://ener-path-ai.vercel.app/demo)** and choose a journey:

| Journey | Suggested walkthrough |
| --- | --- |
| **Existing SME factory** | Review assessment evidence → explore Energy Studio → evaluate and save a scenario → select it for internal review → continue in Adoption. |
| **Future development plot** | Start without an electricity bill → review demand cases → explore planning and investment options. |
| **Installed system** | Open Energy Monitor → compare generation → inspect alerts and energy records → review the Installed System summary and outcome report. |

Use Finance Hub to explore financial modelling, application preparation and supplier quotations. Open Copilot for page-specific suggestions and Report Centre for stakeholder summaries.

## Technical stack

| Layer | Technology |
| --- | --- |
| Application | React 18, TypeScript 5.6, Vite 5 |
| Navigation | React Router 6 |
| Styling & icons | Tailwind CSS 4, shared EnerPath components, Lucide |
| State | Zustand |
| Maps | MapLibre GL |
| 3D solar workspace | Three.js, React Three Fiber, Drei |
| Hosting | Vercel |

### Current implementation scope

This repository contains a frontend demonstration with deterministic calculations, canonical sample data and local workflow state. Copilot uses contextual response and action handlers; it is not connected to a live language model. Financing decisions, supplier responses and approvals in the demo are simulations rather than external confirmations.

Assessment, Studio, Policy Centre, Finance and P04 lifecycle workspaces have implementations. Regional portfolio, intervention and privacy routes still include integration placeholders. Backend persistence and live institutional integrations remain future work.

## Getting started

Install Node.js compatible with Vite 5 and npm.

```bash
git clone https://github.com/Sheng554/EnerPathAI.git
cd EnerPathAI
npm ci
npm run dev
```

Open the local URL printed by Vite, normally **http://localhost:5173**. The fixture-based demo does not require external service credentials.

To create and preview a production build:

```bash
npm run build
npm run preview
```

## Deployment

**Live application: [ener-path-ai.vercel.app](https://ener-path-ai.vercel.app/)**

| Vercel setting | Value |
| --- | --- |
| Framework preset | Vite |
| Build command | `npm run build` |
| Output directory | `dist` |

The repository's [vercel.json](vercel.json) includes the SPA fallback to `/index.html` for direct navigation and refreshes on application routes.

## Project structure

```text
src/
├── app/           # Application routing and boundaries
├── assets/        # Brand and visual assets
├── components/    # Shared UI and application shell
├── contracts/     # Typed domain and integration contracts
├── domain/        # Domain logic
├── features/      # Assessment, Studio, Finance, Policy and lifecycle workspaces
├── fixtures/      # Canonical demonstration dataset
├── services/      # Service adapters and workflow services
├── stores/        # Application and workflow state
└── i18n/          # Interface translations
docs/              # Requirements, analyses and integration handoffs
public/            # Public application assets
```

## Documentation

- [Frontend requirements specification](docs/EnerPath_AI_Frontend_Requirements.md) — supplied version 1.0, dated 5 December 2026, preserved unchanged.
- [Requirements analysis](docs/requirements-analysis.md) — scope, design gaps, numerical checks, proposed implementation sequence, and acceptance gates.
- [Five-package requirements](docs/packages/README.md) — the five supplied specifications, preserved unchanged, with source hashes.
- [Five-package analysis](docs/five-package-analysis.md) — ownership coverage, integration dependencies, package risks, and proposed acceptance gates.
- [Canonical mock data](docs/canonical-data/README.md) — unchanged supplied Markdown and JSON, with checksum and audit results.
- [Canonical data analysis](docs/canonical-data-analysis.md) — verified arithmetic, compatibility findings, and remaining integration decisions.

- [P01 handoff](docs/p01-handoff.md)
- [P02 financial and policy integration handoff](docs/p02-handoff.md)
- [P04 lifecycle workspace handoff](docs/p04-handoff.md)
- [P04 integration interfaces and dependencies](docs/p04-integration-handoff.md)

Requirements and handoff documents include planned scope and historical implementation notes. The current source code determines what is available in this demo.
