# eProject — Give-AID NGO Platform (*Rooted Together*)

> Nền tảng Quản lý Quyên góp và Hoạt động Tổ chức Phi Chính phủ (NGO) xây dựng trên kiến trúc .NET 10 Microservices, YARP API Gateway, Database-per-service và React 19 Client.

---

## 📚 Tài liệu dự án & Hồ sơ Bàn giao

* 📄 **[Báo cáo Đồ án 13 mục (docs/PROJECT_REPORT.md)](./docs/PROJECT_REPORT.md)**
* 🗄️ **[Tài liệu Cơ sở dữ liệu & 4 ERD (docs/DATABASE_DOCUMENTATION.md)](./docs/DATABASE_DOCUMENTATION.md)** ([IdentityDb](./docs/erd/IdentityDb.mmd) · [DonationDb](./docs/erd/DonationDb.mmd) · [ContentDb](./docs/erd/ContentDb.mmd) · [NotificationDb](./docs/erd/NotificationDb.mmd))
* 🧪 **[Tài liệu Kiểm thử & Ma trận 29 Tiêu chí (docs/TESTING_DOCUMENTATION.md)](./docs/TESTING_DOCUMENTATION.md)**
* 🎤 **[Dữ liệu & Kịch bản Demo (docs/DEMO_SCRIPT.md)](./docs/DEMO_SCRIPT.md)**
* 🚀 **[Hướng dẫn Triển khai & Backup/Restore (docs/DEPLOYMENT_GUIDE.md)](./docs/DEPLOYMENT_GUIDE.md)**
* ✉️ **[Status Mail số 2 (docs/STATUS_MAIL_2.md)](./docs/STATUS_MAIL_2.md)**
* 🧭 **[Kế hoạch hoàn thiện và bàn giao](./docs/COMPLETION_PLAN.md)** · 🎨 **[Design System (DESIGN.md)](./DESIGN.md)** · 📜 **[Quy tắc AI (MASTER_RULE.md)](./MASTER_RULE.md)**

---

## 🏛️ Cấu trúc hệ thống

* **Frontend (`/frontend`)**: React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + TanStack Query v5 + i18n VI/EN (Cổng: `5173`), tích hợp `useDonationIdempotencyKey`.
* **API Gateway (`/backend/Gateway/ApiGateway`)**: YARP Reverse Proxy (.NET 10, Cổng: `5169`), xác thực JWT, chống giả mạo header `X-User-*`, **Redis 7** Distributed Rate Limiting (fail-closed ngoài Dev, đính kèm `Retry-After` khi HTTP `429`).
* **Identity Service (`/backend/Services/Identity/Identity.Api`)**: Đăng ký/Đăng nhập bắt buộc `EmailConfirmed`, `HttpOnly` Refresh Cookie rotation/reuse detection, Signed CSRF, Lockout 5/5, Password Policy 8 ký tự, RBAC/Permission & Phê duyệt Nhà từ thiện, Redis rate limiting (Cổng: `5131`, DB: `IdentityDb`).
* **Donation Service (`/backend/Services/Donation/Donation.Api`)**: Causes CRUD, Quyên góp USD giả lập (`[Authorize]`, `$1–$100.000`, Luhn/Expiry/CVV), `IdempotencyScope` (`user:<UserId>`) + HMAC-SHA256 v2 payload fingerprint (`409` conflict), retry collision, tra cứu công khai không PII qua SHA-256 token `/api/donations/track/{code}` và đã gỡ bỏ hoàn toàn `TrackingToken` khỏi response tạo mới & xoay vòng token (Cổng: `5141`, DB: `DonationDb`).
* **Content Service (`/backend/Services/Content/Content.Api`)**: NGOs, Programmes & đăng ký tham gia, 7 trang About CMS, Partners, Galleries và Queries Help Centre nhiều lượt trả lời (Cổng: `5151`, DB: `ContentDb`).
* **Notification Service (`/backend/Services/Notification/Notification.Api`)**: MassTransit + RabbitMQ consumers với **OutboxPayloadProtector** (AES-256-GCM AAD = `MessageId`), durable deduplication bắt buộc trên **CSDL riêng `NotificationDb`** (`ProcessedMessages` + Lease heartbeat `RenewLeaseAsync` + RowVersion CAS + `PermanentNotificationException` fail-fast không retry vào `DeadLettered`), `MailKitEmailSender` encode HTML/URL, timeout hữu hạn & bắt buộc TLS ngoài Development (Cổng: `5121`, DB: `NotificationDb`).
* **Hạ tầng Docker (`docker-compose.yml` / `docker-compose.prod.yml`)**: RabbitMQ (`5672`/`15672` với user cấu hình trong `.env`), **Redis 7** (`6379`), Mailpit Development (`1025`/`8025`), SQL Server 2022 (`1433` hoặc native Windows).

---

## 🚀 Khởi chạy nhanh (Development Local)

Yêu cầu **.NET 10 SDK**, **Node.js 24**, Docker Desktop và biến môi trường từ `.env`. Script `start.ps1` tạo `.env` từ [.env.example](./.env.example) nếu thiếu và giữ các khóa đã có khi khởi động lại.

```powershell
# Khởi chạy toàn bộ (RabbitMQ + Redis + Mailpit + SQL Server nếu chưa có + 5 Backend Services + Frontend)
.\start.ps1

# Dừng toàn bộ hệ thống sạch sẽ
.\stop.ps1

# Backup toàn bộ 4 DB (IdentityDb, DonationDb, ContentDb, NotificationDb) + Verify + Trial Restore
.\database\backup-databases.ps1 -TrialRestore
```

* **Frontend App:** http://localhost:5173
* **API Gateway:** http://localhost:5169
* **Mailpit Web UI (Dev only):** http://localhost:8025 *(Đợt kiểm thử hiện tại xác minh SMTP qua Mailpit Local; SMTP provider TLS Staging/Production chưa test thực tế)*
* **RabbitMQ Management UI:** http://localhost:15672 *(thông tin đăng nhập đọc từ `.env`, không dùng `guest/guest`)*
* **Tài khoản Admin:** `01_IdentityDb_Full.sql` không còn chứa seed demo; `admin@eproject.com` tách riêng sang [01_IdentityDb_DevelopmentSeed.sql](./database/seeds/01_IdentityDb_DevelopmentSeed.sql) (chỉ chạy ở `Development`). Staging/Production khởi tạo bằng `.\database\scripts\bootstrap-production-admin.ps1` — xem [DEPLOYMENT_GUIDE.md](./docs/DEPLOYMENT_GUIDE.md).

---

## 🧪 Kiểm thử, Health Checks & CI/CD

### Chạy Automated Tests

```powershell
# Build Release toàn bộ giải pháp
dotnet build backend/eProject.slnx -c Release --nologo

# Backend Unit & Consumer Tests (106/106 đạt) + XPlat Code Coverage
dotnet test backend/Tests/GiveAid.Tests/GiveAid.Tests.csproj -c Release --no-build --filter 'FullyQualifiedName!~Invitation&FullyQualifiedName!~InviteFriend' --collect:"XPlat Code Coverage" --logger "trx;LogFileName=unit-tests.trx"

# Backend Integration Tests (27/27 đạt — yêu cầu Docker Desktop cho Testcontainers SQL 2022/RabbitMQ/Redis/Mailpit)
dotnet test backend/Tests/GiveAid.IntegrationTests/GiveAid.IntegrationTests.csproj -c Release --no-build --filter 'FullyQualifiedName!~Invitation&FullyQualifiedName!~InviteFriend&FullyQualifiedName!~CleanupE2eScript_GuardsEnvironments' --logger "trx;LogFileName=integration-tests.trx"

# Frontend Lint, TypeCheck, Vitest (51/51 đạt) & Production Build
npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm --prefix frontend test -- --run --testNamePattern '^(?!.*[Ii]nvit(e|ation)).*$'
npm --prefix frontend run build

# Playwright Chromium (9/9 đạt, dùng stack thử nghiệm riêng và E2E_REQUIRE_ADMIN=true)
npm --prefix frontend run e2e -- --grep-invert '[Ii]nvit(e|ation)'
```

### Health Checks (`/health`)
Toàn bộ 5 Backend Services trả về HTTP `200 Healthy`:
* `http://localhost:5121/health` (`Notification.Api`)
* `http://localhost:5131/health` (`Identity.Api`)
* `http://localhost:5141/health` (`Donation.Api`)
* `http://localhost:5151/health` (`Content.Api`)
* `http://localhost:5169/health` (`ApiGateway`)

### GitHub Actions CI & Secret Scan
Workflow tại [.github/workflows/ci.yml](./.github/workflows/ci.yml) cấu hình 5 job (`secret-scan`, `backend-unit`, `backend-integration`, `frontend`, `e2e-playwright`) cho mỗi lần `push` hoặc Pull Request vào `main` / `develop`, dùng credential tạm tự sinh và lưu artifact `.trx`, `coverage.cobertura.xml`, Playwright report/traces mà không làm lộ secret. GitHub **Secret Scanning** & **Push Protection** đã bật trên repository; quét **Gitleaks** ghi nhận `0 leaks` trên toàn bộ 23 commits lịch sử Git; lượt chạy CI trên `develop` (commit `fe7b2e3`) đạt **5/5 jobs `success`** ([Push Run `46702463988`](https://github.com/HuyNguyen2610205/eProject/actions/runs/46702463988) · [PR Run `46702484910`](https://github.com/HuyNguyen2610205/eProject/actions/runs/46702484910)).
