# Tài liệu Cơ sở dữ liệu (Database Documentation) — Give-AID NGO Platform

**Phiên bản:** 2.2  
**Cập nhật:** 01/12/2026  
**Hệ quản trị CSDL:** Microsoft SQL Server 2022 (`Database-per-service`)  
**Đối chiếu mã nguồn & SQL:**
- [01_IdentityDb_Full.sql](../database/01_IdentityDb_Full.sql) & [AppIdentityDbContext.cs](../backend/Services/Identity/Identity.Api/Data/AppIdentityDbContext.cs)
- [02_DonationDb_Full.sql](../database/02_DonationDb_Full.sql) & [DonationDbContext.cs](../backend/Services/Donation/Donation.Api/Data/DonationDbContext.cs)
- [03_ContentDb_Full.sql](../database/03_ContentDb_Full.sql) & [ContentDbContext.cs](../backend/Services/Content/Content.Api/Data/ContentDbContext.cs)
- [04_NotificationDb_Full.sql](../database/04_NotificationDb_Full.sql) & [NotificationDbContext.cs](../backend/Services/Notification/Notification.Api/Data/NotificationDbContext.cs) (EF Core Migration: `InitialNotificationDb`)
- Migrations idempotent: [database/migrations/](../database/migrations)

---

## 1. Kiến trúc Database-per-Service

Give-AID tách vật lý **4 cơ sở dữ liệu** riêng biệt trên SQL Server theo ranh giới microservice:

| Service | Port | Database | Số bảng / View | Trách nhiệm |
|---|---:|---|---|---|
| **Identity.Api** | `5131` | `IdentityDb` | 16 bảng | Tài khoản, vai trò, phân quyền RBAC/Permission, Refresh Token rotation, Lockout, Audit Log, đơn đăng ký Nhà từ thiện, Transactional Outbox. |
| **Donation.Api** | `5141` | `DonationDb` | 5 bảng + 1 View | Danh mục chiến dịch (`Causes`), giao dịch quyên góp (`Donations`) kèm `IdempotencyScope`, `RequestFingerprint` HMAC-SHA256, tracking token hash 32B, View thống kê `vw_DonationStatistics`, Transactional Outbox. |
| **Content.Api** | `5151` | `ContentDb` | 14 bảng | Đối tác NGO, `NgoCauses`, chương trình tình nguyện & đăng ký tham gia, 7 trang About CMS, Partners, Gallery, Queries Help Centre & replies, `EmailInvitations` (R-06), Transactional Outbox. |
| **Notification.Api** | `5121` | `NotificationDb` | 1 bảng nghiệp vụ + `__EFMigrationsHistory` | Bảng `ProcessedMessages` chống trùng lặp bền vững (durable inbox deduplication với Lease & RowVersion CAS) cho mọi RabbitMQ consumer. |

### Quy tắc không tạo Foreign Key Cross-Database
Các cột tham chiếu định danh người dùng hoặc dữ liệu giữa các service như `Donations.UserId`, `Causes.CreatorUserId`, `AboutPages.UpdatedBy`, `ProgrammeRegistrations.UserId`, `Queries.UserId`, `QueryReplies.ResponderUserId`, `EmailInvitations.SenderUserId` là **tham chiếu logic (`uniqueidentifier`)**, **không tạo ràng buộc Foreign Key cross-database** ở tầng SQL Server để:
- Đảm bảo từng service deploy, migrate, backup và scale độc lập.
- Phù hợp chuẩn SQL Server (không hỗ trợ native cross-DB FK constraints) và nguyên tắc cô lập dữ liệu trong kiến trúc microservices.
- Trao đổi sự kiện bất đồng bộ qua **RabbitMQ + MassTransit Transactional Outbox** (`OutboxState`, `OutboxMessage`, `InboxState`), với toàn bộ payload nhạy cảm mã hóa AES-256-GCM AAD (`OutboxEncryption`).

> **Lưu ý về môi trường Development nâng cấp từ bản cũ:** Nếu instance SQL Server local từng chạy bản monolithic ban đầu trước khi tách DB, `IdentityDb` có thể vẫn còn các bảng cũ chưa drop. Khi khởi tạo sạch từ `database/01..04_*.sql`, từng DB tách biệt đúng schema chuẩn (đã kiểm chứng qua Testcontainers trong `SqlServerPersistenceAndRetryTests`).

---

## 2. Cơ sở dữ liệu 1: `IdentityDb`

**File ERD nguồn:** [IdentityDb.mmd](./erd/IdentityDb.mmd)

### 2.1. Sơ đồ ERD (`IdentityDb`)

```mermaid
erDiagram
    AspNetUsers ||--o{ AspNetUserRoles : "has"
    AspNetRoles ||--o{ AspNetUserRoles : "assigned"
    AspNetUsers ||--o{ AspNetUserClaims : "has"
    AspNetUsers ||--o{ AspNetUserLogins : "has"
    AspNetUsers ||--o{ AspNetUserTokens : "has"
    AspNetRoles ||--o{ AspNetRoleClaims : "has"
    AspNetRoles ||--o{ RolePermissions : "grants"
    Permissions ||--o{ RolePermissions : "mapped"
    AspNetUsers ||--o{ UserPermissions : "overrides"
    Permissions ||--o{ UserPermissions : "overridden"
    AspNetUsers ||--o{ RefreshTokens : "owns"
    AspNetUsers ||--o{ AuditLogs : "target_of"
    AspNetUsers ||--o{ PhilanthropistRequests : "submits"
    OutboxState ||--o{ OutboxMessage : "batches"
    InboxState ||--o{ OutboxMessage : "tracks"
```

### 2.2. Danh sách bảng, Khóa & Index (`IdentityDb` — 16 bảng)

| Bảng | Khóa chính (PK) | Khóa ngoại (FK) & Cascade | Index / Unique Constraint nổi bật |
|---|---|---|---|
| `AspNetUsers` | `Id` (`uniqueidentifier`) | — | `UserNameIndex` (UNIQUE WHERE `NormalizedUserName IS NOT NULL`), `EmailIndex` (`NormalizedEmail`). Mở rộng `FullName`, `AvatarUrl`, `Occupation`, `IsActive`, `CreatedAt`, `UpdatedAt`. |
| `AspNetRoles` | `Id` (`uniqueidentifier`) | — | `RoleNameIndex` (UNIQUE WHERE `NormalizedName IS NOT NULL`). Seed 3 vai trò: `Admin`, `User`, `Philanthropist`. |
| `AspNetUserRoles` | `(UserId, RoleId)` | `UserId -> AspNetUsers(Id)` CASCADE; `RoleId -> AspNetRoles(Id)` CASCADE | `IX_AspNetUserRoles_RoleId` |
| `AspNetUserClaims` | `Id` (`int IDENTITY`) | `UserId -> AspNetUsers(Id)` CASCADE | `IX_AspNetUserClaims_UserId` |
| `AspNetUserLogins` | `(LoginProvider, ProviderKey)` | `UserId -> AspNetUsers(Id)` CASCADE | `IX_AspNetUserLogins_UserId` |
| `AspNetUserTokens` | `(UserId, LoginProvider, Name)` | `UserId -> AspNetUsers(Id)` CASCADE | — |
| `AspNetRoleClaims` | `Id` (`int IDENTITY`) | `RoleId -> AspNetRoles(Id)` CASCADE | `IX_AspNetRoleClaims_RoleId` |
| `Permissions` | `Id` (`uniqueidentifier`) | — | `IX_Permissions_Code` (UNIQUE `Code`), `IX_Permissions_GroupName`. `CreatedAt` có `DEFAULT SYSUTCDATETIME()`. |
| `RolePermissions` | `(RoleId, PermissionId)` | `RoleId -> AspNetRoles(Id)` CASCADE; `PermissionId -> Permissions(Id)` CASCADE | `IX_RolePermissions_PermissionId`. `CreatedAt` có `DEFAULT SYSUTCDATETIME()`. |
| `UserPermissions` | `(UserId, PermissionId)` | `UserId -> AspNetUsers(Id)` CASCADE; `PermissionId -> Permissions(Id)` CASCADE | `IX_UserPermissions_PermissionId`. Hỗ trợ ghi đè quyền cấp User (`IsGranted`). `CreatedAt` có `DEFAULT SYSUTCDATETIME()`. |
| `RefreshTokens` | `Id` (`uniqueidentifier`) | `UserId -> AspNetUsers(Id)` CASCADE | `IX_RefreshTokens_Token` (UNIQUE `Token`), `IX_RefreshTokens_UserId`. Lưu `JwtId`, `IsUsed`, `IsRevoked`, `ReplacedByToken`, `CreatedByIp` phục vụ Refresh Token Rotation & Reuse Detection. |
| `AuditLogs` | `Id` (`uniqueidentifier`) | `TargetUserId -> AspNetUsers(Id)` CASCADE | `IX_AuditLogs_TargetUserId`. Ghi lại hành động thay đổi trạng thái tài khoản/quyền. |
| `PhilanthropistRequests` | `Id` (`uniqueidentifier`) | `UserId -> AspNetUsers(Id)` CASCADE | `IX_PhilanthropistRequests_UserId`. Quản lý hồ sơ nâng cấp tài khoản lên vai trò `Philanthropist`. |
| `InboxState` | `Id` (`bigint IDENTITY`) | — | `AK_InboxState_MessageId_ConsumerId` (UNIQUE), `IX_InboxState_Delivered`. |
| `OutboxState` | `OutboxId` (`uniqueidentifier`) | — | `IX_OutboxState_Created`. |
| `OutboxMessage` | `SequenceNumber` (`bigint IDENTITY`) | `OutboxId -> OutboxState(OutboxId)`; `(InboxMessageId, InboxConsumerId) -> InboxState(MessageId, ConsumerId)` | `IX_OutboxMessage_EnqueueTime`, `IX_OutboxMessage_ExpirationTime`, 2 filtered unique indexes trên Outbox/Inbox SequenceNumber. |

> **Tách biệt Seed Development & Production (`F-01`):** Script [01_IdentityDb_Full.sql](../database/01_IdentityDb_Full.sql) chỉ khởi tạo schema, roles (`Admin`, `Manager`, `User`), `Permissions` và `RolePermissions` (không tạo tài khoản mẫu). Tài khoản `admin@eproject.com` chỉ nằm trong [01_IdentityDb_DevelopmentSeed.sql](../database/seeds/01_IdentityDb_DevelopmentSeed.sql) (được `start.ps1` tự động chạy khi `ASPNETCORE_ENVIRONMENT=Development`). Staging/Production sử dụng [bootstrap-production-admin.ps1](../database/scripts/bootstrap-production-admin.ps1) (`ProductionAdminBootstrapper`).

---

## 3. Cơ sở dữ liệu 2: `DonationDb`

**File ERD nguồn:** [DonationDb.mmd](./erd/DonationDb.mmd)

### 3.1. Sơ đồ ERD (`DonationDb`)

```mermaid
erDiagram
    Causes ||--o{ Donations : "receives (NO ACTION)"
    OutboxState ||--o{ OutboxMessage : "batches"
    InboxState ||--o{ OutboxMessage : "tracks"
```

### 3.2. Danh sách bảng, View, Khóa & Index (`DonationDb` — 5 bảng + 1 View)

| Đối tượng | Loại | Khóa chính / Khóa ngoại | Cột & Ràng buộc bảo mật trọng yếu |
|---|---|---|---|
| `Causes` | Table | PK `Id` (`int IDENTITY`) | `IX_Causes_Slug` (UNIQUE `Slug`), `IX_Causes_IsActive_DisplayOrder`. Chứa `ApprovalStatus` (`Approved`/`Pending`/`Rejected`), `CreatorUserId` (logical ref). Seed 6 danh mục gây quỹ chuẩn USD. |
| `Donations` | Table | PK `Id` (`uniqueidentifier`); FK `CauseId -> Causes(Id)` (`ON DELETE NO ACTION` / EF `Restrict`) | • `IX_Donations_TransactionCode` (UNIQUE `TransactionCode`, format `GD-YYYYMMDD-NNNNNN`).<br>• `IX_Donations_IdempotencyScope_IdempotencyKey` (UNIQUE filtered `WHERE [IdempotencyKey] IS NOT NULL`) cô lập theo phạm vi `IdempotencyScope` (`NOT NULL`: `user:<UserId>` cho endpoint `[Authorize]`).<br>• `RequestFingerprint` (`nvarchar(128)`) & `FingerprintKeyId` (`nvarchar(32)`): chữ ký **HMAC-SHA256** canonical v2 trên dữ liệu nghiệp vụ + digest thẻ giả lập (không chứa/lưu PAN/CVV); phát hiện xung đột `409 IDEMPOTENCY_KEY_CONFLICT` khi dùng lại key với payload khác.<br>• `IX_Donations_CauseId_Status`, `IX_Donations_Status_CreatedAt`, `IX_Donations_UserId_CreatedAt`.<br>• `TrackingTokenHash` (`varbinary(32)`): **chỉ lưu SHA-256 hash 32 bytes**, không lưu token gốc trong DB và đã gỡ bỏ hoàn toàn thuộc tính `TrackingToken` khỏi `DonationReceiptResponse` & `TrackingTokenRotateResponse`.<br>• `CardLastFour` (`nvarchar(10)`): **không có cột full PAN hoặc CVV trong DB**. |
| `InboxState`, `OutboxState`, `OutboxMessage` | Outbox Tables | Giống chuẩn MassTransit ở trên | Đảm bảo lưu `Donation` thành công trước khi phát hành sự kiện biên lai `DonationCompletedEvent` (đã mã hóa AES-256-GCM AAD) sang RabbitMQ mà không bị mất/trùng message khi retry collision `TransactionCode`. |
| `vw_DonationStatistics` | View | — | Tổng hợp theo từng `Cause`: `TotalDonations`, `SuccessfulDonations`, `TotalAmountRaised`, `MinDonationAmount`, `MaxDonationAmount`. |

---

## 4. Cơ sở dữ liệu 3: `ContentDb`

**File ERD nguồn:** [ContentDb.mmd](./erd/ContentDb.mmd)

### 4.1. Sơ đồ ERD (`ContentDb`)

```mermaid
erDiagram
    Ngos ||--o{ NgoCauses : "participates"
    Causes ||--o{ NgoCauses : "tagged"
    Ngos ||--o{ Programmes : "organizes (CASCADE)"
    Programmes ||--o{ ProgrammeRegistrations : "registers (CASCADE)"
    Programmes ||--o{ Galleries : "showcases (SET NULL)"
    Queries ||--o{ QueryReplies : "replied_by (CASCADE)"
    OutboxState ||--o{ OutboxMessage : "batches"
    InboxState ||--o{ OutboxMessage : "tracks"
```

### 4.2. Danh sách bảng, Khóa & Index (`ContentDb` — 14 bảng)

| Bảng | Khóa chính (PK) | Khóa ngoại (FK) & Hành vi xóa | Index / Ghi chú nghiệp vụ |
|---|---|---|---|
| `Ngos` | `Id` (`int IDENTITY`) | — | Danh sách tổ chức NGO đối tác (`Name`, `ContactEmail`, `Phone`, `Address`, `IsActive`, `DisplayOrder`). |
| `Causes` | `Id` (`int IDENTITY`) | — | Bản sao phục vụ gắn nhãn lĩnh vực hoạt động cho NGO trong `ContentDb` (tách biệt vật lý với `DonationDb.Causes`). |
| `NgoCauses` | `(NgoId, CauseId)` | `NgoId -> Ngos(Id)` CASCADE; `CauseId -> Causes(Id)` CASCADE | `IX_NgoCauses_CauseId`. Bảng nối N-N giữa NGO và Cause. |
| `Programmes` | `Id` (`int IDENTITY`) | `NgoId -> Ngos(Id)` CASCADE | `IX_Programmes_NgoId`, `IX_Programmes_Status_StartDate`. Chương trình/sự kiện thiện nguyện gắn với NGO. Seed tối thiểu 1 NGO + 1 Programme `Active`. |
| `ProgrammeRegistrations` | `Id` (`int IDENTITY`) | `ProgrammeId -> Programmes(Id)` CASCADE | • `IX_ProgrammeRegistrations_ProgrammeId_UserId` (UNIQUE filtered `WHERE [UserId] IS NOT NULL`) chống đăng ký trùng lặp cho thành viên.<br>• `IX_ProgrammeRegistrations_ProgrammeId_Email` hỗ trợ cả khách vãng lai (`UserId IS NULL`) lẫn thành viên. |
| `AboutPages` | `Id` (`int IDENTITY`) | — | `IX_AboutPages_Slug` (UNIQUE `Slug`). Quản trị nội dung 7 trang con About CMS. |
| `Partners` | `Id` (`int IDENTITY`) | — | `IX_Partners_IsActive_DisplayOrder`. Đối tác liên kết và logo. |
| `Galleries` | `Id` (`int IDENTITY`) | `ProgrammeId -> Programmes(Id)` `ON DELETE SET NULL` (nullable) | `IX_Galleries_ProgrammeId`. Thư viện ảnh hoạt động thực địa. |
| `Queries` | `Id` (`int IDENTITY`) | — | `IX_Queries_Status_CreatedAt`, `IX_Queries_UserId`. Hộp thư Help Centre / Contact Us (`Status`: Pending/Answered/Resolved). |
| `QueryReplies` | `Id` (`int IDENTITY`) | `QueryId -> Queries(Id)` CASCADE | `IX_QueryReplies_QueryId`. Hỗ trợ Admin trả lời nhiều lượt kèm `ResponderUserId`. |
| `EmailInvitations` | `Id` (`int IDENTITY`) | — | `IX_EmailInvitations_SenderUserId`, `CK_EmailInvitations_Status` (`Queued`, `Sent`, `Failed`). Khôi phục đầy đủ cho tính năng Friend Invitation (R-06), danh tính người gửi lấy từ JWT claims. |
| `InboxState`, `OutboxState`, `OutboxMessage` | PK chuẩn MassTransit | FK chuẩn MassTransit | Phục vụ phát hành thông báo trả lời Help Centre (`QueryRepliedEvent`) và mời bạn bè (`FriendInvitationRequestedEvent`) đáng tin cậy. |

> **Lịch sử migration bảng `EmailInvitations`:** File lịch sử [20261130_Drop_EmailInvitations.sql](../database/migrations/20261130_Drop_EmailInvitations.sql) được giữ nguyên theo quy tắc append-only; migration tiến tiếp [20261201_Restore_EmailInvitations.sql](../database/migrations/20261201_Restore_EmailInvitations.sql) khôi phục bảng `EmailInvitations` và seed NGO/Programme mặc định.

---

## 5. Cơ sở dữ liệu 4: `NotificationDb` (`R-02`)

**File ERD nguồn:** [NotificationDb.mmd](./erd/NotificationDb.mmd)  
**EF Core Migration:** `20261201062740_InitialNotificationDb` (`backend/Services/Notification/Notification.Api/Data/Migrations/`)

### 5.1. Danh sách bảng & Cơ chế Deduplication (`NotificationDb`)

| Bảng | Khóa chính / Unique Constraint | Cột & Cơ chế vận hành |
|---|---|---|
| `ProcessedMessages` | PK `Id` (`uniqueidentifier`); **Unique Index** `UQ_ProcessedMessages_MessageId_ConsumerName` trên `(MessageId, ConsumerName)` | • Trạng thái (`CK_ProcessedMessages_Status`): `Processing`, `Succeeded`, `Failed`, `DeadLettered`.<br>• Lease & Concurrency: `AttemptCount`, `LeaseId`, `LeaseOwner`, `LastAttemptAtUtc`, `LockedUntilUtc` (index `IX_ProcessedMessages_Status_LockedUntilUtc`), `RowVersion` (`rowversion` CAS).<br>• Lưu vết an toàn: `LastErrorCode` (`nvarchar(128)` — chỉ mã lỗi chuẩn hóa, không chứa email/token/PII).<br>• Dọn dẹp retention: `ExpiresAtUtc` (`IX_ProcessedMessages_ExpiresAtUtc`) được `ProcessedMessageCleanupService` xóa theo batch sau cửa sổ retention (mặc định 30 ngày, >= 14 ngày). |
| `__EFMigrationsHistory` | PK `MigrationId` (`nvarchar(150)`) | Ghi nhận bản EF Core migration `20261201062740_InitialNotificationDb`. |

> **Lưu ý kiến trúc (At-least-once SMTP boundary):** Do giao thức SMTP bên ngoài không hỗ trợ two-phase commit phân tán với SQL Server, nếu worker crash *đúng khoảnh khắc sau khi SMTP server chấp nhận email nhưng trước khi SQL cập nhật `Status='Succeeded'`*, khi hết lease bản ghi sẽ được worker khác reclaim để bảo đảm **at-least-once delivery kèm durable deduplication** (không tuyên bố SMTP exactly-once tuyệt đối).

---

## 6. Quản lý Migration và Khởi tạo Schema

Thứ tự khởi tạo chuẩn trên SQL Server sạch (được dùng bởi `start.ps1`, `GiveAidPlatformFixture` và CI workflow):

1. `database/01_IdentityDb_Full.sql` *(schema + Roles/Permissions sạch, không seed admin mẫu)*
2. `database/02_DonationDb_Full.sql`
3. `database/03_ContentDb_Full.sql`
4. `database/04_NotificationDb_Full.sql`
5. Áp dụng lần lượt toàn bộ file trong `database/migrations/*.sql` (theo dõi lịch sử đã chạy tại `[ContentDb].[dbo].[AppliedSqlMigrations]` trong `start.ps1` để không chạy lặp lại file lịch sử):
   - `20261130_Add_Donation_IdempotencyKey.sql`: thêm cột `IdempotencyKey` (`nvarchar(100)`).
   - `20261130_Add_Donation_TrackingTokenHash.sql`: thêm cột `TrackingTokenHash` (`varbinary(32)`).
   - `20261130_Drop_EmailInvitations.sql`: migration lịch sử trước v2.2 (giữ nguyên không chỉnh sửa).
   - `20261201_Add_Donation_IdempotencyScope_And_Fingerprint.sql`: thêm `IdempotencyScope NOT NULL`, `RequestFingerprint`, `FingerprintKeyId` và chuyển unique index sang `IX_Donations_IdempotencyScope_IdempotencyKey`.
   - `20261201_Restore_EmailInvitations.sql`: migration tiến tiếp khôi phục `EmailInvitations` kèm constraint `CK_EmailInvitations_Status` và seed mặc định NGO/Programme.
6. Khởi tạo Admin theo môi trường (`F-01`):
   - **Development:** `database/seeds/01_IdentityDb_DevelopmentSeed.sql` (tự động chạy bởi `start.ps1`).
   - **Staging / Production:** `.\database\scripts\bootstrap-production-admin.ps1 -Environment Production` (đọc `BOOTSTRAP_ADMIN_EMAIL` / `BOOTSTRAP_ADMIN_PASSWORD`, từ chối `admin@eproject.com`).

Các file `.mmd` có thể render sang SVG/PNG bằng Mermaid CLI (`mmdc`) hoặc xem trực tiếp trên GitHub / VS Code / Antigravity Markdown preview.
