# <img src="frontend/public/favicon.svg" width="32" alt=""> Give-AID · Rooted Together

**A bilingual web platform for NGO fundraising and volunteer coordination**

Give-AID lets people discover community campaigns, make simulated donations, apply to volunteer and follow the outcome of each action. NGO staff can review applications, manage public content and reconcile contributions. The interface supports English and Vietnamese.

**[Project report · 94 pages](output/pdf/Give-AID/Give-AID-Complete.pdf)** · [Run locally](#run-locally) · [Demo walkthrough](#demo-walkthrough) · [Architecture](#architecture) · [Testing](#testing) · [Documentation](#documentation)

> [!IMPORTANT]
> This academic project uses **MockCard** for simulated USD payments and **Mailpit** for local email delivery. A monthly pledge records a preference and does not schedule future charges. Use synthetic accounts and test card data only.

## Project scope

A campaign can be visible after it stops accepting donations. A volunteer can submit an application without being accepted. Give-AID models these decisions separately so that the public page, member history and administrative records can show the correct outcome.

| Role | What the user can do | Starting point |
| --- | --- | --- |
| Visitor | Explore campaigns, programmes and partner organisations, contact the help desk and open a private receipt link. | [Home](http://localhost:5173/) |
| Member | Make a mock donation, review receipts, register for programmes and apply for philanthropist status. | [Profile](http://localhost:5173/profile) |
| Philanthropist | Prepare campaign proposals, submit owned drafts for review and view personal contributions and sponsored campaign results separately. | [Philanthropist hub](http://localhost:5173/philanthropist) |
| Administrator | Review applications, manage campaigns and content, reconcile gifts, respond to enquiries and manage permitted account operations. | [Admin dashboard](http://localhost:5173/admin) |

### Business rules

- **Campaigns.** A gift requires an approved, visible, active campaign within its UTC donation window. Pausing stops checkout. Completing a campaign keeps its results public. Archiving hides it.
- **Donations.** Signed-in members can give USD 1–100,000 per mock transaction. New gifts carry no processing fee. The service counts successful gifts and legacy completed gifts toward campaign totals.
- **Retries.** If the response is lost, an identical retry with the same account and idempotency key returns the recorded outcome. Reusing that key for different payment details can return HTTP 409.
- **Privacy.** A public anonymity preference does not remove the sign-in requirement. A transaction code alone does not grant an unrelated visitor access to a receipt.
- **Volunteering.** A member can register once per programme. Approval rechecks the host, programme status and end date. Staff can still decline a pending request after registration closes.

## Run locally

Use **Windows with PowerShell 7**, the **.NET 10 SDK**, **Node.js 24** with npm, and **Docker Desktop** running Linux containers with Docker Compose. Run the commands below from the repository root.

### 1. Check the environment

```powershell
dotnet --version
node --version
npm --version
docker info --format '{{.ServerVersion}}'
docker compose version
```

The simplest setup leaves port `1433` free so the launcher can start SQL Server 2022 in Docker. If a native SQL Server is already listening there, the launcher can use it. That path requires `sqlcmd` and a Windows account with permission to initialise the project databases. Use a dedicated development instance.

### 2. Start the application

```powershell
pwsh -NoProfile -File ./start.ps1
```

The [launcher](start.ps1) installs missing frontend dependencies, creates a local `.env` if needed, starts infrastructure, initialises the databases and applies migrations. It then builds the solution, starts the five .NET processes and launches Vite. The first run may take several minutes while Docker downloads images.

If another checkout already owns the default Give-AID containers, the launcher assigns this copy its own Docker volumes and SQL Server. Use [the second login page](http://localhost:15173/login) and [its Mailpit inbox](http://localhost:18025/) in a separate browser profile to avoid sharing localhost cookies. Keep the generated `.env` for restarts. Run `stop.ps1` from the same folder before using the isolated demo or browser tests on these ports.

Review the health messages before starting the demo. Keep `.env` private. The [environment example](.env.example) documents configuration names.

| Local endpoint | Purpose |
| --- | --- |
| [Web application](http://localhost:5173/) | Open the English or Vietnamese interface. |
| [API gateway health](http://localhost:5169/health) | Confirm that the gateway responds. |
| [Mailpit inbox](http://localhost:8025/) | Read verification links, reset messages, receipts and volunteer decisions. |
| [RabbitMQ management](http://localhost:15672/) | Inspect broker activity with the configured local credentials. |

### 3. Sign in

**For examiners**, open [Sign in](http://localhost:5173/login) after running `start.ps1`. Choose **Member**, **Philanthropist** or **Admin**. All three accounts open the [home page](http://localhost:5173/) by default. Sign out before switching roles or use separate browser profiles.

Quick sign-in is enabled by default in local Development. The three demo accounts use the project's local database. Changes persist across restarts, and the launcher generates fresh passwords at startup. Anyone using this local login page can access the admin dashboard. Use sample data only, keep the server private and set `SEED_DEMO_DATA=false` in the root `.env` before startup to disable development seeding and the buttons.

For a disposable database, [run-demo.cmd](run-demo.cmd) remains optional. Open [the isolated login page](http://localhost:15173/login) in a private window and press **Ctrl+C** in its terminal to discard that session.

Create a member account at [Register](http://localhost:5173/register) using an address such as `demo.member@example.test`. Open the verification message in Mailpit, follow its link and [sign in](http://localhost:5173/login).

The [development seed](database/seeds/01_IdentityDb_DevelopmentSeed.sql) creates a separate `admin@eproject.com` account. Quick sign-in uses its own administrator account.

### 4. Stop the application

```powershell
pwsh -NoProfile -File ./stop.ps1
```

The [shutdown script](stop.ps1) stops the project processes and Compose services. Use it after the demo, before starting another local instance.

## Demo walkthrough

Use separate member and administrator sessions so changes can be checked from both sides.

| Step | Action | Expected result |
| --- | --- | --- |
| 1. Discover | Open [Campaigns](http://localhost:5173/campaigns) and select an active campaign within its donation window. | The campaign details and donation action are available. |
| 2. Donate | Sign in as a member, enter USD 25 and use the sample card option. Confirm once. | The receipt shows USD 25 with no processing fee. The gift appears in the member’s history. |
| 3. Track | Open the receipt link from Mailpit in a private browser window. | The tracking page shows the donation outcome without exposing donor contact details. |
| 4. Volunteer | Open [Programmes](http://localhost:5173/programmes), choose an eligible programme and apply. | The application appears as pending in **Profile → Registered Events**. |
| 5. Review | As an administrator, open [Programme management](http://localhost:5173/admin/programmes), select the registration count and approve the application. | The member sees the updated status and a decision email arrives in Mailpit. |
| 6. Check a boundary | Pause a dedicated demo campaign in [Campaign management](http://localhost:5173/admin/campaigns), then revisit checkout as the member. | New gifts are blocked. The earlier receipt remains available. Resume the campaign after the demonstration. |

## Architecture

The React client sends API calls through a YARP gateway. Each service owns its SQL Server database. Identity, Donation and Content save outgoing events to a local outbox. MassTransit relays them through RabbitMQ to Notification, which tracks delivery attempts and sends email.

```mermaid
flowchart TB
    Web["React web client"] --> Gateway["YARP API gateway"]
    Gateway -. Rate limits .-> Redis[("Redis")]
    Gateway --> Identity["Identity API"]
    Gateway --> Donation["Donation API"]
    Gateway --> Content["Content API"]
    Identity --> ID[("IdentityDb")]
    Donation --> DD[("DonationDb")]
    Content --> CD[("ContentDb")]
    Identity & Donation & Content -->|Outbox events| MQ["RabbitMQ"]
    MQ --> Notify["Notification API"]
    Notify --> ND[("NotificationDb")]
    Notify --> Mail["Mailpit · local SMTP"]
```

| Component | Responsibility | Local port |
| --- | --- | --- |
| [Frontend](frontend/) | React 19, TypeScript, Vite, Tailwind CSS and TanStack Query | 5173 |
| [API gateway](backend/Gateway/ApiGateway/) | Routing, authentication policies and Redis-backed request limits | [5169](http://localhost:5169/health) |
| [Identity](backend/Services/Identity/) | Accounts, sessions, roles, permissions and philanthropist reviews | [5131](http://localhost:5131/health) |
| [Donation](backend/Services/Donation/) | Campaign lifecycle, mock payments, tracking and financial summaries | [5141](http://localhost:5141/health) |
| [Content](backend/Services/Content/) | NGOs, programmes, registrations, public pages, partners, galleries and enquiries | [5151](http://localhost:5151/health) |
| [Notification](backend/Services/Notification/) | Event consumption, duplicate detection and email delivery | [5121](http://localhost:5121/health) |

The [database scripts](database/) and [migrations](database/migrations/) define the four stores. User IDs carried between services are logical references. The `Causes` table in `DonationDb` owns fundraising campaigns, while `ContentDb.Causes` supports NGO classification.

**Entity diagrams** · [Identity](docs/erd/IdentityDb.mmd) · [Donation](docs/erd/DonationDb.mmd) · [Content](docs/erd/ContentDb.mmd) · [Notification](docs/erd/NotificationDb.mmd)

## Testing

### Run the checks

For a fresh checkout, run `npm ci --prefix frontend` before the frontend checks if the launcher has not installed dependencies. Keep Docker running for the integration and browser suites.

```powershell
# Build the solution and run both .NET test projects
dotnet build backend/eProject.slnx -c Release
dotnet test backend/eProject.slnx -c Release --no-build

# Check the client and generate the production bundle
npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm --prefix frontend test
npm --prefix frontend run build

# Install Chromium once, then run the isolated browser suite
Push-Location frontend
npx playwright install chromium
Pop-Location
npm --prefix frontend run e2e:isolated
```

The isolated runner creates temporary services and test accounts. Run one browser suite at a time. The [automation runbook](docs/AUTOMATION_TEST_RUNBOOK.md) describes prerequisites, test batches and report locations. The [CI workflow](.github/workflows/ci.yml) defines secret scanning, backend tests, frontend checks and Playwright jobs.

### Recorded results · 23 December 2026

These figures describe the local runs documented in the [test report](output/pdf/Give-AID/03-Test-Cases-and-Results.pdf). They are separate from the CI status of any later commit.

| Suite | Passed / executed | Notes |
| --- | ---: | --- |
| .NET unit tests | 245 / 245 | Release build |
| .NET integration tests | 409 / 409 | Disposable infrastructure |
| Vitest | 400 / 400 | 42 test files |
| Automation planner | 14 / 14 | Test inventory and scheduling |
| Playwright Chromium, full run | 203 / 206 | Two rate-limited setup requests and one connection failure |
| Playwright Chromium, focused rerun | 8 / 8 | Three previous failures, four related checks and one new scenario |

The focused rerun passed all three previously failing cases. A single full run of all 207 browser scenarios on the final build remains unverified. The project also leaves production SMTP delivery and the three-second response-time target for separate validation.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Startup reports an unhealthy service | Open the service’s health link above and inspect its output in `.logs/`. Check Docker and local port conflicts. |
| Database setup fails | Check which process owns port `1433`. For native SQL Server, verify `sqlcmd` and Windows permissions. |
| Sign-in is blocked after registration | Confirm the address through Mailpit. Check that the browser is using the same local environment. |
| A receipt email is delayed | Check donation history first. A committed gift can appear before its email arrives. Inspect Mailpit and the notification worker before trying another payment. |

## Documentation

The English submission consists of three volumes. The [complete PDF](output/pdf/Give-AID/Give-AID-Complete.pdf) combines them with linked contents. The [submission archive](output/pdf/Give-AID-English-Report.zip) also includes the editable Mermaid diagrams.

| Volume | Pages | Contents |
| --- | ---: | --- |
| [01 · Project report](output/pdf/Give-AID/01-Project-Report.pdf) | 24 | Problem definition, scope, use cases, architecture, interface walkthrough and 20 acceptance criteria |
| [02 · Technical reference](output/pdf/Give-AID/02-Technical-Reference.pdf) | 36 | Entity relationships, SQL dictionary, 95 HTTP actions, deployment and recovery |
| [03 · Test cases and results](output/pdf/Give-AID/03-Test-Cases-and-Results.pdf) | 34 | Test procedures, execution evidence, retest history and 29 handover checks |

### Supporting material

- [Project requirements and original report](docs/PROJECT_REPORT.md) · [Database documentation](docs/DATABASE_DOCUMENTATION.md)
- [Campaign lifecycle](docs/CAMPAIGN_LIFECYCLE.md) · [Business flow audit](docs/BUSINESS_FLOW_AUDIT.md)
- [Testing documentation](docs/TESTING_DOCUMENTATION.md) · [Automation coverage](docs/AUTOMATION_COVERAGE.md)
- [Demo script](docs/DEMO_SCRIPT.md) · [Deployment, backup and restore guide](docs/DEPLOYMENT_GUIDE.md)
