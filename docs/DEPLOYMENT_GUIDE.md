# Hướng dẫn Triển khai, Vận hành & Backup/Restore (Deployment Guide) — Give-AID

**Phiên bản:** 2.4 (`F-01` → `F-05` Hardened)  
**Cập nhật:** 01/12/2026  
**Phạm vi:** Tách biệt hoàn toàn **Development (Local)** và **Staging / Production** (kể cả Admin seed, Lease heartbeat fail-closed, retry thống nhất & Ops redrive, và dọn dữ liệu E2E an toàn).

---

## 1. Yêu cầu Môi trường & Tooling

| Thành phần | Phiên bản yêu cầu / Khuyến nghị |
|---|---|
| **.NET SDK / Runtime** | `.NET 10 SDK` (đã xác minh trên `10.0.401`) |
| **Node.js & npm** | `Node.js 22+` & `npm` (đã xác minh trên `v24.21.0` / `npm 11.19.0`) |
| **Container Engine** | Docker Desktop / Docker Engine + Docker Compose v2 |
| **Database** | Microsoft SQL Server 2022 (`IdentityDb`, `DonationDb`, `ContentDb`, `NotificationDb`) |
| **Distributed Cache / Rate Limit** | Redis `7-alpine` (`StackExchange.Redis`, chia sẻ bộ đếm liên instance) |
| **Message Broker** | RabbitMQ `3-management-alpine` (dùng user riêng, hỗ trợ AMQPS `RABBITMQ_USE_SSL`, **cấm dùng `guest/guest`**) |
| **SMTP** | **Development:** Mailpit (`axllent/mailpit:latest`) • **Production/Staging:** SMTP provider có TLS (`EnableSsl=true` hoặc `EnableStartTls=true`). *(Lưu ý R-08: Đợt nghiệm thu hiện tại kiểm thử thực tế trên Mailpit localhost:1025/8025; chưa test kết nối SMTP provider ngoài trên Staging/Production).* |

---

## 2. Quản lý Biến Môi trường & Secrets

1. Sao chép mẫu từ [.env.example](../.env.example) sang `.env` (ở Production, nạp qua Secret Manager / Vault / CI Secrets thay vì file text trên server công cộng):
   - `JWT_SECRET`: tối thiểu 48–64 ký tự ngẫu nhiên mạnh.
   - `INTERNAL_SECRET`: tối thiểu 32 ký tự ngẫu nhiên để xác thực gọi nội bộ sang `Notification.Api`.
   - `OUTBOX_ENCRYPTION_KEY_ID` & `OUTBOX_ENCRYPTION_KEY` (và tùy chọn `OUTBOX_ENCRYPTION_PREVIOUS_KEYS`): khóa AES-256-GCM mã hóa payload Outbox (32 bytes / 64 hex). Phải giữ cố định qua các lần restart (chỉ xoay vòng kèm `PreviousKeys`).
   - `DONATION_FINGERPRINT_KEY_ID` & `DONATION_FINGERPRINT_KEY` (tùy chọn `DONATION_FINGERPRINT_PREVIOUS_KEYS`): khóa HMAC-SHA256 ký `RequestFingerprint` idempotency cho Donation.
   - `FRONTEND_BASE_URL`: `http://localhost:5173` (Dev) hoặc **bắt buộc `https://...`** (Staging/Production).
   - `RABBITMQ_USER`, `RABBITMQ_PASS`, `RABBITMQ_USE_SSL`: tài khoản ứng dụng riêng (ví dụ `giveaid_app`), bật TLS ở môi trường mạng công cộng.
   - `REDIS_PASSWORD`, `REDIS_CONNECTION_STRING` (`localhost:6379,abortConnect=false` ở Dev; trong Staging/Production bắt buộc đi kèm `password=<REDIS_PASSWORD>` và luôn fail-closed) & `REDIS_REQUIRED` (chỉ áp dụng ở Development; ngoài Development luôn ép `true`).
   - `MSSQL_SA_PASSWORD`: mật khẩu `sa` mạnh nếu dùng SQL Server Docker.
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_ENABLE_SSL`, `SMTP_ENABLE_STARTTLS`, `SMTP_SENDER_EMAIL`, `SMTP_SENDER_NAME`.
2. Đảm bảo các file chứa secret (`.env`, `appsettings.Development.json`, `appsettings.Local.json`, `*.bak`, `*.pfx`, `*.key`) **đều nằm trong [.gitignore](../.gitignore)** và không bao giờ commit lên Git.
3. Khi chạy trên **Host (Development)**: `RABBITMQ_HOST=localhost`, `SMTP_HOST=localhost`, `REDIS_CONNECTION_STRING=localhost:6379,abortConnect=false`.  
   Khi chạy toàn bộ bên trong **Docker Network (Production)**: `RABBITMQ_HOST=rabbitmq`, `REDIS_CONNECTION_STRING=redis:6379,password=${REDIS_PASSWORD},abortConnect=false`, `SMTP_HOST=<production-smtp-host>`.

---

## 3. Triển khai Môi trường Development (1-Click Local)

### 3.1. Cài đặt dependencies lần đầu
```powershell
dotnet restore backend/eProject.slnx
npm --prefix frontend ci
```

### 3.2. Khởi chạy & Dừng hệ thống
```powershell
# Tự tạo .env (nếu chưa có) với secret ngẫu nhiên, bật RabbitMQ & Mailpit Docker,
# khởi tạo SQL DB nếu cần, build backend và chạy 5 services + Vite frontend
.\start.ps1

# Dừng toàn bộ Backend Services, Frontend và Docker Compose containers
.\stop.ps1
```

### 3.3. Bảng Cổng Dịch vụ (Development)
| Thành phần | URL / Port | Ghi chú |
|---|---|---|
| Frontend Web (Vite) | `http://localhost:5173` | Điểm truy cập người dùng & Admin |
| API Gateway (YARP) | `http://localhost:5169` | `/health` + reverse proxy `/api/*` |
| Identity.Api | `http://localhost:5131` | Kết nối `IdentityDb` |
| Donation.Api | `http://localhost:5141` | Kết nối `DonationDb` |
| Content.Api | `http://localhost:5151` | Kết nối `ContentDb` |
| Notification.Api | `http://localhost:5121` | Tiêu thụ RabbitMQ, deduplication trên `NotificationDb` & gửi SMTP |
| Mailpit Web UI / SMTP | `http://localhost:8025` / `1025` | Chỉ dùng Development (không auth, plaintext local) |
| RabbitMQ Management / AMQP | `http://localhost:15672` / `5672` | Dùng `RABBITMQ_USER` & `RABBITMQ_PASS` trong `.env` |
| Redis | `localhost:6379` | Distributed rate limiting cho `ApiGateway`, `Identity.Api`, `Donation.Api` & `Content.Api` (kèm `Retry-After`) |

---

## 4. Triển khai Môi trường Staging / Production

### 4.1. Nguyên tắc bắt buộc cho Production
1. **Không dùng Mailpit:** Bắt buộc dùng SMTP provider thật (`EnableSsl=true` port `465` hoặc `EnableStartTls=true` port `587`). `MailKitEmailSender` sẽ **ném exception** nếu khởi chạy ngoài `Development` mà tắt cả SSL lẫn STARTTLS hoặc cấu hình bỏ qua kiểm tra chứng chỉ. *(Lưu ý nghiệm thu v2.2 — `R-08`: Đợt kiểm thử cục bộ hiện tại xác minh luồng SMTP qua Mailpit; kết nối SMTP TLS provider thật trên Staging/Production chưa được kiểm thử thực tế.)*
2. **Không còn Admin demo trong schema gốc (`F-01`):** Script [01_IdentityDb_Full.sql](../database/01_IdentityDb_Full.sql) **không chứa** `admin@eproject.com`. Tài khoản mẫu dev nằm riêng tại [01_IdentityDb_DevelopmentSeed.sql](../database/seeds/01_IdentityDb_DevelopmentSeed.sql) (chỉ chạy trong `start.ps1` khi `ASPNETCORE_ENVIRONMENT=Development`). Ở Staging/Production, xoay vòng toàn bộ secret (`JWT_SECRET`, `INTERNAL_SECRET`, `OUTBOX_ENCRYPTION_KEY`, `DONATION_FINGERPRINT_KEY`, `REDIS_PASSWORD`) và cấp Admin khởi tạo một lần bằng cơ chế bootstrap an toàn bên dưới.
3. **Cookie & CORS nghiêm ngặt:** Cấu hình `Cors:AllowedOrigins` là domain HTTPS thật; HTTPS bắt buộc để Cookie `HttpOnly` đặt cờ `Secure=true`.
4. **Cấu hình hạ tầng cô lập bằng [docker-compose.prod.yml](../docker-compose.prod.yml):**
   - Không publish port `1433` (SQL Server), `5672`/`15672` (RabbitMQ) hoặc `6379` (Redis) ra host/Internet; chỉ mở nội bộ trong Docker network `giveaid_internal` (`internal: true`).

```bash
# Kiểm tra cú pháp cấu hình Production (không in secret thật ra console/CI)
docker compose -f docker-compose.prod.yml config --quiet

# Khởi chạy hạ tầng RabbitMQ, Redis & SQL Server Production (yêu cầu đã export env vars)
docker compose -f docker-compose.prod.yml up -d
docker compose -f docker-compose.prod.yml ps
```

### 4.2. Khởi tạo Cơ sở dữ liệu & Chạy Migrations
Chạy theo đúng thứ tự trên SQL Server sạch (an toàn chạy lặp lại nhờ thiết kế idempotent của migrations):
```powershell
sqlcmd -S <SQL_HOST> -U sa -P "<STRONG_SA_PASS>" -C -I -i database\01_IdentityDb_Full.sql
sqlcmd -S <SQL_HOST> -U sa -P "<STRONG_SA_PASS>" -C -I -i database\02_DonationDb_Full.sql
sqlcmd -S <SQL_HOST> -U sa -P "<STRONG_SA_PASS>" -C -I -i database\03_ContentDb_Full.sql
sqlcmd -S <SQL_HOST> -U sa -P "<STRONG_SA_PASS>" -C -I -i database\04_NotificationDb_Full.sql

# Áp dụng các migration bổ sung
Get-ChildItem database\migrations\*.sql | Sort-Object Name | ForEach-Object {
    sqlcmd -S <SQL_HOST> -U sa -P "<STRONG_SA_PASS>" -C -I -i $_.FullName
}
```

### 4.3. Bootstrap Tài khoản Admin Ban đầu cho Production (`F-01`)
Không bao giờ chạy `database/seeds/01_IdentityDb_DevelopmentSeed.sql` trên Staging/Production. Sử dụng CLI `ProductionAdminBootstrapper` qua Secret Manager / biến môi trường (lệnh từ chối `admin@eproject.com` ngoài `Development`, tự gán `EmailConfirmed=true`, giữ nguyên tài khoản hiện hữu nếu chạy lại và không ghi mật khẩu ra log):
```powershell
$env:BOOTSTRAP_ADMIN_EMAIL = "ops-admin@your-domain.org"
# Nếu bỏ trống BOOTSTRAP_ADMIN_PASSWORD, script sẽ đọc an toàn qua Read-Host -AsSecureString
.\database\scripts\bootstrap-production-admin.ps1 -Environment Production
```

### 4.4. Retry, Lease Heartbeat & Ops Redrive Queue `*_error` (`F-02`, `F-03`)
- **Retry thống nhất (`NotificationDeliveryRetry`):** Cấu hình mặc định `MaxDeliveryAttempts = 4` (`1` lần xử lý đầu + `3` lần retry exponential trong MassTransit). Lỗi vĩnh viễn (`PermanentNotificationException`, dữ liệu sai định dạng, lỗi giải mã AES-GCM) chuyển thẳng sang `DeadLettered` và queue `*_error` sau `1` lần thử.
- **Heartbeat Fail-Closed (`NotificationDeduplication`):** Worker gia hạn lease theo deadline đơn điệu trước `LeaseSafetyMargin`; lỗi kết nối DB tạm thời được thử lại trong ngưỡng `RenewalMaxTransientRetries` (mặc định `3`), hết ngân sách hoặc gặp lỗi vĩnh viễn sẽ hủy `CancellationToken` đang chạy và tuyệt đối không ghi đè trạng thái mù vào `NotificationDb`.
- **Retention bảo vệ DLQ (`NotificationRetention`):** Mặc định >= `14` ngày (kiểm tra lúc khởi động `Notification.Api` đảm bảo luôn lớn hơn cửa sổ retry).
- **Quy trình Ops Redrive từ Dead-Letter (`DeadLettered` không tự reclaim):**
  1. Gọi endpoint nội bộ kèm header `X-Internal-Secret` để mở khóa bản ghi sang `Failed` (`AttemptCount=0`, `LastErrorCode=ADMIN_REDRIVE`):
     ```powershell
     Invoke-RestMethod -Method Post `
       -Uri "http://notification-api:5121/api/notifications/emails/deduplication/<ConsumerName>/<MessageId>/allow-redrive" `
       -Headers @{ "X-Internal-Secret" = $env:INTERNAL_SECRET }
     ```
  2. Chuyển/Shovel message giữ nguyên `MessageId` từ queue `*_error` sang queue xử lý chính trên RabbitMQ Management UI.

### 4.5. Dọn dữ liệu E2E An toàn (`F-04`)
- **GitHub Actions CI (Method A):** Khởi tạo container ephemeral sạch (`mssql`, `rabbitmq`, `redis`, `mailpit`) cho từng lượt chạy nên không chia sẻ trạng thái.
- **Local Repeated E2E (Method B):** Khi chạy local lặp lại với `E2E_CLEANUP_ENABLED=true`, Playwright `globalTeardown` ([global-teardown.ts](../frontend/e2e/global-teardown.ts)) gọi [cleanup-e2e-data.ps1](../database/scripts/cleanup-e2e-data.ps1) để xóa duy nhất bản ghi gắn đúng `E2E_TEST_RUN_ID` trên `AspNetUsers`, `Donations`, `Causes`, `ProgrammeRegistrations`, `EmailInvitations` và Mailpit. Script từ chối thực thi (`exit != 0`) nếu thiếu cờ opt-in, sai định dạng ID hoặc môi trường là `Staging`/`Production`.

---

## 5. Healthcheck & Xem Log An toàn

### 5.1. Kiểm tra Healthcheck
```powershell
foreach ($port in @(5121, 5131, 5141, 5151, 5169)) {
    Invoke-RestMethod "http://localhost:$port/health"
}
```
Tất cả 5 endpoints phải trả về HTTP `200 OK` (`Healthy`).

### 5.2. Xem Log An toàn (Không lộ Secret / PII)
- Trong môi trường local, log ghi tại `.logs/*.log` và `.logs/*.err.log` (gitignored).
- Hệ thống đã cấu hình không ghi `verificationToken`, `resetToken`, raw tracking URL, mật khẩu, full PAN hoặc CVV vào log.
- Khi cần trích xuất log chia sẻ kiểm tra lỗi, **tuyệt đối kiểm tra lại để không dán `Authorization` header, Cookie hoặc `.env` ra ngoài**.

---

## 6. Backup & Restore 4 Cơ sở dữ liệu (`IdentityDb`, `DonationDb`, `ContentDb`, `NotificationDb`)

### 6.1. Chính sách Bảo vệ Backup
- File `.bak` chứa dữ liệu người dùng, quyên góp và log deduplication (`NotificationDb`) nên **bị cấm commit lên repository công khai** (`*.bak` đã nằm trong `.gitignore`).
- Script chuẩn hóa [backup-databases.ps1](../database/backup-databases.ps1) hỗ trợ backup đầy đủ 4 DB, chạy `RESTORE VERIFYONLY`, xuất checksum SHA-256 và chạy `-TrialRestore` (khôi phục thử sang database tạm `*_Verify`, kiểm tra số bảng rồi tự động dọn dẹp).
- Lưu trữ backup trên phân vùng/object storage có mã hóa (TDE / BitLocker / AES-256 archive có mật khẩu), giới hạn quyền truy cập chỉ DBA/Ops và áp dụng chính sách retention (ví dụ giữ bản hằng ngày 7–30 ngày).

### 6.2. Lệnh Backup, Checksum SHA-256 & Trial Restore
*(Lưu ý quan trọng: Nếu dùng **SQL Server Express Edition**, không thêm từ khóa `WITH COMPRESSION` vì Express không hỗ trợ tùy chọn nén — sẽ gặp lỗi `Msg 1844`).*

```powershell
# Backup 4 DBs (IdentityDb, DonationDb, ContentDb, NotificationDb), verify & tạo checksum SHA-256
.\database\backup-databases.ps1

# Backup + Trial Restore thực tế cả 4 DBs vào bản *_Verify rồi tự dọn DB tạm
.\database\backup-databases.ps1 -TrialRestore
```

### 6.3. Quy trình Restore thủ công (Kèm `RESTORE FILELISTONLY` để tránh sai Logical Name)
1. Kiểm tra lại mã **SHA-256** khớp với checksum lúc backup và chạy `RESTORE VERIFYONLY`.
2. Xem Logical Name thực tế bên trong file `.bak`:
   ```sql
   RESTORE FILELISTONLY FROM DISK = N'<duong_dan_toi_file.bak>';
   ```
3. Khôi phục sang máy mới hoặc phục hồi sự cố (dùng `WITH REPLACE` và `MOVE` đường dẫn `.mdf`/`.ldf` phù hợp):
   ```sql
   RESTORE DATABASE [IdentityDb]
   FROM DISK = N'<duong_dan>\IdentityDb_YYYYMMDD_HHMMSS.bak'
   WITH MOVE N'IdentityDb' TO N'<SQL_DATA_DIR>\IdentityDb.mdf',
        MOVE N'IdentityDb_log' TO N'<SQL_DATA_DIR>\IdentityDb_log.ldf',
        REPLACE;
   ```
   Lặp lại tương tự cho `DonationDb`, `ContentDb` và `NotificationDb` theo đúng Logical Name trả về từ `RESTORE FILELISTONLY`.

---

## 7. Troubleshooting Các Lỗi Phổ biến

| Triệu chứng / Mã lỗi | Nguyên nhân phổ biến | Cách khắc phục |
|---|---|---|
| **SQL Server: `Login failed` hoặc lỗi chứng chỉ SSL** | Thiếu `TrustServerCertificate=True` ở local hoặc sai `MSSQL_SA_PASSWORD` | Kiểm tra connection string trong `.env` / biến môi trường; nếu dùng SQL Docker, kiểm tra container `giveaid-mssql` bằng `docker ps`. |
| **SQL Backup báo `Msg 1844: WITH COMPRESSION is not supported`** | Đang chạy trên **SQL Server Express Edition** | Bỏ `COMPRESSION` khỏi câu lệnh `BACKUP DATABASE`. |
| **RabbitMQ: Service không gửi email / `ACCESS_REFUSED`** | User `guest/guest` bị từ chối hoặc container chưa kịp tạo user `giveaid_app` | Kiểm tra `RABBITMQ_USER` / `RABBITMQ_PASS` đồng bộ giữa `.env` và container RabbitMQ (script `start.ps1` tự đồng bộ lại user); nhờ Outbox, email pending sẽ tự động đẩy khi RabbitMQ sẵn sàng. |
| **SMTP Failure ngoài Development** | Bị chặn do tắt SSL/STARTTLS ở môi trường non-Development | Bật `SMTP_ENABLE_SSL=true` (port `465`) hoặc `SMTP_ENABLE_STARTTLS=true` (port `587`) với chứng chỉ CA hợp lệ. |
| **Lỗi Cookie Refresh / `403 CSRF`** | Truy cập qua IP khác origin `Cors:AllowedOrigins`, hoặc gọi endpoint `/refresh-token` thiếu header `X-CSRF-Token` | Dùng đúng origin đã whitelist (`http://localhost:5173` ở Dev); kiểm tra `withCredentials: true` và `GET /api/auth/csrf-token`. |
| **`429 TooManyRequests` khi test hàng loạt từ cùng 1 IP** | Vượt ngưỡng `RateLimiting:AuthPermitLimit` (`20/phút` mặc định Production) hoặc `EmailActionPermitLimit` | Kiểm tra cấu hình `RateLimiting` trong `ApiGateway/appsettings.Development.json` (tăng chỉ cho môi trường Dev/Test qua `start.ps1`). |
