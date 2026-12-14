# SkillBridge

SkillBridge contains a Next.js client, an Express API, a FastAPI AI service, and a PostgreSQL database contract. Google Gemini is the only generative AI provider.

## Local setup

Requirements: Node.js 24 or newer, PostgreSQL 15 or newer, Python 3.14+, `uv`, and a Gemini API key.

1. Configure `DATABASE_URL`, `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET`, and `PORT` in `back-end/.env`. Keep credentials out of source control.
2. From `back-end`, install packages, emit the database contract, and initialize the schema:

   ```cmd
   npm install
   npm run contract:emit
   npx prisma db init
   npm run dev
   ```

   For an existing database, apply the schema changes with the repository's Prisma migration workflow before starting the API.
3. In a separate Command Prompt, configure Gemini and start the private AI service. Set the demo flag only for fictional sample data:

   ```cmd
   cd /d C:\Users\Pratham\Desktop\100xdevs\project\skillBridge\ai-engin
   set GEMINI_API_KEY=YOUR_GEMINI_API_KEY
   set GEMINI_MODEL=gemini-2.5-flash
   set ALLOW_SYNTHETIC_DATA_TO_GEMINI=true
   uv sync
   uv run uvicorn main:app --host 127.0.0.1 --port 8000
   ```

   These `set` values apply to that Command Prompt and its child process. Restart FastAPI after changing them. Do not put the API key in frontend code or commit it.
4. In another terminal, start the frontend with `npm run dev` from `frontend`. Its default API URL is `http://localhost:3001`; set `NEXT_PUBLIC_API_URL` if the backend uses another port.

## AI and data boundaries

- Gemini is the only generative AI provider. Resume analysis and personalized roadmaps send extracted resume text and skill-gap inputs to Gemini **only** when `ALLOW_SYNTHETIC_DATA_TO_GEMINI=true` and the user confirms the data is fictional in the UI. Leave the flag unset for real or uncertain data; those requests are rejected and there is no Ollama fallback.
- The resume and roadmap pages warn that their data goes to Google and require a per-request synthetic-data confirmation. Never use these features with a real person's resume or profile.
- Public job-description ingestion requires an administrator's confirmation that the source is public and non-confidential. Email and phone-like contact details are redacted; the source URL and submitter identity are not sent to Gemini. Raw job-description text is not stored.
- Assessment generation sends only a benchmark skill name to Gemini. Readiness scoring and assessment grading remain deterministic server-side calculations.
- AI output is validated against structured schemas. PDF resumes are limited to 5 MB and 50 pages. Scanned/image-only PDFs require OCR and are rejected when no text can be extracted.

## Industry benchmark workflow

Role options are loaded from persisted role benchmarks. Seeded catalog roles and roles created by public job-description ingestion are available; `sourceCount` tracks ingested sources and does not determine whether a seeded benchmark is selectable. An administrator can add further role benchmarks in the College page using public job descriptions. Benchmark skills and proficiency targets are extracted with Gemini and aggregated across distinct job-description sources.

Benchmark ingestion requires either an `ADMIN` institution membership or a matching `BENCHMARK_ADMIN_EMAIL` value in the backend environment. Institution creation and membership administration must be provisioned by a trusted administrator; the environment setting is available to bootstrap benchmark curation without adding a public self-assignment route.

To provision the first college administrator, set `ADMIN_EMAIL`, `ADMIN_PASSWORD` (at least 12 characters), `ADMIN_NAME`, `INSTITUTION_NAME`, and `INSTITUTION_CODE` in `back-end/.env`, then run `npm run admin:setup` from `back-end`. This creates or reuses the institution and administrator membership without changing an existing account's password. Additional administrators use the single `/register` page, select the administrator account type, and provide a strong `ADMIN_REGISTRATION_SECRET` invitation plus an existing institution code. The backend assigns RBAC membership only after validating both; target-role choices are made later in the student dashboard, not during registration. Administrators sign in at `/admin/login`; the portal includes institution analytics, searchable student profiles, activity details, CSV export, and enrollment. Enrolled students must have registered first.
To provision the first college administrator, set `ADMIN_EMAIL`, `ADMIN_PASSWORD` (at least 12 characters), and `INSTITUTION_NAME` in `back-end/.env`, then run `npm run admin:setup` from `back-end`. `ADMIN_NAME` and `INSTITUTION_CODE` are optional; the name is derived from the email and the code from the institution name. This creates or reuses the institution and administrator membership without changing an existing account's password. Additional administrators use the single `/register` page and select the administrator account type. Set `ADMIN_REGISTRATION_EMAILS` to a comma-separated allowlist of staff email addresses, then provide an institution name and code during registration. The backend assigns RBAC membership only to an allowlisted email and creates the institution if that code does not exist; there is no invitation-code field. Students choose a target role later from the dashboard. Administrators sign in at `/admin/login`; the portal includes institution analytics, searchable student profiles, activity details, CSV export, enrollment, team management, and benchmark curation. Enrolled students must have registered first.

After benchmarks exist, users can choose an available role, upload a fictional resume, generate generic skill assessments, and create personalized 4–8 week roadmaps. A second roadmap can be generated after all steps in the current one are complete. Roadmap steps include curated links to relevant documentation. Institution analytics and student roster/enrollment require an `ADMIN` membership and are restricted to that administrator's institution.

Proficiency values use `0.0`–`1.0`. For each requirement, verified proficiency is used when present; otherwise the claimed level is discounted to `0.7 × claimed`. Readiness is the weighted effective proficiency divided by weighted target proficiency, expressed as a percentage and capped at 100. An empty benchmark denominator yields zero. Gap priority is `(gap × role weight × demand frequency) / max(learning difficulty, 0.1)`.

## Verification

```cmd
cd back-end
npm test

cd ..\ai-engin
uv run python -m unittest -v

cd ..\frontend
npm run lint
npm run build
```

Gemini calls are mocked in Python unit tests; tests do not require API credentials and do not start a service.

## Prisma contract

The source contract is `src/prisma/contract.prisma`. After changing it, run `npm run contract:emit` to regenerate `src/prisma/contract.json` and `src/prisma/contract.d.ts`. Apply schema changes to PostgreSQL using the Prisma migration workflow before running the API against an existing database.

If the API reports `CONTRACT.SIGNATURE_MISMATCH`, stop and rebuild/restart the backend so the running process loads the latest emitted contract. Check the live database with `npx prisma db verify` from `back-end`; if verification reports schema drift, review and apply the pending Prisma migration before restarting. Do not use `db init` or reset to work around a signature mismatch on an existing database.
