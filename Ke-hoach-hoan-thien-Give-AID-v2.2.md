# Kế Hoạch Hoàn Thiện Give-AID NGO Platform — Phiên Bản 2.2 (Bổ Sung Kiểm Soát Kỹ Thuật)

> **Phiên bản:** 2.2  
> **Ngày cập nhật:** 01/12/2026  
> **Phạm vi:** R-01 đến R-10; giữ 4 giai đoạn, 29 tiêu chí nghiệm thu và các quyết định đã chốt của v2.1.  
> **Nguyên tắc:** Đây là kế hoạch thực thi; chỉ đánh dấu PASS khi có bằng chứng kiểm thử/chạy thực tế.

## Goal Description

Cập nhật và thực thi kế hoạch hoàn thiện **Give-AID NGO Platform (v2.2)**, giữ nguyên các quyết định R-01 đến R-10 của v2.1 và bổ sung các kiểm soát kỹ thuật sau vòng rà soát thiết kế:
1. **`R-02` (`NotificationDb` riêng):** Áp dụng kiến trúc *Database-per-service* bằng cách tách database thứ 4 là **`NotificationDb`** (`database/04_NotificationDb_Full.sql` + **EF Core Migration**), chứa bảng `ProcessedMessages` với Unique Constraint trên `(MessageId, ConsumerName)` — tuyệt đối không lưu chung vào `IdentityDb`, `DonationDb` hoặc `ContentDb`.
2. **`R-06` (Khôi phục đầy đủ Friend Invitation):** Phục hồi hoàn chỉnh tính năng *Mời bạn bè qua email* trên Database (`EmailInvitations` trong `ContentDb`), Backend (`InvitationsController`, Outbox event, rate limit, anti-enumeration, self-invite block, HTML encode), Frontend (`contentService.ts`, `InviteFriendModal`, `ProfilePage`/`AppHeader`, i18n VI/EN), Unit Tests (`InvitationTests`), Integration Tests và Playwright E2E — **không đánh dấu N/A** hay xóa tiêu chí AC-16 / Tiêu chí #14.
3. **`R-08` (Nghiệm thu SMTP Local qua Mailpit):** Nghiệm thu đầy đủ Email Verification, Password Reset, Donation Receipt và Friend Invitation qua Mailpit (`localhost:1025`, UI `http://localhost:8025`). Giữ nguyên kiểm tra TLS & chứng chỉ mặc định cho Staging/Production trong `MailKitEmailSender`, đồng thời ghi rõ trong `PROJECT_REPORT.md` & `TESTING_DOCUMENTATION.md` rằng SMTP Provider thật chưa được kiểm thử trên Staging/Production.
4. **Hoàn thiện đồng bộ `R-01`, `R-03`, `R-04`, `R-05`, `R-07`, `R-09`, `R-10`** và cập nhật toàn bộ tài liệu, 29 tiêu chí nghiệm thu, ma trận kiểm thử; không tạo báo cáo hoặc dữ liệu giả.
5. **Bổ sung kiểm soát kỹ thuật v2.2:** HMAC-SHA256 cho RequestFingerprint; phạm vi idempotency không NULL cho cả user/anonymous; durable Inbox có lease/attempt tracking; xác định đúng giới hạn exactly-once với SMTP; giữ khóa mã hóa ổn định qua restart; Transactional Outbox cho ContentDb; distributed rate limiting khi chạy nhiều instance; migration tiến về phía trước; E2E cleanup theo Test Run ID.

---

## User Review Required

> [!IMPORTANT]
> **Các quyết định đã chốt & tác động cần lưu ý trước khi sửa code:**
> - **Số lượng Database tăng từ 3 → 4 (`IdentityDb`, `DonationDb`, `ContentDb`, `NotificationDb`):** Toàn bộ cấu hình kết nối, `start.ps1`, `GiveAidPlatformFixture.cs`, `.github/workflows/ci.yml`, `DEPLOYMENT_GUIDE.md` và quy trình Backup/Restore sẽ cập nhật đồng bộ cho cả 4 database.
> - **Phục hồi `EmailInvitations`:** Giữ nguyên migration lịch sử `20261130_Drop_EmailInvitations.sql` nếu đã được áp dụng; không xóa hoặc sửa migration cũ. Tạo migration tiến về phía trước `20261201_Restore_EmailInvitations.sql` có tính idempotent cho database cũ; `03_ContentDb_Full.sql` phải tạo bảng ở database khởi tạo mới.
> - **`R-07` & `R-10` (Chờ thao tác Git/GitHub sau khi hoàn tất code):** GitHub Actions Run ID thật (`R-07`) và xác nhận GitHub Secret Scanning / rotate secret cũ trên repo (`R-10`) cần người dùng **commit/push** lên nhánh mục tiêu sau khi kiểm thử local đạt. Phải chạy secret scan trên working tree và toàn bộ Git history bằng Gitleaks hoặc công cụ tương đương; nếu Gitleaks chưa cài trên máy local thì tích hợp vào CI hoặc chạy bằng container. Không được coi việc quét working tree là thay thế cho full-history scan.

---

## Nhật ký cập nhật v2.2

So với v2.1, bản này bổ sung/đính chính các điểm sau:

1. `R-01`: RequestFingerprint được tính ở Backend bằng HMAC-SHA256; bổ sung `IdempotencyScope` không NULL cho user và anonymous checkout; quy định replay và tracking link.
2. `R-02`: Durable Inbox bổ sung `AttemptCount`, lease ownership/ID, atomic claim, retention dựa trên retry/DLQ window và giới hạn exactly-once khi gửi SMTP.
3. `R-03`: Khóa AES-GCM phải ổn định qua các lần restart; bổ sung AAD, nonce/tag requirements, key ID và hướng dẫn rotation.
4. `R-06`: ContentDb phải cấu hình Transactional Outbox cùng transaction với `EmailInvitations`; rate limit production phải dùng store chia sẻ khi chạy nhiều instance.
5. Migration: giữ nguyên migration lịch sử đã áp dụng; phục hồi `EmailInvitations` bằng migration mới, không xóa file migration cũ.
6. `R-04`: E2E cleanup giới hạn theo Test Run ID, không xóa dữ liệu bằng wildcard rộng.
7. `R-05`: Quét và thay đường dẫn tuyệt đối trong toàn bộ Markdown của repository, bao gồm chính file kế hoạch.

Các bổ sung này làm rõ thiết kế và tiêu chí kiểm thử; không thay đổi quyết định kiến trúc chính đã thống nhất.

---

## Tổng Quan Kiến Trúc & Lộ Trình Thực Thi

```mermaid
flowchart LR
    P1["Bước 1: R-01<br/>Idempotency Key FE + Fingerprint"] --> P2["Bước 2: R-03<br/>Mã hóa Payload Token Outbox + key ổn định"]
    P2 --> P3["Bước 3: R-02<br/>NotificationDb + EF Migration + Inbox"]
    P3 --> P4["Bước 4: R-06<br/>Khoi phuc Friend Invitation Full Stack"]
    P4 --> P5["Bước 5: R-04<br/>Playwright E2E Assertions + Invite E2E"]
    P5 --> P6["Bước 6: QA & Backup<br/>Full Tests, .trx, Coverage & 4 DB Backup"]
    P6 --> P7["Bước 7: R-05 & Tài liệu<br/>Relative Links + cập nhật v2.2 & 29 tiêu chí"]
```

---

## Proposed Changes

### 1. Component: Donation Idempotency & Payload Fingerprint (`R-01`)

#### [NEW] [useDonationIdempotencyKey.ts](./frontend/src/hooks/useDonationIdempotencyKey.ts)
- Tạo hook/helper dùng chung giữ `idempotencyKey` (`useRef<string | null>`) theo chữ ký giao dịch (`causeId|amount|donorEmail|paymentMethod|cardLastFour` — **tuyệt đối không lưu full số thẻ hoặc CVV**).
- Reuse key khi gặp lỗi mạng / timeout / 5xx; chỉ cấp key mới khi:
  1. Giao dịch kết thúc rõ ràng (thành công hoặc lỗi nghiệp vụ cố định như sai thẻ Luhn/hết hạn/CVV).
  2. Ý định quyên góp thay đổi (đổi số tiền, danh mục, email, phương thức).
  3. Người dùng hủy / đóng modal / bắt đầu quyên góp mới.

#### [MODIFY] [DonatePage.tsx](./frontend/src/pages/DonatePage.tsx) & [DonationModal.tsx](./frontend/src/components/donation/DonationModal.tsx)
- Thay lời gọi `crypto.randomUUID()` tại mỗi lần bấm nút submit bằng `useDonationIdempotencyKey` dùng chung, hiển thị nút/thông báo cho phép thử lại an toàn khi mất kết nối.

#### [MODIFY] [Donation.cs](./backend/Services/Donation/Donation.Api/Data/Entities/Donation.cs), [DonationDbContext.cs](./backend/Services/Donation/Donation.Api/Data/DonationDbContext.cs), [02_DonationDb_Full.sql](./database/02_DonationDb_Full.sql)
#### [NEW] [20261201_Add_Donation_RequestFingerprint.sql](./database/migrations/20261201_Add_Donation_RequestFingerprint.sql)
- Bổ sung `RequestFingerprint` (`nvarchar(64) NOT NULL` sau giai đoạn backfill; có thể nullable tạm thời trong migration chuyển tiếp) lưu HMAC-SHA256 hex của payload đã chuẩn hóa.
- HMAC được tính **ở Backend**, không nhận fingerprint do Frontend gửi lên. Dùng khóa riêng `DONATION_FINGERPRINT_KEY` (ít nhất 32 bytes ngẫu nhiên), quản lý bằng Environment Variables/Secret Manager; không dùng JWT secret hoặc `OUTBOX_ENCRYPTION_KEY` cho mục đích này.
- Chuẩn hóa payload theo định dạng versioned, invariant và có thứ tự cố định, tối thiểu gồm `causeId`, `amount` (decimal invariant), email đã trim/lowercase, `paymentMethod` và các trường nghiệp vụ cần phân biệt giao dịch. Tuyệt đối không đưa full PAN/CVV vào fingerprint; chỉ cân nhắc `cardLastFour` nếu nghiệp vụ mock payment thực sự cần phân biệt.
- Bổ sung `FingerprintKeyId` (hoặc version tương đương) để xác định key HMAC đã dùng cho từng record; giữ PreviousKeys ít nhất bằng thời gian sống tối đa của Idempotency record. Không xoay key tùy tiện khiến cùng payload tạo fingerprint khác trong thời gian idempotency còn hiệu lực.
- Bổ sung `IdempotencyScope` (`nvarchar`/opaque identifier, **NOT NULL**) để phân biệt scope `user:<UserId>` và anonymous checkout session. Thay/điều chỉnh unique index hiện tại thành `(IdempotencyScope, IdempotencyKey)`; không chỉ dùng `(UserId, IdempotencyKey)` vì `UserId` có thể NULL và semantics unique index của SQL Server có thể gây xung đột cho anonymous requests.
- Anonymous scope phải được cấp bằng identifier ngẫu nhiên khó đoán, ràng buộc với checkout session (ví dụ cookie HttpOnly hoặc session token server-issued); không dùng IP đơn thuần làm scope idempotency.

#### [MODIFY] [DonationService.cs](./backend/Services/Donation/Donation.Api/Services/Implementations/DonationService.cs) & [DonationsController.cs](./backend/Services/Donation/Donation.Api/Controllers/DonationsController.cs)
- Khi trùng `(IdempotencyScope, IdempotencyKey)` (cả trước khi insert và trong catch race-condition):
  - Nếu `RequestFingerprint` trùng khớp -> replay cùng kết quả nghiệp vụ `200 OK`; không phát sinh Donation/Outbox side effect mới và không trả raw `trackingToken`.
  - Nếu `RequestFingerprint` **khác** (hoặc `existing.RequestFingerprint` khác hash mới) -> trả về `ApiResponse<DonationReceiptResponse>.Fail(..., errors: ["IDEMPOTENCY_KEY_CONFLICT"])` và Controller map sang **`409 Conflict`**.

```csharp
// Minh họa xử lý conflict trong DonationService.cs
if (existing != null)
{
    if (!string.Equals(existing.RequestFingerprint, requestFingerprint, StringComparison.Ordinal))
    {
        return ApiResponse<DonationReceiptResponse>.Fail(
            "IdempotencyKey đã được sử dụng cho một giao dịch có thông tin khác.",
            new List<string> { "IDEMPOTENCY_KEY_CONFLICT" });
    }
    return BuildOutcomeResponse(existing, existing.Cause ?? cause, trackingToken: null);
}
```

**Quy tắc Tracking Token khi replay:** Backend sinh token ngẫu nhiên 32 bytes và chỉ lưu hash trong `DonationDb`. Token gốc không được trả trong Donation API response (kể cả response đầu tiên hoặc replay); token chỉ được đưa vào email biên nhận thông qua payload Outbox đã mã hóa. Với người dùng đã đăng nhập, tra cứu theo quyền owner qua API được bảo vệ; với anonymous donor, link trong email là phương thức truy cập tracking. Nếu email chưa đến, Outbox phải tiếp tục dispatch/retry; không tạo token mới chỉ vì client retry cùng Idempotency Key.

**Tiêu chí hoàn thành bổ sung:** cùng scope + cùng key + cùng fingerprint trả lại kết quả cũ; cùng scope + cùng key nhưng fingerprint khác trả `409 Conflict`; anonymous requests có scope ổn định; retry sau timeout không tạo Donation thứ hai; token tracking không xuất hiện trong API response hoặc log.

---

### 2. Component: Bảo vệ Token Nhạy Cảm trong Outbox / RabbitMQ (`R-03`)

#### [NEW] [OutboxPayloadProtector.cs](./backend/Shared/GiveAid.Shared/Security/OutboxPayloadProtector.cs)
- Thêm dịch vụ mã hóa xác thực **AES-256-GCM** `IOutboxPayloadProtector`:
  - Khóa lấy từ biến môi trường `OUTBOX_ENCRYPTION_KEY` / config `OutboxEncryption:CurrentKey` (32 bytes Base64/Hex); hỗ trợ danh sách khóa cũ `OutboxEncryption:PreviousKeys` để xoay vòng khóa không làm gián đoạn message đang nằm trong Outbox.
  - Format ciphertext: `v1:<keyId>:<nonceB64>:<cipherB64>:<tagB64>`.
  - AES-GCM dùng nonce 12 bytes duy nhất cho mỗi lần mã hóa và authentication tag 16 bytes; không tái sử dụng nonce với cùng key.
  - Dùng AAD (Additional Authenticated Data) gắn với tối thiểu `MessageId`, `EventType` và `PayloadVersion` để ngăn tráo ciphertext giữa message/event khác nhau.
  - `keyId` phải xác định chính xác key dùng để mã hóa; consumer có thể giải mã bằng `CurrentKey` hoặc `PreviousKeys` tương ứng.
  - Ngoài môi trường `Development`, ném exception khi khởi động nếu thiếu key; **không bao giờ lưu key trong SQL Server, Outbox hoặc RabbitMQ**.
  - Cùng một message phải được consumer giải mã bằng đúng key đã dùng lúc producer mã hóa; key cũ chỉ được gỡ sau khi không còn ciphertext cần giải mã.

#### [MODIFY] [IntegrationEvents.cs](./backend/Shared/GiveAid.Shared/Events/IntegrationEvents.cs), [MessagingExtensions.cs](./backend/Shared/GiveAid.Shared/MessagingExtensions.cs)
- Gắn nhãn rõ các trường được bảo vệ hoặc đổi sang `ProtectedToken` / `ProtectedLink` trong `UserRegisteredVerificationEvent`, `PasswordResetRequestedEvent`, `DonationCompletedEvent` (và `FriendInvitationRequestedEvent` khi gửi email có nội dung nhạy cảm).
- Hỗ trợ tùy chọn `RabbitMq:UseSsl` (AMQPS) trong `MessagingExtensions.cs` khi triển khai qua mạng không tin cậy.

#### [MODIFY] `NotificationClient.cs` (`Identity.Api` & `Donation.Api`) & `IdentityNotificationConsumers.cs`, `DonationCompletedConsumer.cs` (`Notification.Api`)
- Producer gọi `protector.Protect(...)` trước khi `publishEndpoint.Publish(...)` -> bảng `OutboxMessage.Body` và RabbitMQ **không chứa raw token hoặc trường PII nhạy cảm được chọn để bảo vệ ở dạng plaintext**.
- Consumer trong `Notification.Api` chỉ gọi `protector.Unprotect(...)` trong RAM ngay lúc gửi mail và **không log URL hoặc token**.
- Cấu hình retention cho `AddEntityFrameworkOutbox` (`DuplicateDetectionWindow`, `QueryDelay`) bảo đảm chỉ dọn message đã deliver, không xóa message chờ xử lý.

#### [MODIFY] [.env.example](./.env.example), [start.ps1](./start.ps1), [.github/workflows/ci.yml](./.github/workflows/ci.yml), [docker-compose.yml](./docker-compose.yml), [docker-compose.prod.yml](./docker-compose.prod.yml)
- Bổ sung `OUTBOX_ENCRYPTION_KEY` (32 bytes, Base64/Hex) cho producer và Notification consumer.
- **Development:** `start.ps1` chỉ sinh key nếu `.env` chưa có key; ghi key vào `.env` bị Git Ignore và tái sử dụng ở các lần khởi động sau. Không tạo key mới mỗi lần chạy script.
- **CI:** có thể sinh key ephemeral riêng cho mỗi workflow run vì Database/Outbox của test được tạo mới trong cùng run; phải truyền cùng key cho mọi service trong run đó.
- **Staging/Production:** lấy key từ Secret Manager/KMS; không ghi key ra file cấu hình đã commit hoặc log.
- Rotation phải giữ `PreviousKeys` để giải mã message cũ còn nằm trong Outbox/RabbitMQ; chỉ xóa key cũ sau khi xác minh không còn ciphertext phụ thuộc key đó.

---

### 3. Component: Durable Inbox `ProcessedMessages` trên `NotificationDb` (`R-02`)

#### [NEW] `NotificationDbContext.cs`, `ProcessedMessage.cs` & EF Core Migration (`backend/Services/Notification/Notification.Api/Data/` & `Migrations/`)
- Tạo entity `ProcessedMessage` với bảng `ProcessedMessages`:
  - Trường cơ bản: `Id` (`uniqueidentifier PK`), `ConsumerName` (`nvarchar(150)`), `MessageId` (`uniqueidentifier`), `CorrelationId` (`uniqueidentifier NULL`), `Status` (`nvarchar(32)` — `Processing | Completed | Failed`), `CreatedAtUtc` (`datetime2`), `LockedUntilUtc` (`datetime2 NULL`), `ProcessedAtUtc` (`datetime2 NULL`), `ExpiresAtUtc` (`datetime2`).
  - Trường lease/retry bổ sung: `AttemptCount` (`int NOT NULL DEFAULT 0`), `LeaseId` (`uniqueidentifier NULL`) hoặc `LeaseOwner` (`nvarchar(150) NULL`), `LastAttemptAtUtc` (`datetime2 NULL`), `LastErrorCode` (`nvarchar(100) NULL`, chỉ mã lỗi đã làm sạch; không lưu exception/message chứa PII hoặc token), và `RowVersion` (`rowversion`) nếu phù hợp với chiến lược concurrency.
  - `LockedUntilUtc` phải có ý nghĩa lease hết hạn; `LeaseId`/`LeaseOwner` dùng để chỉ consumer instance hiện đang sở hữu quyền hoàn tất bản ghi.
  - **Unique Constraint / Index:** `UQ_ProcessedMessages_MessageId_ConsumerName` trên `(MessageId, ConsumerName)`.
- Sinh **EF Core Migration** thực tế qua `dotnet ef migrations add InitialNotificationDb --project backend/Services/Notification/Notification.Api`.

#### [NEW] [04_NotificationDb_Full.sql](./database/04_NotificationDb_Full.sql)
- Script SQL Server idempotent tạo database `NotificationDb`, bảng `ProcessedMessages`, Unique Constraint `(MessageId, ConsumerName)` và index `IX_ProcessedMessages_ExpiresAtUtc`.

#### [NEW] [ProcessedMessageCleanupService.cs](./backend/Services/Notification/Notification.Api/Services/Implementations/ProcessedMessageCleanupService.cs)
- Background retention cleanup theo chu kỳ. Chỉ xóa bản ghi terminal (`Completed`, hoặc `Failed` sau khi hết retry/DLQ/operational replay window) khi quá `ExpiresAtUtc`. Không xóa bản ghi `Processing` có lease còn hiệu lực; không xóa `Failed` khi message còn có thể được retry hoặc redrive. Retention phải dài hơn tổng thời gian broker retry + thời gian lưu DLQ + khoảng thời gian vận hành cho phép replay; cấu hình theo môi trường, không mặc định cứng 7 ngày nếu chưa đối chiếu các cửa sổ này.

#### [MODIFY] [ConsumerIdempotencyHelper.cs](./backend/Services/Notification/Notification.Api/Consumers/ConsumerIdempotencyHelper.cs), [Notification.Api/Program.cs](./backend/Services/Notification/Notification.Api/Program.cs), [Notification.Api/appsettings.json](./backend/Services/Notification/Notification.Api/appsettings.json)
- Bỏ phụ thuộc `IMemoryCache` làm store chính; dùng `INotificationDeduplicationStore` (`SqlNotificationDeduplicationStore` nối `NotificationDb`):
  1. Thử `INSERT` bản ghi `Processing` (bảo vệ bằng Unique Constraint `UQ_ProcessedMessages_MessageId_ConsumerName`) và tạo `LeaseId` riêng cho lần claim.
  2. Nếu đụng SQL `2601/2627` -> đọc trạng thái hiện hữu:
     - `Completed` -> bỏ qua side effect và ack thành công.
     - `Processing` còn lease -> không xử lý song song; để MassTransit redeliver sau hoặc defer theo retry policy.
     - `Failed` có thể retry, hoặc lease đã hết hạn -> claim lại bằng một câu lệnh atomic conditional `UPDATE ... WHERE` kiểm tra `Status`, `LockedUntilUtc`/`LeaseId`; chỉ instance thắng cập nhật được xử lý.
  3. Tăng `AttemptCount` và ghi `LastAttemptAtUtc` mỗi lần claim; đặt `LockedUntilUtc` theo timeout phù hợp với thời gian gửi email.
  4. Chỉ cập nhật `Completed` khi `LeaseId` hiện tại vẫn sở hữu bản ghi; ghi `ProcessedAtUtc` và xóa lease.
  5. Khi xử lý lỗi, phân loại transient/permanent: transient thì ghi mã lỗi an toàn, release/expire lease và để MassTransit retry; permanent hoặc quá số lần retry thì chuyển trạng thái phù hợp và để message đi vào error/DLQ theo policy. Không lưu raw exception, token hoặc PII trong `LastErrorCode`.' 
- Bổ sung Health Check SQL cho `NotificationDb` (`AddDbContextCheck<NotificationDbContext>`) và cập nhật `ConnectionStrings__DefaultConnection` cho `Notification.Api` trong `start.ps1`, `docker-compose*.yml`, `GiveAidPlatformFixture.cs`, `.github/workflows/ci.yml`.

**Giới hạn bảo đảm giao nhận email:** Durable Inbox đảm bảo deduplication bền vững đối với message đã được ghi `Completed` và điều phối lease để tránh hai consumer xử lý đồng thời. Tuy nhiên, SMTP là hệ thống bên ngoài Database: nếu SMTP đã nhận email nhưng Notification.Api crash trước khi ghi `Completed`, lần redelivery có thể gửi email trùng. Vì vậy không tuyên bố exactly-once cho side effect SMTP. Mô hình thực tế là at-least-once delivery + durable deduplication với cửa sổ crash nhỏ; chỉ có thể tiến gần exactly-once nếu email provider hỗ trợ idempotency key và provider được cấu hình sử dụng nó.

---

### 4. Component: Khôi phục đầy đủ Chức năng Friend Invitation (`R-06`)

#### [NEW] [20261201_Restore_EmailInvitations.sql](./database/migrations/20261201_Restore_EmailInvitations.sql) & [MODIFY] [03_ContentDb_Full.sql](./database/03_ContentDb_Full.sql)
- Phục hồi bảng `[EmailInvitations]` (`Id`, `SenderUserId`, `SenderName`, `SenderEmail`, `RecipientEmail`, `Message`, `Status`, `SentAt`, check `CK_EmailInvitations_Status`, index `IX_EmailInvitations_SenderUserId`) trong `03_ContentDb_Full.sql` và migration tiến về phía trước `20261201_Restore_EmailInvitations.sql`.
- **Không xóa hoặc sửa migration lịch sử `20261130_Drop_EmailInvitations.sql` nếu migration đó đã được áp dụng ở bất kỳ database/môi trường nào.** Migration cũ là lịch sử bất biến; tạo migration mới để đưa schema từ trạng thái cũ về trạng thái mong muốn.
- Database mới: `03_ContentDb_Full.sql` tạo `EmailInvitations` ngay trong baseline.
- Database cũ đã chạy migration Drop: chạy migration Restore mới để tạo lại bảng nếu chưa tồn tại. Script/migration phải kiểm tra trạng thái schema hoặc migration history để không tạo trùng bảng/index/constraint.
- Không dùng thao tác drop bảng trong bước restore; không reset hoặc xóa `__EFMigrationsHistory` chỉ để ép migration chạy lại.

#### [MODIFY] `Content.Api` (`Query.cs`, `ContentDbContext.cs`, `QueryDtos.cs`, `QueriesController.cs`, `IContentCmsService.cs`, `ContentCmsService.cs`, `INotificationClient.cs`, `NotificationClient.cs`, `Content.Api/Program.cs`)
- Phục hồi entity `EmailInvitation`, `InvitationsController` (`POST /api/content/invitations`, `[Authorize]`), `SendInvitationRequest` (`ToEmail`, `Message` max 500 ký tự), `InvitationResponse`.
- Bổ sung kiểm soát bảo mật theo v2.0 §14:
  - Lấy `SenderUserId`, `SenderEmail`, `SenderName` từ JWT Claims (đã qua Gateway anti-spoofing), không cho client giả mạo người gửi.
  - Từ chối **tự mời chính mình** (`ToEmail == SenderEmail` -> `400 BadRequest`).
  - Không tiết lộ trạng thái tài khoản người nhận qua response.
  - Bổ sung Rate Limit theo `UserId` / IP (`invitation-limit`: 5 lời mời / 5 phút trong Prod, cấu hình nới cho E2E Dev, trả `429 TooManyRequests`) tại `ApiGateway` và `Content.Api`.
  - Development một instance có thể dùng in-memory limiter. Staging/Production nhiều instance phải dùng **distributed/shared rate-limit store** (ví dụ Redis hoặc store dùng chung tương đương); không dựa riêng vào memory limiter từng replica.
  - Gateway giới hạn theo IP/edge identity; Content.Api giới hạn theo UserId lấy từ claims đã xác thực. Không tin UserId/IP do client tự gửi trong header chưa được Gateway xác minh; không lưu raw email làm partition key.
  - Đưa `FriendInvitationRequestedEvent` vào **Transactional Outbox** trong cùng transaction SQL với `EmailInvitation`, bảo vệ payload nhạy cảm theo `R-03`.
  - Cấu hình MassTransit EF Core Outbox cho `ContentDbContext` (`AddEntityFrameworkOutbox<ContentDbContext>()` và `UseBusOutbox()` hoặc API tương ứng đúng với phiên bản MassTransit đang dùng); bổ sung migration/bảng Outbox cho `ContentDb`.
  - Bảo đảm `EmailInvitation` và Outbox message được ghi trong **cùng DbContext/SQL transaction**. Không publish trực tiếp ngoài transaction rồi mới insert entity.
  - Integration Test bắt buộc: khi ContentDb commit thành công nhưng RabbitMQ đang down, Invitation và Outbox vẫn được lưu; sau khi broker phục hồi, Outbox dispatch event và Mailpit nhận được email.

#### [MODIFY] [ContentNotificationConsumers.cs](./backend/Services/Notification/Notification.Api/Consumers/ContentNotificationConsumers.cs)
- Phục hồi `FriendInvitationRequestedConsumer` tích hợp **cả 2 lớp**:
  - `ConsumerIdempotencyHelper` bền vững qua `NotificationDb` (`R-02`).
  - `WebUtility.HtmlEncode(...)` cho `SenderName`, `Message`, và `AppOptions` cho nút liên kết truy cập Give-AID; **không log `ToEmail` hoặc nội dung tin nhắn**.

#### [MODIFY] `ApiGateway/appsettings.json` & Frontend (`contentService.ts`, `InviteFriendModal.tsx`, `ProfilePage.tsx`, `AppHeader.tsx`, `i18n/locales/{vi,en}/*.json`)
- Gateway: bổ sung route `content-invitations-route` (`Path: /api/content/invitations`, `Order: 1`, `AuthorizationPolicy: AuthenticatedUser`, `RateLimiterPolicy: email-action-limit`).
- Frontend:
  - Thêm `sendFriendInvitation({ toEmail, message })` vào [contentService.ts](./frontend/src/services/contentService.ts).
  - Tạo [InviteFriendModal.tsx](./frontend/src/components/common/InviteFriendModal.tsx) (validate email, đếm/giới hạn độ dài message, loading, toast thành công/lỗi/429, Escape dismiss).
  - Gắn nút mở *Mời bạn bè / Invite Friends* tại user dropdown trên [AppHeader.tsx](./frontend/src/components/common/AppHeader.tsx) và trên [ProfilePage.tsx](./frontend/src/pages/ProfilePage.tsx), kèm chuỗi i18n `vi` và `en`.

---

### 5. Component: Playwright E2E Assertions Bắt Buộc (`R-04` & `R-06` E2E)

#### [MODIFY] [03_ContentDb_Full.sql](./database/03_ContentDb_Full.sql)
- Bổ sung seed idempotent 1 `Ngos` + 1 `Programmes` đang mở (`IF NOT EXISTS`) để database sạch ở CI luôn có chương trình hiển thị cho E2E Programme Registration.

#### [MODIFY] [donation-programmes-admin.spec.ts](./frontend/e2e/donation-programmes-admin.spec.ts) & [auth-security.spec.ts](./frontend/e2e/auth-security.spec.ts)
- **Bỏ `if ((await joinBtn.count()) > 0)`**, thay bằng:
  - `await expect(joinBtn).toBeVisible()`
  - Kiểm tra modal form hiển thị, test **negative case** (submit dữ liệu thiếu/email sai bị từ chối), submit đăng ký hợp lệ -> kiểm tra thành công và **Record xuất hiện trong `/profile` -> tab Sự kiện đã tham gia**, kiểm tra **negative case đăng ký trùng lặp**.
- **Thêm Scenario 15 (Friend Invitation E2E):** Mở modal *Mời bạn bè* khi đang đăng nhập -> test tự mời chính mình / email sai bị từ chối -> gửi lời mời tới `e2e.friend.<id>@example.com` -> xác nhận Mailpit nhận được email mời có nội dung đã escape an toàn.
- Ở `Scenario Admin CRUD`: nếu `process.env.CI === 'true'` hoặc `process.env.E2E_REQUIRE_ADMIN === 'true'` mà thiếu credentials thì **fail ngay lập tức** (không `test.skip`).
- Mỗi lần chạy E2E tạo `TestRunId` duy nhất; dữ liệu seed/test phải lưu `TestRunId` hoặc ID chính xác do test tạo. Cleanup chỉ xóa các record thuộc đúng `TestRunId` trong `finally`/teardown; không dùng wildcard rộng như `e2e.%` hoặc xóa toàn bộ `EmailInvitations`/`ProgrammeRegistrations` trên Database dùng chung. Nếu cần cleanup theo email prefix, prefix phải chứa Run ID ngẫu nhiên và truy vấn phải giới hạn đúng run đó.

---

### 6. Component: Sửa Link Tuyệt Đối, Bổ Sung Kiểm Thử & Đồng Bộ Hồ Sơ v2.2 (`R-05`, `R-07`, `R-08`, `R-09`, `R-10`)

#### [MODIFY] Toàn bộ `docs/*.md`, [Ke-hoach-hoan-thien-Give-AID-v2.2.md](./Ke-hoach-hoan-thien-Give-AID-v2.2.md), [README.md](./README.md), [BACKLOG.md](./BACKLOG.md), [ROADMAP.md](./ROADMAP.md)
- **R-05:** Thay mọi liên kết tuyệt đối dạng `file:///<DRIVE>:/Users/...` trong toàn bộ Markdown của repository (docs, README, BACKLOG, ROADMAP, chính file kế hoạch) thành relative paths; không cố định số lượng lỗi ban đầu vì có thể thay đổi. Quét bằng `Select-String -Path (Get-ChildItem -Recurse -Include *.md | ForEach-Object FullName) -Pattern 'file:///[A-Z]:/Users/'` và yêu cầu **0 kết quả**.
- **R-02 & R-06 Docs Sync:**
  - Cập nhật `DATABASE_DOCUMENTATION.md` thêm **CSDL thứ 4 `NotificationDb`** + [NotificationDb.mmd](./docs/erd/NotificationDb.mmd), và khôi phục bảng `EmailInvitations` vào [ContentDb.mmd](./docs/erd/ContentDb.mmd) (từ 3 → **4 ERD**).
  - Cập nhật `PROJECT_REPORT.md` (SRS `FR-18`, 4 ERD, thuật toán mã hóa Outbox + Durable Inbox + HMAC Fingerprint, AC-01..AC-20 đầy đủ không N/A cho AC-16), `DEMO_SCRIPT.md` (bổ sung bước demo Invite Friend -> Mailpit), `DEPLOYMENT_GUIDE.md` (hướng dẫn `NotificationDb`, `OUTBOX_ENCRYPTION_KEY`, backup/restore 4 DB).
- **R-08 Compliance:** Ghi rõ trong `PROJECT_REPORT.md`, `TESTING_DOCUMENTATION.md` và `STATUS_MAIL_2.md` rằng phần gửi mail mới nghiệm thu trên Mailpit Local (`localhost:1025`), chưa test SMTP Provider TLS thật trên môi trường Staging/Production.
- **R-07, R-09, R-10 Sync:** Sửa wording `"4/4 Specs"` thành `"4/4 test cases trên 2 spec files"`, cập nhật bảng **29 tiêu chí nghiệm thu** chỉ gán **PASS** cho hạng mục có artifact/test chạy thật mới nhất (giữ Tiêu chí #20 là `Chờ CI Run trên GitHub` cho đến khi người dùng push và lấy Run ID; ghi nhận phạm vi secret scan).

---

## Quy định kỹ thuật bổ sung bắt buộc (v2.2)

### A. R-01 — Idempotency và replay Donation

- `RequestFingerprint` phải do Backend tự tính bằng **HMAC-SHA256** với khóa riêng `DONATION_FINGERPRINT_KEY`; không nhận fingerprint từ Frontend và không dùng chung key với JWT/Outbox encryption.
- Payload fingerprint phải được serialize/canonicalize theo version, thứ tự trường cố định, decimal invariant và email đã chuẩn hóa. Không đưa full PAN/CVV vào fingerprint.
- Scope idempotency phải không NULL: `user:<UserId>` cho tài khoản đăng nhập; anonymous phải có checkout/session identifier ngẫu nhiên, server-issued và ổn định qua retry. Unique Index là `(IdempotencyScope, IdempotencyKey)`.
- Cùng scope + key + fingerprint: trả kết quả giao dịch đã tạo, không tạo Donation/Outbox mới. Cùng scope + key nhưng fingerprint khác: `409 Conflict` (`IDEMPOTENCY_KEY_CONFLICT`).
- Tracking token gốc không được trả trong Donation API response, kể cả lần đầu hay replay. Chỉ gửi token trong receipt email qua Outbox đã mã hóa; tracking API anonymous yêu cầu token; owner có thể tra cứu qua endpoint có authorization. Outbox retry bảo đảm email được thử gửi lại khi broker/provider tạm lỗi.
- Nếu client mất response sau khi Backend đã commit, client phải dùng lại key cũ. Không tạo key mới cho cùng một ý định giao dịch chỉ vì timeout.

### B. R-02 — Durable Inbox và giới hạn exactly-once

- Bảng `ProcessedMessages` cần có `AttemptCount`, `LeaseId` hoặc `LeaseOwner`, `LastAttemptAtUtc`, `LastErrorCode` đã làm sạch và `RowVersion` hoặc cơ chế optimistic concurrency tương đương.
- Claim message phải atomic. Chỉ một instance được quyền sở hữu lease; mọi cập nhật `Completed`/`Failed` phải kiểm tra đúng `LeaseId` hiện tại.
- `Processing` còn lease không được xử lý song song. Lease duration phải dài hơn timeout gửi email dự kiến; nếu consumer có thể xử lý lâu, bổ sung lease heartbeat/renewal. Lease hết hạn hoặc record `Failed` chỉ được claim lại bằng conditional update có concurrency guard.
- Cleanup chỉ xóa trạng thái terminal khi đã qua toàn bộ broker retry, DLQ retention và operational replay window. Không xóa `Processing` còn lease hoặc `Failed` còn khả năng redrive.
- Durable Inbox ngăn xử lý đồng thời và deduplicate message đã `Completed`, nhưng **không thể bảo đảm exactly-once cho SMTP**. Nếu SMTP đã nhận thư rồi service crash trước khi ghi `Completed`, email có thể được gửi lại. Ghi rõ mô hình at-least-once + durable deduplication trong tài liệu và test report.

### C. R-03 — Outbox Encryption Key lifecycle

- `OUTBOX_ENCRYPTION_KEY` phải ổn định qua restart. Trong Development, `start.ps1` chỉ sinh key nếu `.env` chưa có; lưu trong `.env` bị Git Ignore và tái sử dụng ở lần chạy sau.
- CI có thể dùng ephemeral key mới theo workflow run, nhưng tất cả service của cùng run phải nhận cùng key; DB/Outbox test phải được tạo mới và hủy sau run.
- Staging/Production lấy key từ Secret Manager/KMS. Không ghi key vào SQL Server, Outbox, RabbitMQ, appsettings đã commit hoặc console log.
- AES-256-GCM: nonce 12 bytes duy nhất mỗi lần mã hóa; tag 16 bytes; AAD bao gồm MessageId, EventType và PayloadVersion. Hỗ trợ `keyId` và `PreviousKeys`.
- Khi rotate key, producer dùng current key; consumer giữ current + previous keys để giải mã message còn tồn đọng. Chỉ xóa previous key sau khi đã chứng minh không còn ciphertext dùng key đó.

### D. R-06 — ContentDb Transactional Outbox và rate limit

- `EmailInvitation` và `FriendInvitationRequestedEvent` phải được ghi trong cùng transaction thông qua EF Core/MassTransit Outbox được cấu hình trên `ContentDbContext`; bổ sung Outbox tables/migration trong `ContentDb`.
- Không publish event trực tiếp rồi mới lưu `EmailInvitation`. Nếu RabbitMQ down sau khi ContentDb commit, Outbox phải giữ event và dispatch khi broker phục hồi.
- Rate limit Development một instance có thể in-memory. Staging/Production nhiều instance phải dùng distributed/shared store (Redis hoặc tương đương); Gateway giới hạn theo IP, Content.Api giới hạn theo UserId claim đã xác thực.

### E. Migration và E2E data safety

- Không xóa hoặc sửa migration lịch sử đã áp dụng, bao gồm `20261130_Drop_EmailInvitations.sql`. Tạo migration mới để phục hồi `EmailInvitations`; database mới có bảng trong baseline `03_ContentDb_Full.sql`, database cũ chạy migration tiến về phía trước.
- E2E phải gắn `TestRunId` duy nhất vào dữ liệu test và cleanup đúng những record do run tạo. Không dùng wildcard rộng hoặc xóa toàn bảng invitation/registration trên database dùng chung.
- Quét đường dẫn tuyệt đối trên toàn bộ Markdown của repository, bao gồm chính file kế hoạch; tiêu chí là 0 đường dẫn `file:///<DRIVE>:/Users/...`, không phụ thuộc số lượng ban đầu.

---

## Verification Plan

### Automated Tests (Chạy lại toàn bộ sau chỉnh sửa cuối — 0 bỏ qua)
1. **Backend Build & Unit Tests + Coverage:**
   - Thêm test classes mới trong `GiveAid.Tests`: `InvitationTests` (R-06: validation, self-invite, authorization, distributed/local rate-limit behavior), `OutboxEncryptionTests` (R-03: AES-GCM, AAD, nonce/tag, stable key, key rotation, no plaintext token in payload), `DonationIdempotencyTests` (R-01: HMAC fingerprint, scope, `409` payload mismatch conflict, stable replay), `DurableConsumerIdempotencyTests` (R-02: duplicate `Completed`, concurrent claim, stale lease, lease owner, attempt count, failure unlock, retention).
   - Chạy:
     ```powershell
     dotnet restore backend/eProject.slnx
     dotnet build backend/eProject.slnx -c Release --no-restore
     dotnet test backend/Tests/GiveAid.Tests/GiveAid.Tests.csproj -c Release --no-build --collect:"XPlat Code Coverage" --logger "trx;LogFileName=unit-tests.trx"
     ```
2. **Backend Integration Tests (Testcontainers SQL Server 2022 + RabbitMQ + Mailpit):**
   - Cập nhật `GiveAidPlatformFixture.cs` khởi tạo `NotificationDb` (`04_NotificationDb_Full.sql`) + EF Migration verification + `OUTBOX_ENCRYPTION_KEY` + `DONATION_FINGERPRINT_KEY`; mọi producer/consumer trong cùng test run phải dùng cùng Outbox key.
   - Kiểm thử thêm: `IdempotencyKey` cùng payload replay; fingerprint khác trả `409`; scope riêng cho user/anonymous; kiểm tra `OutboxMessage` không chứa raw token/PII đã bảo vệ; kiểm tra key vẫn giải mã được sau restart và rotation; hai replica cùng claim một MessageId không xử lý song song; message `Completed` được redelivery thì không gửi email lần nữa; `POST /api/content/invitations` ghi ContentDb + Outbox cùng transaction, RabbitMQ down rồi phục hồi vẫn gửi Mailpit; rate limit `429` được chia sẻ đúng khi chạy nhiều instance.
   - Chạy:
     ```powershell
     dotnet test backend/Tests/GiveAid.IntegrationTests/GiveAid.IntegrationTests.csproj -c Release --no-build --logger "trx;LogFileName=integration-tests.trx"
     ```
   - **Không đặt tiêu chí “SMTP exactly-once” trong test:** kiểm tra durable deduplication cho message đã `Completed` và concurrency/lease. Bổ sung failure-injection test cho crash sau SMTP accept nhưng trước khi đánh dấu `Completed`; ghi nhận đây là giới hạn at-least-once, có thể gửi trùng nếu provider không hỗ trợ idempotency.
3. **Frontend Lint, TypeCheck, Vitest, Build & Playwright E2E:**
   - Chạy:
     ```powershell
     npm --prefix frontend run lint
     npm --prefix frontend run typecheck
     npm --prefix frontend test
     npm --prefix frontend run build
     # Chạy trên stack thật (E2E_REQUIRE_ADMIN=true, 0 test.skip):
     npm --prefix frontend run e2e
     ```
4. **Docker Compose, 4 DB Backup/Restore & Link/Secret Audit:**
   - `docker compose -f docker-compose.yml config --quiet` & `docker compose -f docker-compose.prod.yml config --quiet`
   - Chạy `BACKUP DATABASE`, `RESTORE VERIFYONLY` và Trial `RESTORE DATABASE ..._Verify` cho cả **4 DB** (`IdentityDb`, `DonationDb`, `ContentDb`, `NotificationDb`) kèm SHA-256 checksums.
   - Chạy kiểm tra link tuyệt đối `Select-String -Pattern 'file:///[A-Z]:/Users/'` trên toàn bộ Markdown trong repository (= 0), bao gồm `docs/`, README, BACKLOG, ROADMAP và file kế hoạch; đồng thời kiểm tra Git history/working-tree secret scan.

### Manual Verification (Phía Người Dùng Khi Đóng Gói / Nộp Bài)
1. Kiểm tra diff và **commit + push** nhánh `develop` lên GitHub để kích hoạt `.github/workflows/ci.yml`, lấy **Run URL / Run ID** (`R-07`) điền vào `TESTING_DOCUMENTATION.md` & `STATUS_MAIL_2.md`.
2. Trên repo clone đầy đủ `.git`, chạy Gitleaks full-history scan và bật Secret Scanning / Push Protection trên GitHub UI (`R-10`).
3. Lưu gói evidence bàn giao riêng ngoài repo public (`.trx`, `coverage.cobertura.xml`, Playwright HTML report, 4 file `.bak` kèm SHA-256, và Certificate of Completion chính thức khi được cấp).
4. Xác nhận E2E cleanup chỉ xóa dữ liệu thuộc `TestRunId` của chính lần chạy; không chạy cleanup wildcard trên database dùng chung.
