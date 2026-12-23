# CloudWise

## 1. Project overview

CloudWise compares workload costs, scaling behavior, and cloud deployment fit for ABES Engineering College.

## 2. System parameters + config file path

All rate-card and simulation constants have one source of truth: [`config/cloudwise.config.js`](./config/cloudwise.config.js).

- Target utilization: 70%; minimum fleet: 1 instance; scale changes take effect after 1 hour.
- Cost horizon: 30 days / 720 hours; workload curve: 24 hourly RPS values repeated across the month.
- ABES card: IaaS Small / Medium / Large at ₹4 / ₹8 / ₹16 per hour and 100 / 200 / 400 RPS; Reserved IaaS is 40% off for 720 hours; PaaS ₹6/hour at 150 RPS; SaaS ₹150/user/month.
- On-premise: ₹2,40,000 Large VM purchase amortized over 36 months, plus ₹3,000/month power and upkeep.
- Storage: ₹2/GB-month; transfer out: ₹5/GB.

Capacity is calculated as `max(1, ceil(RPS / (capacity × target utilization)))`. This deliberately uses division; the source problem's Page 1 formula contains a `+` typo where `/` is required. Costs show compute, storage, and transfer separately. A 24-hour profile is repeated for all 30 days when calculating hourly cloud compute. Reserved IaaS holds the daily peak for all 720 hours.

## 3. Technical architecture

The application is a stateless React/Vite browser client, an Express JSON API, shared pure JavaScript calculation modules, and Neon Postgres for saved scenarios. The requested architecture diagram companion is `cloudwise_architecture_diagram.pdf`; that PDF was not present in the starting workspace, so add the final diagram at the repository root before submission.

| Layer | Implementation | Service/deployment model |
|---|---|---|
| Presentation | React + Vite static assets; no browser storage | Delivered from a public CDN (public cloud). The UI supports public, private, hybrid, and community deployment comparisons as decision concepts. |
| API / compute | Stateless Express handlers; estimate runs without the database | IaaS when OS access is needed, PaaS for bursty managed runtimes, or SaaS for steady low-operations workloads. Host on a public serverless/free service; a hybrid topology can keep protected campus systems on-premise. |
| Persistence | Neon Postgres with a small connection pool and JSONB scenario inputs/results | Managed database PaaS in a public cloud. The app does not depend on database availability for `/health` or `/api/estimate`. |

`shared/engine.js` is imported by both API and frontend code so the displayed model and server estimate use the same formulas. The API has no local file writes, session store, or in-memory scenario store; scenarios persist only in Postgres.

## 4. Proof of zero cost (no card / no paid plan)

CloudWise makes no paid API calls and requires no AI key, cloud-vendor billing SDK, or paid plan. The optional plain-English helper uses a deterministic local keyword parser. Runtime components can be deployed on approved no-cost tiers: static frontend on Vercel or Netlify, API on a qualifying free serverless/Render tier, and database on Neon Free.

Before deploying, select only free plans, disable paid add-ons, and confirm the provider's current no-card eligibility, quotas, inactivity/sleep behavior, and region restrictions. Provider terms can change; the application itself does not upgrade a plan or incur usage charges on your behalf. Free quotas may be exceeded by real traffic, so monitor usage and do not enter a payment method if the submission must remain strictly card-free.

## 5. Scaling to 800 users

The College ERP preset models 800 users and a 24-hour request curve. User count is not treated as an RPS multiplier: replace the preset's RPS values with measured or defensible peak-hour estimates for the actual 800-user workload. The estimator selects the smallest ABES IaaS tier that supports the peak at target utilization, then scales instance count; a one-hour scale-up delay and any resulting SLA breach are visible in the chart.

For deployment, keep API replicas stateless, set the frontend API URL to the deployed API origin, and use Neon’s pooled connection string. The API pool is capped at five connections per process; account for replica count and the Neon plan's connection limits before increasing replicas. Load-test the intended traffic, watch free-tier quotas and cold starts, and use a paid capacity plan only if the no-cost limits are insufficient.

## 6. Setup & API

### Local setup

1. Install Node.js 20 or newer.
2. The Neon CLI link stores credentials in the ignored root `.env.local`; the backend loads it automatically. Set `ROLL_NO` and any other local backend options in `backend/.env` (copy `.env.example`). If not using the Neon CLI, put `DATABASE_URL` in `backend/.env`.
3. Run `db/schema.sql` once against the linked Neon project.
4. Run `npm install` and `npm run dev` in `backend/` (API on port 3001).
5. In `frontend/`, copy `.env.example` to `.env`, keep or set `VITE_API_URL=http://localhost:3001`, run `npm install`, then `npm run dev`.

The backend environment keys are `PORT`, `DATABASE_URL`, `ROLL_NO`, `COMMIT_SHA`, and `CORS_ORIGIN`. The frontend key is `VITE_API_URL`. Examples are in [`backend/.env.example`](./backend/.env.example) and [`frontend/.env.example`](./frontend/.env.example); never commit real environment files or secrets. The root `.env.local` generated by Neon is ignored by Git.

### API

- `GET /health` → `roll_no`, `problem: 2`, and a seven-character `commit`; does not access the database.
- `GET /` → API status and endpoint guidance; does not access the database.
- `POST /api/estimate` → full recommendation, 30-day model cost breakdown, 24-hour elasticity simulation, break-even calculation, and reserved/on-demand optimizer. JSON fields: `rps` (exactly 24 finite non-negative numbers), `users`, `storageGb`, `transferOutGb` (finite non-negative numbers), `osLevelControl`, and `onCampusData` (booleans).
- `POST /api/scenarios` → validates the same workload, computes the estimate, and saves the name, input, and result in Neon; returns the saved record and UUID.
- `GET /api/scenarios` → latest 100 saved scenario names and timestamps.
- `GET /api/scenarios/:id` → shareable saved scenario; malformed UUID returns 400 and a missing record returns 404.

Validation errors return 400 JSON; database-not-configured errors return 503 JSON; unexpected server errors return 500 JSON. Estimates do not require Neon, but scenario operations do.

### Deployment checklist

1. Apply `db/schema.sql` to the Neon database and set backend `DATABASE_URL` to its pooled connection string.
2. Deploy `backend/` as a Node service/function; set `PORT` if needed, `CORS_ORIGIN` to the frontend origin, and `COMMIT_SHA` / `ROLL_NO` as available. For Vercel, use `backend/` as the project root and its included `vercel.json`; for Render, start with `npm start`.
3. Deploy `frontend/` as a Vite static site with build command `npm run build`, output directory `dist`, and `VITE_API_URL` set to the API base URL. The frontend includes Vercel and Netlify SPA fallback configuration.
4. Verify `/health`, `/api/estimate`, scenario persistence, and `/scenario/:id` from the public deployment.
5. Confirm both hosts and Neon remain on approved free tiers, then review provider quotas and usage dashboards.

## 7. Important links

- Project repository: add the submitted GitHub repository URL.
- Live demo: add the deployed frontend URL.
- API health: append `/health` to the deployed API URL.
- Architecture diagram: `cloudwise_architecture_diagram.pdf` (submission companion file).
- Neon Postgres: <https://neon.tech/>
- Vercel deployment: <https://vercel.com/docs>
- Netlify deployment: <https://docs.netlify.com/>

## 8. Declaration + AI tools used

**Declaration:** CloudWise is an educational cost-estimation and decision-support tool for the ABES Engineering College Cloud Hackathon 2026, Fundamental Cloud Computing 25VA302, Problem 2. Its estimates follow the supplied ABES rate card and are not a cloud provider quote. The submitting team should verify assumptions, deployment links, free-tier eligibility, and results before submission.

**AI tools used:** Copilot SDK in VS Code assisted with implementation and documentation. The team should review and test generated work before declaring it final.
