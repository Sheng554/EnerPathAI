# EnerPath AI

<p align="center">
  <img src="src/assets/brand/enerpath-logo.webp" alt="EnerPath AI" width="220" />
</p>

<p align="center"><b>From Land to Low Carbon.</b><br/>
Helping Malaysian SMEs go solar with confidence, from their first electricity bill to a verified, working system.</p>

<p align="center">
  <a href="https://ener-path-ai.vercel.app/"><b>▶ Open Live Demo</b></a>
  &nbsp;·&nbsp;
  <a href="https://ener-path-ai.vercel.app/demo">Choose a Demo Journey</a>
  &nbsp;·&nbsp;
  <a href="#run-it-yourself">Run Locally</a>
</p>

<p align="center">
  <b>Pitch:</b>
  <a href="https://youtu.be/JhPxOwoMmOw">🎬 Demo Video</a>
  &nbsp;·&nbsp;
  <a href="presentation/export/EnerPath-AI-Pitch.pdf">📄 Slides (PDF)</a>
  &nbsp;·&nbsp;
  <a href="presentation/export/EnerPath-AI-Pitch.pptx">📊 Slides (PPTX)</a>
  &nbsp;·&nbsp;
  <a href="https://htmlpreview.github.io/?https://github.com/Sheng554/EnerPathAI/blob/main/presentation/enerpath-pitch.html">🖥️ Interactive Deck (HTML)</a>
</p>

<p align="center">
  <img alt="React 18" src="https://img.shields.io/badge/React-18-149ECA?style=for-the-badge&logo=react&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.6-3178C6?style=for-the-badge&logo=typescript&logoColor=white" />
  <img alt="Tests" src="https://img.shields.io/badge/Tests-363%20passing-2EA043?style=for-the-badge" />
  <img alt="Vercel" src="https://img.shields.io/badge/Live-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white" />
</p>

---

<table align="center">
  <tr><td><b>Event</b></td><td>ATOX × TAMAPUSC Malaysia AI Hackathon 2026</td></tr>
  <tr><td><b>Team</b></td><td>NJHL (MY-19)</td></tr>
  <tr><td><b>Tracks</b></td><td>Climate Resilience &amp; Circular Cities (building-energy analysis) · SMEs &amp; Cross-Border Commerce · <b>Hi3D Special Track</b> (every 3D model made with Hi3D)</td></tr>
  <tr><td><b>Built</b></td><td>5–6 December 2026, during the event</td></tr>
</table>

---

## Contents

- [In 30 seconds](#in-30-seconds)
- [The problem](#the-problem)
- [Who we help](#who-we-help)
- [How it works](#how-it-works)
- [Worked example: one Kulai factory](#worked-example-one-kulai-factory)
- [Impact tracker](#impact-tracker)
- [Where AI fits](#where-ai-fits)
- [Privacy and the IRDA regional view](#privacy-and-the-irda-regional-view)
- [Prototype vs full version](#prototype-vs-full-version)
- [Testing evidence](#testing-evidence)
- [Limitations](#limitations)
- [Roadmap](#roadmap)
- [Run it yourself](#run-it-yourself)
- [3D models made with Hi3D](#3d-models-made-with-hi3d)
- [Team](#team)
- [Built during the event: tools, data and credits](#built-during-the-event-tools-data-and-credits)
- [Sources](#sources)

---

## In 30 seconds

> **Problem:** Electricity costs are rising and Malaysia wants 70% renewable capacity by 2050, yet most SMEs never install solar. They don't know if they qualify, what they would save, how to pay for it, or how to deal with a landlord.
>
> **Solution:** EnerPath AI reads a business's electricity bill, designs a rooftop system in 3D, checks policy eligibility, compares financing options and guides the business all the way to installation and monitoring. Regional planners such as **IRDA** see where adoption is stuck, without seeing any company's private data.
>
> **Impact (demo factory):** about **RM103,000 saved a year** and **about 170 tonnes of CO₂ avoided a year** from one 200 kWp rooftop.

```mermaid
flowchart LR
    A["📄 Upload TNB bill"] --> B["🔎 AI reads the bill"]
    B --> C["🏭 3D rooftop design"]
    C --> D["⚖️ Policy & financing check"]
    D --> E["✅ Pick the best option"]
    E --> F["🤝 Landlord, suppliers, bank"]
    F --> G["🔧 Install & commission"]
    G --> H["📈 Monitor & verify savings"]
    H -. learns .-> B
    style A fill:#EEF7E8,stroke:#22633C,color:#14361F
    style H fill:#EEF7E8,stroke:#22633C,color:#14361F
```

---

## The problem

### Malaysian SMEs carry the economy but are being left behind on solar

| | Figure |
|---|---|
| 🏢 **MSMEs in Malaysia** | **1.1 million** firms, **96.9%** of all businesses |
| 💰 **Share of GDP** | **39.7%** (RM689.8 bn, 2025) |
| 🏭 **Manufacturing establishments** | **54,505** nationally; Johor Bahru district alone has **4,137** |
| ⚡ **Electricity base tariff** | **+14.2%** from July 2025 (39.95 → 45.62 sen/kWh) |
| 💸 **Typical SME solar cost** | **RM50k–200k** upfront |
| 🌍 **EU-bound exports under CBAM** | **75%** of Malaysia's exports to the EU |
| 🎯 **National target** | **70%** renewable capacity by 2050 (31% reached, Dec 2025) |

### Why SMEs don't go solar

```mermaid
flowchart LR
    ROOT(("SME does not<br/>go solar"))
    ROOT --> COST["💸 Cost"]
    ROOT --> INFO["📚 Information"]
    ROOT --> PROP["🏢 Property"]
    ROOT --> TRUST["🤔 Trust"]
    ROOT --> BUY["🚢 Buyer pressure"]
    COST --> C1["RM50k–200k upfront"]
    COST --> C2["Unsure of payback"]
    COST --> C3["Bank needs documents"]
    INFO --> I1["Policies spread across<br/>SEDA, TNB, LHDN"]
    INFO --> I2["Hard to compare<br/>supplier quotes"]
    INFO --> I3["Don't know if they<br/>qualify for ATAP"]
    PROP --> P1["Renting the building"]
    PROP --> P2["Landlord gains nothing"]
    PROP --> P3["Lease shorter than PPA"]
    TRUST --> T1["Will it really<br/>save money?"]
    TRUST --> T2["Who checks<br/>performance?"]
    BUY --> B1["EU CBAM"]
    BUY --> B2["ESG data requests<br/>from big customers"]
    classDef root fill:#1F2937,stroke:#111827,color:#FFFFFF,font-weight:bold
    classDef cost fill:#FDE2E1,stroke:#DC2626,color:#7F1D1D
    classDef info fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A
    classDef prop fill:#FEF3C7,stroke:#D97706,color:#78350F
    classDef trust fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95
    classDef buy fill:#DCFCE7,stroke:#16A34A,color:#14532D
    class ROOT root
    class COST,C1,C2,C3 cost
    class INFO,I1,I2,I3 info
    class PROP,P1,P2,P3 prop
    class TRUST,T1,T2 trust
    class BUY,B1,B2 buy
```

### The regional gap: Iskandar Malaysia (IRDA)

Iskandar Malaysia produces **68% of Johor's GDP** and is home to **2.09 million** people. Its Low Carbon Society Blueprint aimed to **halve carbon intensity by 2025** (from 2005). The last published inventory (2019) showed **19.7%**.

```mermaid
xychart-beta
    title "Iskandar Malaysia carbon-intensity reduction vs 2005 (%)"
    x-axis ["2019 achieved", "2025 target"]
    y-axis "Reduction %" 0 --> 60
    bar [19.7, 50]
```

Policy is not the gap: Solar ATAP (launched January 2026), the GTFS green financing guarantee and CRESS grid access all exist. The gap is that **each SME can't turn those policies into a decision**, and **IRDA can't see where adoption is stuck** without collecting private company data.

---

## Who we help

| User | Situation | What EnerPath gives them |
|---|---|---|
| 🏭 **Factory owner** (owns the building) | Rising bills, many supplier quotes | Bill reading, 3D design, loan vs cash vs PPA comparison, supplier RFQs |
| 🏢 **Tenant manufacturer** | Lease ends before a PPA would | A ready-made landlord proposal that covers the gap between lease and PPA terms |
| 🚢 **Exporter** | Customers ask for carbon data | ESG transition plan and verified outcome reports |
| 🏗️ **New development** | Building a plant, no bill yet | Low / base / high demand cases to size the system before building |
| 🏛️ **IRDA planner** | Needs progress, not private data | Privacy-safe regional dashboard and Intervention Lab |
| 🤝 **Landlord, supplier, bank** | Get asked for decisions | A scoped page showing only what they need, which the owner can revoke |

```mermaid
flowchart TB
    SME["🏭 SME owner / tenant"] --> EP(("EnerPath AI"))
    EP --> LL["🏢 Landlord<br/>scoped proposal"]
    EP --> SUP["🔧 Solar suppliers<br/>RFQ & quotes"]
    EP --> BANK["🏦 Bank / financier<br/>financing pack"]
    EP --> BUY["🚢 Big customers<br/>ESG report"]
    SME -. opt-in, aggregate only .-> IRDA["🏛️ IRDA<br/>regional dashboard"]
    IRDA -. targeted support .-> SME
```

---

## How it works

```mermaid
journey
    title An SME's path with EnerPath AI
    section Understand
      Upload bill: 5: SME
      Review what AI extracted: 4: SME
    section Decide
      Explore 3D rooftop: 5: SME
      Check policy & financing: 4: SME
      Choose preferred option: 5: SME
    section Act
      Landlord consent: 3: SME, Landlord
      Supplier quotes: 4: SME, Supplier
      Financing application: 3: SME, Bank
    section Prove
      Install & commission: 4: Supplier
      Monitor real savings: 5: SME
```

| Workspace | What you can do |
|---|---|
| **Factory Map & Smart Assessment** | Find your site, upload bills, see which evidence is verified, estimated or missing |
| **Energy Studio** | Design the rooftop in 3D, compare options, save versions |
| **Policy Centre** | See which schemes (ATAP, SELCO and others) you qualify for, and why |
| **Finance Hub** | Compare loan, cash and PPA; inspect cash flows; compare supplier quotes |
| **Adoption Workspace** | Track approvals, landlord consent, procurement, financing and installation |
| **Energy Monitor** | Compare real generation with forecasts; spot and diagnose problems |
| **Report Centre** | Decision brief, RFQ, financing pack, ESG plan, outcome verification |
| **Privacy & Regional** | Control what you share; IRDA sees privacy-safe aggregates |
| **Copilot** | Ask "Do I qualify?" or "What's next?" on any page |

---

## Worked example: one Kulai factory

*Kulai Precision Components* is a fictional SME in i-Park Indahpura. It uses **1.2 GWh a year** and pays about **RM50,000 a month**.

```mermaid
flowchart LR
    A["📄 12 TNB bills<br/>100 MWh / month"] --> B["🏭 Roof fits<br/>200 kWp"]
    B --> C["☀️ 270 MWh / year<br/>generated"]
    C --> D["🔌 229.5 MWh used on site<br/>≈19% of demand"]
    D --> E["💰 ≈ RM103k / year<br/>avoided cost"]
    D --> F["🌱 ≈ 170 t CO₂ / year<br/>avoided"]
    style E fill:#EEF7E8,stroke:#22633C,color:#14361F
    style F fill:#EEF7E8,stroke:#22633C,color:#14361F
```

EnerPath ranks three ways to get there:

| Option | Upfront | Payback | 25-year NPV | Best for |
|---|---|---|---|---|
| 🥇 **Bank loan (ATAP)** | RM120k | **3.4 years** | **RM612k** | Best lifetime value within the cash limit |
| 🥈 **Cash purchase (ATAP)** | RM600k | 6.2 years | RM581k | Firms with spare cash |
| 🥉 **PPA (SELCO)** | **RM0** | n/a | RM167k | No upfront cost; needs landlord consent |

All figures are from the demo's synthetic data and calculations.

---

## Impact tracker

How one decision turns into measurable impact, and how measured results feed back into better recommendations.

```mermaid
flowchart LR
    subgraph INPUT["📥 Inputs"]
        BILL["TNB bills"]
        ROOF["Roof & site"]
        POL["Policy rules<br/>ATAP · SELCO · GTFS"]
    end
    subgraph DECIDE["🧠 Decide"]
        DESIGN["3D design"]
        RANK["Ranked options"]
        BLOCK["Blockers<br/>finance · landlord · policy"]
    end
    subgraph ACT["🤝 Act"]
        LAND["Landlord consent"]
        RFQ["Supplier quotes"]
        FIN["Financing"]
        INST["Installation"]
    end
    subgraph IMPACT["🌱 Impact"]
        RM["RM saved / year"]
        CO2["t CO₂ avoided / year"]
        KWP["kWp installed"]
        ESG["ESG evidence<br/>for buyers"]
    end
    subgraph REGION["🏛️ Regional (IRDA)"]
        AGG["Aggregate funnel"]
        BAR["Barrier map"]
        LAB["Intervention Lab"]
    end
    BILL --> DESIGN
    ROOF --> DESIGN
    POL --> RANK
    DESIGN --> RANK --> BLOCK
    BLOCK --> LAND & RFQ & FIN
    LAND & RFQ & FIN --> INST
    INST --> RM & CO2 & KWP & ESG
    KWP -. opt-in .-> AGG
    BLOCK -. anonymised .-> BAR
    BAR --> LAB
    LAB -. "targeted grants,<br/>landlord mediation" .-> BLOCK
    RM -. "actual vs forecast" .-> DESIGN
```

### Impact at scale (illustrative model)

Assuming each adopter matches the 200 kWp demo factory:

| Scenario | Factories | Capacity | Savings / year | CO₂ avoided / year |
|---|---|---|---|---|
| Iskandar pilot | 100 | 20 MWp | ≈ RM10 m | ≈ 17,000 t |
| 1% of manufacturers nationally | ≈ 545 | ≈ 109 MWp | ≈ RM56 m | ≈ 93,000 t |
| 5% of manufacturers nationally | ≈ 2,725 | ≈ 545 MWp | ≈ RM280 m | ≈ 460,000 t |

```mermaid
pie showData
    title "Demo regional cohort: where SMEs get stuck (20 firms, synthetic)"
    "Financing gap" : 5
    "Landlord consent" : 4
    "Policy / eligibility" : 4
    "Technical / site" : 2
```

CO₂ uses an assumed grid factor of about 0.74 t CO₂/MWh; replace it with the Energy Commission's official Peninsular factor.

### What IRDA's Intervention Lab shows (demo cohort)

| Intervention | Firms helped (counted once) | Newly ready to decide | Extra kWp ready |
|---|---|---|---|
| RM50k financing support | 2 | 1 | 100 |
| RM100k financing support | 4 | 2 | 350 |
| RM100k + landlord mediation | 7 | 5 | 900 |
| RM100k + landlord mediation + policy advisory | 9 | 9 | 1,800 |

"Ready to decide" is not "adopted": the Lab never claims a contract or installation.

---

## Where AI fits

EnerPath uses **small, fine-tuned models for the core work** (reading bills, forecasting, classifying) and a **low-cost LLM only to explain** in plain English or Bahasa Melayu. **Numbers always come from the calculation engine, never from the LLM.** Every AI step has a fallback, so the app keeps working if a model is unavailable.

### Four AI layers

```mermaid
flowchart LR
    subgraph U["1️⃣ Understand"]
        OCR["Tesseract.js OCR"] --> LLM3["LayoutLMv3<br/>(fine-tuned on TNB bills)"]
        DOC["Document classifier<br/>lease · land title · SSM"]
        SEG["SegFormer / SAM<br/>roof outline"]
    end
    subgraph P["2️⃣ Predict"]
        GEN["LightGBM<br/>solar generation"]
        DEM["Chronos / Prophet<br/>factory demand"]
        ANO["Isolation Forest<br/>performance problems"]
    end
    subgraph D["3️⃣ Decide"]
        ENG["Calculation engine<br/>finance · policy · ranking"]
        XGB["XGBoost<br/>adoption readiness"]
    end
    subgraph E["4️⃣ Explain"]
        RAG["Guideline search<br/>bge-m3 embeddings"]
        CHAT["Copilot<br/>Gemini Flash-Lite → Qwen"]
    end
    LLM3 --> ENG
    SEG --> ENG
    DOC --> ENG
    GEN --> ENG
    DEM --> ENG
    ENG --> CHAT
    RAG --> CHAT
    ANO --> CHAT
    XGB --> ENG
    ENG -. "actual vs forecast" .-> GEN
```

### Fallback chain (every AI feature)

```mermaid
flowchart LR
    REQ["Request"] --> M1["Primary model"]
    M1 -- "timeout / low confidence" --> M2["Fallback model"]
    M2 -- "unavailable" --> M3["Rules / templates"]
    M3 -- "still unsure" --> HUMAN["👤 User confirms or types it in"]
    M1 -- ok --> OUT["Result + confidence + source"]
    M2 -- ok --> OUT
    M3 -- ok --> OUT
    HUMAN --> OUT
```

### Bill reading pipeline

```mermaid
sequenceDiagram
    participant U as SME
    participant B as Browser
    participant O as Tesseract.js
    participant L as LayoutLMv3
    participant R as Rule checks
    U->>B: Upload TNB bill photo / PDF
    B->>B: Straighten & sharpen (OpenCV.js)
    B->>O: Read text + word positions
    O->>L: Words + boxes
    L->>R: kWh, max demand, total RM, period, tariff
    R->>R: Does total = energy + other charges?
    alt Confident
        R->>U: Fields marked "Verified"
    else Low confidence
        R->>U: Fields marked "Estimated", please check
    end
```

Running OCR in the browser means the bill doesn't have to leave the user's device.

### Full model list

| # | Feature | Primary | Fallback | Last resort | Type | Fine-tuned? |
|---|---|---|---|---|---|---|
| 1 | **TNB bill reading** | Tesseract.js + `microsoft/layoutlmv3-base` | `xlm-roberta-base` field tagging on OCR text | Regex on TNB labels → manual entry | OCR + document AI | ✅ 200–300 synthetic bills |
| 2 | **Document type** | `layoutlmv3-base` classifier | `google/vit-base` | User picks the type | Classification | ✅ |
| 3 | **Roof area** | `facebook/sam-vit-base` | `nvidia/segformer-b0` | User draws the outline | Computer vision | ✅ SegFormer on Malaysian roofs |
| 4 | **Solar generation forecast** | LightGBM on Open-Meteo / NASA POWER | `amazon/chronos-t5-small` | Fixed monthly yield × weather factor | ML / time series | ✅ |
| 5 | **Factory demand forecast** | `amazon/chronos-t5-small` | Prophet | 12-month average × growth | Time series | ✅ LoRA |
| 6 | **Performance problems** | Isolation Forest | Z-score check | Threshold rules | Anomaly detection | ✅ per site |
| 7 | **Likely cause** | Random Forest / XGBoost | Rule tree | Explanation templates | Classification | ✅ |
| 8 | **Copilot intent** (EN / BM) | `mesolitica/bert-base-standard-bahasa-cased` | `xlm-roberta-base` | Keyword matching | NLU | ✅ ~500 questions |
| 9 | **Guideline Q&A** (SEDA, TNB, LHDN) | `BAAI/bge-m3` search | `paraphrase-multilingual-MiniLM-L12-v2` | Keyword search | Retrieval | Optional |
| 10 | **Plain-language answers** | Gemini Flash-Lite API | Qwen API / Qwen2.5-7B on Hugging Face | Fixed answer templates | LLM | ❌ uses search results |
| 11 | **Supplier quote reading** | `layoutlmv3-base` | Gemini Flash vision | Structured form | Document AI | ✅ |
| 12 | **Report writing** | Gemini Flash-Lite | Qwen | Report templates | LLM | ❌ |
| 13 | **Bahasa Melayu** | Gemini | MaLLaM / `mesolitica` translation | Built-in translations | LLM / MT | ❌ |
| 14 | **Adoption readiness** | XGBoost | Logistic regression | Rule-based ranking | ML | ✅ synthetic cohort |
| 15 | **Regional barrier groups** | HDBSCAN | K-Means | Group counts | Clustering | n/a |
| 16 | **Safety filter** (no promises of approval or savings) | Gemini safety settings + written rules | `meta-llama/Llama-Guard` | Refusal rules | Safety | ❌ |

### Responsible AI

- **AI suggests, people decide.** Scenario approval, policy changes and system revisions always need a human.
- **Confidence is visible.** Every value shows Verified, Estimated, Assumed or Missing.
- **Private by default.** Bills and finances never leave the business's workspace unless it opts in.
- **No invented numbers.** The LLM explains figures from the calculation engine and cites its source.

---

## Privacy and the IRDA regional view

```mermaid
flowchart LR
    subgraph PRIVATE["🔒 Private enterprise data"]
        B1["Bills"]
        B2["Finances"]
        B3["Contracts"]
        B4["Exact location"]
    end
    subgraph SHARE["✅ Opt-in contribution"]
        S1["Zone"]
        S2["Adoption stage"]
        S3["Capacity (rounded)"]
        S4["Barrier category"]
    end
    PRIVATE -. never shared .-x IRDA
    SHARE --> GATE{"Group ≥ 5 firms?"}
    GATE -- yes --> IRDA["🏛️ IRDA dashboard"]
    GATE -- no --> SUP["Suppressed"]
```

- Private by default; regional sharing is opt-in, previewed and revocable.
- Groups with fewer than 5 firms are hidden, so no single company can be identified.
- Every grant, revocation and share is recorded in an audit log.

---

## Prototype vs full version

| Area | In this prototype | Full version |
|---|---|---|
| Bill reading | Synthetic extracted fields with review and correction | Tesseract.js + fine-tuned LayoutLMv3 |
| Copilot | Context-aware scripted answers and actions | Intent model + guideline search + Gemini/Qwen with fallback |
| Forecasting | Deterministic yield and weather adjustment | LightGBM / Chronos on live weather and meter data |
| Roof design | Manual layout in the 3D Studio | Auto-detected roof from satellite imagery |
| Data | Synthetic, fictional companies | Real bills with consent; live TNB / SEDA data |
| Stakeholders | Simulated landlord, supplier and bank pages | Real accounts and notifications |
| Storage | In the browser | Secure backend with an append-only audit log |

---

## Testing evidence

| Check | Result |
|---|---|
| Automated tests | **363 tests, 67 files, all passing** |
| Regional engine | Reproduces every published demo aggregate and intervention case exactly |
| Privacy | Groups under 5 suppressed; private fields absent from exports |
| Responsive layout | All 16 pages scanned at phone, tablet and desktop sizes; nothing cut off or hidden |
| Usability | *Planned: 3–5 Johor SME and installer interviews* |

### Measured vs expected

| Measured in this prototype | Expected benefit (not yet measured) |
|---|---|
| Calculations reproduce the demo dataset exactly (363 automated tests) | RM saved and CO₂ avoided for real SMEs |
| Privacy rules hold (small groups hidden, private fields never exported) | Faster decisions for SMEs and better-targeted IRDA support |
| Every page works on phone, tablet and desktop | Accuracy of the bill reader and forecasts once models are trained |

---

## Limitations

- All business, regional and financial records are **synthetic**; public reference companies are not participants.
- Savings and CO₂ figures are **estimates** and need engineering and utility verification.
- The CO₂ grid factor is an assumption until replaced with the official figure.
- Shared links are simulated; real secure delivery needs a backend.
- EnerPath supports decisions; it does not replace engineers, banks or regulators.

---

## Roadmap

```mermaid
timeline
    title EnerPath AI roadmap
    Now : Working prototype : Full SME journey : IRDA regional view
    Next 3 months : Fine-tuned bill reader : Gemini/Qwen Copilot : Pilot with 5 Kulai SMEs
    6 months : Live weather forecasting : Supplier & bank onboarding : Bahasa Melayu reports
    12 months : IRDA pilot dashboard : Satellite roof detection : Expand beyond Johor
```

---

## Run it yourself

Needs Node.js (compatible with Vite 5) and npm.

```bash
git clone https://github.com/Sheng554/EnerPathAI.git
cd EnerPathAI
npm ci
npm run dev       # open http://localhost:5173
npm test          # run the test suite
npm run build     # production build
```

No API keys are needed: the demo runs on built-in synthetic data. Deployed on Vercel (`npm run build`, output `dist`, SPA fallback in [vercel.json](vercel.json)).

<details>
<summary><b>Project structure and technical docs</b></summary>

```text
src/
├── app/           # Routing
├── components/    # Shared UI and app shell
├── domain/        # Calculations: energy, finance, policy, regional
├── features/      # Workspaces: assessment, studio, finance, adoption, monitor, privacy, regional
├── fixtures/      # Synthetic demo dataset
├── services/      # Workflow services
├── stores/        # App state
└── i18n/          # English / Bahasa Melayu
docs/              # Requirements, analyses and handoffs
```

| Layer | Technology |
|---|---|
| App | React 18, TypeScript 5.6, Vite 5 |
| State | Zustand |
| Styling | Tailwind CSS 4, Lucide icons |
| Maps & 3D | MapLibre GL, Three.js, React Three Fiber |
| Tests | Vitest, Testing Library |

- [Frontend requirements](docs/EnerPath_AI_Frontend_Requirements.md)
- [Five-package requirements](docs/packages/README.md)
- [Requirements analysis](docs/requirements-analysis.md)
- [Canonical data](docs/canonical-data/README.md)

</details>

---

## 3D models made with Hi3D

Every 3D model in EnerPath AI was created with **[Hi3D](https://www.hi3d.ai/)** during the event: the three factories in the Energy Studio and all the scenery around them on the map (warehouses, shophouses, terraces, houses, oil palms, rain trees, tropical canopy, shrubs, cars, a container truck, a traffic signal and a utility skid).

```mermaid
flowchart LR
    P["✍️ Text prompt<br/>e.g. Malaysian factory,<br/>oil palm, shophouse"] --> I["🖼️ Hi3D text-to-image<br/>reference views"]
    I --> M["🧊 Hi3D 3D generation<br/>geometry + texture"]
    M --> O["🗜️ Optimised GLB<br/>high / medium / low detail"]
    O --> A["🏭 Energy Studio<br/>& 🗺️ 3D factory map"]
    classDef hi fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95
    class I,M hi
```

| Evidence | Detail |
|---|---|
| Hi3D generations | **18** successful 3D model generations (geometry + texture, Hi3D General v3.0 / v2.1, Quality) and **19** text-to-image reference generations, all on 5 December 2026, 14:35–22:22 MYT |
| Credit usage | Screenshot of the Hi3D credit log: [docs/evidence/hi3d-credit-usage.png](docs/evidence/hi3d-credit-usage.png) |
| In the repository | 32 GLB files in [public/models](public/models) (the high, medium and low detail versions of each model), committed 5 December 15:20–23:07 MYT, e.g. `61208e6` *Hi3D 3D models for Factory 02 and Factory 03* |
| Processing | Models were compressed and given lighter versions for fast loading with glTF-Transform, which replaces Hi3D's file tag with its own |

<p align="center"><img src="docs/evidence/hi3d-credit-usage.png" alt="Hi3D credit log showing text-to-image and 3D geometry and texture generations on 5 December 2026" width="720" /></p>

<details>
<summary><b>All 18 Hi3D 3D generation tasks</b></summary>

| # | Created (MYT) | Hi3D task |
|---|---|---|
| 1 | 5 Dec, 14:35 | [`ee0918dc`](https://www.hi3d.ai/3d-model/ee0918dc8e1f4f129d65b8ff4add467f) |
| 2 | 5 Dec, 14:42 | [`6651d262`](https://www.hi3d.ai/3d-model/6651d2626b2e49cd92a1363b1f661631) |
| 3 | 5 Dec, 15:51 | [`1c26315a`](https://www.hi3d.ai/3d-model/1c26315ab4eb4e83a12227f6dc4661dc) |
| 4 | 5 Dec, 15:51 | [`bab63e6c`](https://www.hi3d.ai/3d-model/bab63e6c2af34cf9af3649891ef199df) |
| 5 | 5 Dec, 19:19 | [`86897d9c`](https://www.hi3d.ai/3d-model/86897d9c89db4a779386df97a6fed2c7) |
| 6 | 5 Dec, 19:19 | [`ce3d9e21`](https://www.hi3d.ai/3d-model/ce3d9e21ed534dbeaf5ced2cccfeb4b1) |
| 7 | 5 Dec, 19:19 | [`ce66c549`](https://www.hi3d.ai/3d-model/ce66c549ad284c38ab33b997c195363a) |
| 8 | 5 Dec, 19:19 | [`be18cd05`](https://www.hi3d.ai/3d-model/be18cd0587074b22886528218f876add) |
| 9 | 5 Dec, 19:26 | [`68fa591f`](https://www.hi3d.ai/3d-model/68fa591fbed34068a704c48547749fb7) |
| 10 | 5 Dec, 19:47 | [`7cb9712a`](https://www.hi3d.ai/3d-model/7cb9712aafec477799d49d38b537ac93) |
| 11 | 5 Dec, 19:47 | [`4e726b4a`](https://www.hi3d.ai/3d-model/4e726b4a5a5e4d8db69157212018ddd6) |
| 12 | 5 Dec, 19:48 | [`533cb5ac`](https://www.hi3d.ai/3d-model/533cb5acf9d74e99a4bdd2c0ea0df81b) |
| 13 | 5 Dec, 19:48 | [`f6a9c7f1`](https://www.hi3d.ai/3d-model/f6a9c7f1b1254834ad238b37c4637402) |
| 14 | 5 Dec, 20:19 | [`e3ab6b56`](https://www.hi3d.ai/3d-model/e3ab6b560b1c478496e3c8f7b3c3c3eb) |
| 15 | 5 Dec, 21:21 | [`3d8f7322`](https://www.hi3d.ai/3d-model/3d8f732223134ec2999fb87ac57c4606) |
| 16 | 5 Dec, 22:03 | [`bb8b9b36`](https://www.hi3d.ai/3d-model/bb8b9b36698f45debc18e0484a07da12) |
| 17 | 5 Dec, 22:03 | [`0ff93fe3`](https://www.hi3d.ai/3d-model/0ff93fe3da404d11a8405dcc267d861c) |
| 18 | 5 Dec, 22:22 | [`11001c39`](https://www.hi3d.ai/3d-model/11001c39a2ff471d8da25ecb014f1112) |

</details>

---

## Team

**NJHL (MY-19)**. Everyone on the team also contributed as a developer.

| Member | Role |
|---|---|
| **Wong Jia Hui** | Product Lead |
| **Loh Su Ting** | Business Lead |
| **Lee Mei Shuet** | Pitch Lead |
| **Bong Zi Shan** | UI/UX Designer |
| **Wong Zi Qi** | Researcher |

---

## Built during the event: tools, data and credits

**All code and content in this repository was created during the hackathon, 5–6 December 2026.** There is no prior work.

| Type | What we used |
|---|---|
| Frameworks and libraries | React, TypeScript, Vite, Tailwind CSS, Zustand, React Router, MapLibre GL, Three.js / React Three Fiber / Drei, Lucide icons, Vitest (all open source) |
| Hosting | Vercel |
| AI tools used to build | AI coding assistants (including Claude Code) helped write code, tests and documentation; every change was reviewed by the team |
| AI models in the product | Prototype: none live (scripted Copilot, deterministic calculations). Full version: see [Where AI fits](#where-ai-fits) |
| Data | Synthetic demo dataset written by the team; public statistics listed in [Sources](#sources); policy references from SEDA, TNB and IRDA public documents |
| Map and images | Map attribution is shown in the app. Image credits, including one photo with its background removed by an AI image tool, are in [public/images/CREDITS.md](public/images/CREDITS.md) |
| Personal data | None. All companies, bills and people in the demo are fictional |

---

## Sources

- DOSM / SME Corp: [MSME figures 2023](https://smecorp.gov.my/images/Publication/MSME_Insights/2023_24/Economic_Report/Appendices.pdf), [MSME performance 2025](https://www.dosm.gov.my/portal-main/release-content/micro-small--medium-enterprises-msmes-performance-2025), [Economic Census establishments](https://www.dosm.gov.my/portal-main/release-content/economic-census--establishment-statistics)
- Tariff: [The Star, RP4 tariff](https://thestar.com.my/business/business-news/2024/12/26/tnb-announces-14-hike-in-base-electricity-tariff-from-2025-2027), [The Star, impact on industry](https://www.thestar.com.my/news/nation/2025/08/02/energy-intensive-sectorsfeeling-the-heat-from-tariff-hike)
- SME solar barriers: [Focus Malaysia](https://focusmalaysia.my/sun-rich-but-opportunity-poor/), [Aliran](https://m.aliran.com/new-writers/sun-rich-but-opportunity-poor-malaysias-small-businesses-left-behind-in-solar-revolution)
- CBAM and ESG: [The Star / SC](https://thestar.com.my/business/business-news/2024/03/25/75-of-malaysia039s-exports-to-eu-impacted-by-carbon-border-adjustment-mechanism---sc), [Eco-Business](https://www.eco-business.com/news/as-scope-3-reporting-deadline-looms-malaysian-smes-under-pressure-to-provide-sustainability-disclosures)
- National targets: [MIDA, NETR 70% by 2050](https://www.mida.gov.my/mida-news/renewable-energy-capacity-targeted-at-70-by-2050/), [NST, 2026 progress](https://www.nst.com.my/amp/business/economy/2026/04/1422868/malaysia-targets-32pct-installed-renewable-energy-capacity-year), [Business Today, Solar ATAP 2026](https://www.businesstoday.com.my/2026/01/08/malaysias-solar-revolution-racing-toward-2050-as-carbon-tax-era-begins/)
- IRDA: [CDPiii summary](https://irda.com.my/wp-content/uploads/2024/12/Resilient-Inclusiveness.pdf), [LCS Blueprint](https://irda.com.my/wp-content/uploads/2025/01/Low-Carbon-Society-Blueprint-Third-Edition.pdf), [LCS 2030 Climate Action Plan](https://irda.com.my/wp-content/uploads/2025/12/IRDA-LCS-Final-Report-2022.10.20-Full.pdf), [19.7% reduction](https://www.thestar.com.my/metro/metro-news/2021/12/08/irda-marks-197-reduction-in-greenhouse-gas-emission)
- Document AI: [LayoutLM paper](https://arxiv.org/pdf/1912.13318), [LayoutLMv3 on receipts](https://huggingface.co/Theivaprakasham/layoutlmv3-finetuned-wildreceipt)

<p align="center"><sub>All company, bill, regional and financial records in this demo are synthetic. Built for a hackathon; not financial, engineering or regulatory advice.</sub></p>
