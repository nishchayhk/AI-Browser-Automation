# AI Browser Automation

AI-assisted browser automation for mapping company profile data to website forms. The project includes a React dashboard, an Express API, a MongoDB-backed job store, a Redis/BullMQ worker, and local demo forms for testing.

> **Important:** Automation fills and verifies form fields, but does not submit forms. If a CAPTCHA or other human verification is detected, the worker can pause for manual assistance when running a visible browser.

## Features


- Manage a company profile and select built-in or custom target websites.
- Inspect forms, map fields to profile data, fill them, and verify the results.
- Queue automation jobs and view their status and history in the dashboard.
- Save screenshots and field-level results under `artifacts/screenshots/`.
- Exercise single-step, multi-step, form-variation, and human-verification demos.
- Validate target URLs and block requests to restricted internal hosts.

## Requirements

- Node.js and npm
- Docker with Docker Compose, or local MongoDB and Redis services
- An OpenAI API key for AI-assisted field mapping
- Chromium for Playwright browser automation

## Getting started

Run these commands from the repository root.

1. Install dependencies:

   ```powershell
   npm ci
   npm ci --prefix frontend
   npx playwright install chromium
   ```

2. Create the local environment file and start MongoDB and Redis:

   ```powershell
   Copy-Item .env.example .env
   docker compose up -d
   ```

3. Edit `.env` and set `OPENAI_API_KEY` to your API key. The example file includes the local MongoDB connection string and the default OpenAI model.

4. Start the API, automation worker, and frontend in separate terminals:

   ```powershell
   npm run dev:api
   ```

   ```powershell
   npm run worker:automation
   ```

   ```powershell
   npm --prefix frontend run dev
   ```

   Open the local URL printed by Vite (typically `http://localhost:5173`). The API listens on port `5000` by default, and the frontend uses `http://localhost:5000/api` unless configured otherwise.

## Configuration

The root `.env` file is loaded by the backend and demo servers. Common settings:

| Variable | Purpose | Default |
| --- | --- | --- |
| `MONGODB_URI` | MongoDB connection string | `mongodb://127.0.0.1:27018/ai_browser_automation` |
| `REDIS_URL` | Redis connection string for the job queue | `redis://127.0.0.1:6379` |
| `OPENAI_API_KEY` | API key used for AI-assisted field mapping | Not set |
| `OPENAI_MODEL` | OpenAI model for field mapping | `gpt-4.1-mini` |
| `PORT` | Backend API port | `5000` |
| `DEMO_PORT` | Directory demo port | `4173` |
| `CAPTCHA_DEMO_PORT` | CAPTCHA demo port | `4176` |
| `BROWSER_HEADLESS` | Set to `false` to show the browser and allow manual verification | Headless |

To change the frontend API URL, set `VITE_API_URL` in `frontend/.env.local`, for example:

```env
VITE_API_URL=http://localhost:5000/api
```

The multi-step and form-variation demos use fixed ports `4175` and `4174`, respectively.

## Local form demos

Each demo server runs independently. Start one or more in separate terminals:

```powershell
npm run demo
npm run dev:variation
npm run dev:multi-step
npm run dev:captcha
```

The directory, multi-step, and CAPTCHA demo URLs are included in the built-in target catalog. The form-variation demo is available for testing but is disabled in that catalog by default. Some demos are only used by browser test scripts; the main dashboard is served separately by Vite.

For manual CAPTCHA assistance, set `BROWSER_HEADLESS=false` in `.env` and restart the worker. The CAPTCHA demo is local and is intended only to exercise the pause/resume flow.

## Useful commands

| Command | Description |
| --- | --- |
| `npm run typecheck` | Type-check the backend and demo-site TypeScript |
| `npm run build` | Compile the backend and demo sites to `dist/` |
| `npm --prefix frontend run build` | Type-check and build the frontend |
| `npm --prefix frontend run lint` | Lint the frontend |
| `npm run test:field-mapper` | Run field-mapper checks |
| `npm run test:ai-mapper` | Run AI mapper checks |
| `npm run test:form-filler` | Run form-filler checks |
| `npm run browser:demo` | Run the directory browser demo |
| `npm run browser:multi-step` | Run the multi-step browser test |
| `npm run browser:multi-site` | Run the multi-site browser runner |

## API overview

The API base path is `/api`. It exposes:

- `GET /health` - health check
- `GET`, `POST`, and `PUT /company-profile` - read and manage the company profile
- `GET /target-websites` and related routes - manage target websites and selections
- `POST /automation/start` - enqueue an automation job
- `GET /automation/history` and `GET /automation/:jobId` - inspect automation jobs

The automation worker must be running to process queued jobs.
