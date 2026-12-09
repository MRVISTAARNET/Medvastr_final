# Medvastr

Medical apparel e-commerce platform with a Next.js storefront and a Spring Boot API.

## Technology

- Frontend: Next.js 16, React 19, TypeScript, Tailwind CSS
- Backend: Spring Boot 3, Java 17, Maven
- Database: MySQL (H2 for backend tests)
- Integrations: Razorpay, Shiprocket, Delhivery, AWS S3, email, SMS and WhatsApp

## Requirements

- Node.js 20.9 or newer and npm
- Java 17
- MySQL for local backend development

## Frontend setup

From the repository root, copy `.env.example` to `.env.local` and set the API URL
and public Razorpay key for the environment you intend to use.

```powershell
Copy-Item .env.example .env.local
npm ci
npm run dev
```

Or, on macOS/Linux:

```sh
cp .env.example .env.local
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Set
`NEXT_PUBLIC_API_URL` to the backend API base URL (including `/api`). The
Razorpay key in the frontend is a public key only; never put a Razorpay secret
or other private credential in a `NEXT_PUBLIC_*` variable.

## Backend setup

Configure a local MySQL database and the backend environment variables described
in [backend/PRODUCTION_ENV_GUIDE.md](backend/PRODUCTION_ENV_GUIDE.md). Do not
commit credentials or share local environment files.

From the repository root:

```powershell
Set-Location backend
.\mvnw.cmd spring-boot:run
```

On macOS/Linux, run `cd backend && ./mvnw spring-boot:run`. The backend listens
on port 5000 by default. Keep the frontend and backend running in separate
terminals.

On Windows, run `.\build-and-deploy.ps1` from the repository root to create an
Elastic Beanstalk application bundle. Configure the required production
environment variables in Elastic Beanstalk before deploying; see
[backend/PRODUCTION_ENV_GUIDE.md](backend/PRODUCTION_ENV_GUIDE.md).

## Checks

```sh
npm run lint
npm run build
npx playwright install chromium
npx playwright test
```

Run backend tests from the `backend` directory with `./mvnw test` (Windows:
`.\mvnw.cmd test`).

## Project layout

- `src/app`: storefront, account, admin and API routes
- `src/components`, `src/context`, `src/lib`, `src/types`: frontend modules
- `backend/src`: Spring Boot API and tests
- `db`: database assets
- `tests`: Playwright end-to-end tests

## Handoff notes

The source archive intentionally excludes `.git`, dependency folders, build
outputs, local environment files, and deployment bundles. Install dependencies
and configure environment-specific services after extracting it. Production
credentials and customer data must be transferred through an approved secure
channel, not in this ZIP.
