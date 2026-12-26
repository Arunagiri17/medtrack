# MedTrack

Hospital equipment maintenance: calibration dates, breakdown tickets and a full service history for
every device, one QR scan away. **All data is fictional and resets nightly. Never enter patient data.**

- Web app: https://medtrack.arunagiri.dev (after the first deployment)
- Demo roles: admin, technician and ward staff, with one-click sign-in

## How it works

```mermaid
flowchart LR
  B[Browser] --> P[Next.js static site<br/>GitHub Pages]
  B --> C[CloudFront] --> L[FastAPI on Lambda] --> N[(Neon Postgres)]
  S[EventBridge Scheduler] -- nightly reset --> L
```

| Role | Can do |
|---|---|
| Ward staff | View everything, report breakdowns |
| Technician | Also take tickets, fix them and record service |
| Admin | Also register and retire devices, assign anyone |

## Pipeline

```mermaid
flowchart LR
  PR[Pull request] --> CI[Lint, tests, SonarQube,<br/>Gitleaks, Trivy, browser tests]
  CI --> M[Merge to main] --> S[Staging: migrate, release,<br/>browser tests]
  S --> A{Approval} --> D[Production API] --> W[Web app]
  D -. unhealthy .-> R[Previous version restored]
```

- The same zip file goes to staging and production.
- Each new Lambda version is tested before visitors reach it. If the public check then fails, the
  `live` alias returns to the previous version.
- GitHub signs in to AWS with short-lived OIDC tokens. No AWS keys are stored.
- A rollback restores code, not the database, so **every migration must also work with the previous
  release**. Add columns first and remove old ones in a later release.

## Design choices

- **Sign-in** uses an HttpOnly, SameSite cookie, so page scripts can't read the token.
- **Device rows are locked during changes**, so two people closing tickets at once can't leave a
  device with the wrong status.
- **Audit events are saved in the same transaction** as the change they describe.
- **Overlapping breakdowns** on one device count once towards downtime.
- **Secrets** are read from SSM Parameter Store and are not in the code or Terraform. The one
  exception is the CloudFront origin secret, which is in the private Terraform state.

## Run it locally

Needs Docker and Node.js 20.9 or newer.

```bash
docker compose up -d --build       # Postgres and API on http://localhost:8000/docs
cd frontend
cp .env.example .env.local
npm ci
npm run dev                        # http://localhost:3000
```

## Tests

API tests, with Python 3.14, from `backend`:

```bash
docker compose exec db createdb -U medtrack medtrack_test   # First time only
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
pytest
```

Browser tests, from `frontend`, with the API running. Set `NEXT_PUBLIC_API_URL` to
`http://localhost:3100/api` for the build, then:

```bash
npm run build && npm run e2e
```

To deploy it, follow [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
