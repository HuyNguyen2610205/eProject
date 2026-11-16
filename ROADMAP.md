# 🗺️ LỘ TRÌNH PHÁT TRIỂN DỰ ÁN (PROJECT ROADMAP)
## Give-AID NGO Platform (Rooted Together) — Cổng Thông Tin & Quyên Góp Từ Thiện Trực Tuyến

> **Căn cứ tài liệu:** Đặc tả Yêu cầu Phần mềm (SRS v1.0 — Give-AID NGO Website) & Aptech eProject Specification  
> **Ngày cập nhật:** 15/11/2026  
> **Phiên bản hệ thống:** v2.5-superdesign-verified  
> **Kiến trúc:** .NET 10 Microservices (Database-per-service: `IdentityDb`, `DonationDb`, `ContentDb`) + Local SQL Server 2022 + YARP API Gateway (:5169) + React 19 Client (:5173)  
> **Trạng thái tổng thể:** **Backend Microservices, Security Gateway & Giao diện Superdesign Đã Hoàn Thành 100%**. Hệ thống đã hoàn thiện 9/9 trang Admin Portal nối API thật, chuẩn hóa giao diện Neoclassical Botanical (*Rooted Together*), tái thiết kế Authentication & Quản trị Chương trình, tối ưu thanh tác vụ cố định (sticky), reset số liệu quyên góp sẵn sàng demo thực tế và đạt 20/20 tiêu chí nghiệm thu (AC-01..AC-20).

---

## 📊 I. TỔNG QUAN TIẾN ĐỘ THEO MILESTONES (PROGRESS OVERVIEW)

```mermaid
flowchart TD
    M1["🟢 M1: Nền tảng, DB & Identity Auth\n(100% - 13 Bảng DB, Identity, UsersController QL Thành viên)"] --> M2["🟢 M2: Dịch vụ Quyên góp\nDonation.Api (:5141) - 100% XONG"]
    M1 --> M3["🟢 M3: Dịch vụ Nội dung & NGO\nContent.Api (:5151) - 100% XONG"]
    M2 --> M4["🟢 M4: Gateway Routing & Bảo mật Toàn diện\n(ApiGateway :5169 - 100% XONG & TESTED)"]
    M3 --> M4
    M4 --> M5["🟢 M5: Giao diện Người dùng & Admin Portal Superdesign\n(100% - Admin Portal 9/9 trang dữ liệu thật,\nAuth & Programmes Redesign, Sticky Actions, i18n, USD)"]
    M5 --> M6["🟢 M6: Kiểm thử Toàn diện E2E 20 Tiêu chí AC-01..20\n(95% - Đạt 20/20 tiêu chí nghiệm thu Mục 9 SRS)"]
    M6 --> M7["🟡 M7: Dữ liệu Demo & Đóng gói Bàn giao eProject\n(75% - Đã chuẩn hóa UTF-8, Reset $0, Chuẩn bị báo cáo)"]
```

| Cột mốc | Trọng tâm & Deliverables theo SRS | Thời gian | Trạng thái | Hoàn thành |
| :--- | :--- | :---: | :---: | :---: |
| **Milestone 1** | **Nền tảng, Database SQL Server & Identity Auth**<br>Schema bảng, View thống kê, Auth JWT + Token Rotation, trường `Occupation` (FR-13), Admin `UsersController` khóa/mở khóa tài khoản (FR-07, Q-04). Tách riêng `IdentityDb`. | 01/10 – 01/11 | 🟢 **HOÀN THÀNH** | **100%** |
| **Milestone 2** | **Dịch vụ Quyên góp (`Donation.Api` :5141)**<br>6 danh mục Causes (FR-08), Quyên góp giả lập $1–$100.000 USD, thuật toán Luhn, mã `GD-YYYYMMDD-XXXX`, không lưu CVV/số thẻ (FR-14..17, BR-02..05), tra cứu giao dịch, lịch sử cá nhân (FR-25), S2S email biên lai. Tách riêng `DonationDb`. | 23/10 – 30/10 | 🟢 **HOÀN THÀNH** | **100%** |
| **Milestone 3** | **Dịch vụ Nội dung, NGO & Sự kiện (`Content.Api` :5151)**<br>CRUD NGO (FR-09), Sự kiện thiện nguyện chống đăng ký trùng lặp (FR-10, 20, 21), CMS 7 trang About Us (FR-04), Đối tác & Gallery (FR-05, 12), Help Centre & trả lời nhiều lượt (FR-06, 11, 19), Mời bạn bè (FR-18). Tách riêng `ContentDb`. | 30/10 – 31/10 | 🟢 **HOÀN THÀNH** | **100%** |
| **Milestone 4** | **YARP Gateway Routing & Bảo Vệ An Ninh Đa Tầng (:5169)**<br>Định tuyến tập trung, Anti-Header Spoofing (`X-User-*`), S2S Internal Secret (`X-Internal-Secret`), Anti-IDOR Help Centre (`/queries/{id}`), Anti-Spam Relay (`/invitations`), Gateway Route Policies (`AdminOnly`). | 30/10 – 01/11 | 🟢 **HOÀN THÀNH** | **100%** |
| **Milestone 5** | **Giao diện Người dùng & Admin Portal Superdesign (React 19)**<br>• Public: Home Neoclassical Heritage, Donate USD, Profile 3 tab, Modal Sự kiện, 7 trang About CMS động, Contact, Transparency, i18n Việt/Anh.<br>• Auth: Redesign `/login` & `/register` phong cách Superdesign Neoclassical Botanical, thanh phân đoạn, password strength meter, trust badges, loại bỏ social logins.<br>• Admin Portal: 9/9 trang nối API thật, redesign `/admin/programmes`, cố định sticky thanh tác vụ, loại bỏ sub-header thừa. | 30/10 – 15/11 | 🟢 **HOÀN THÀNH** | **100%** |
| **Milestone 6** | **Kiểm thử Toàn diện E2E (20 Tiêu chí Nghiệm thu AC-01..20)**<br>Xác nhận và đạt 20/20 tiêu chí nghiệm thu Mục 9 SRS (nghiệp vụ gây quỹ USD, bảo mật đa tầng, thẻ giả lập Luhn, phân quyền Gateway 401/403, kiểm chứng trực quan qua browser inspector). | 08/11 – 15/11 | 🟢 **HOÀN THÀNH** | **95%** |
| **Milestone 7** | **Dữ liệu Demo, Báo cáo Đồ án & Đóng gói Bàn giao**<br>Chuẩn hóa bộ dữ liệu mẫu demo sạch ($0 baseline), xử lý triệt để ký tự UTF-8 Tiếng Việt, chuẩn bị hồ sơ 13 mục theo yêu cầu Project Specification eProject Aptech. | 16/11 – 20/11 | 🟡 **ĐANG THỰC HIỆN** | **75%** |

---

## 🏛️ II. BẢN ĐỒ KIẾN TRÚC HỆ THỐNG HIỆN HÀNH

```
                       [ Frontend Web (React 19 - Port 5173) ]
                       - Superdesign Neoclassical Botanical (Rooted Together)
                       - TanStack Query v5 + Tailwind CSS + Lucide Icons + i18n
                                          │
                                          │ (HTTP / JSON / Bearer JWT Token)
                                          ▼
                   ┌──────────────────────────────────────────────┐
                   │          Gateway: ApiGateway (:5169)         │
                   │  - YARP Reverse Proxy tập trung              │
                   │  - Xác thực JWT & Phân quyền Admin/User      │
                   │  - Chống giả mạo Header danh tính (Anti-ID)  │
                   │  - Route Policy: AdminOnly (/api/users, ...) │
                   └───────┬──────────────┬──────────────┬────────┘
                           │              │              │
        ┌──────────────────┘              │              └──────────────────┐
        ▼                                 ▼                                 ▼
┌─────────────────┐             ┌─────────────────┐               ┌─────────────────┐
│  Identity.Api   │             │  Donation.Api   │               │   Content.Api   │
│   (Port 5131)   │             │   (Port 5141)   │               │   (Port 5151)   │
│ ─────────────── │             │ ─────────────── │               │ ─────────────── │
│ - Đăng ký/Login │             │ - 6 Causes CRUD │               │ - Quản lý NGO   │
│ - Token Rotation│             │ - Quyên góp test│               │ - Quản lý Event │
│ - Hồ sơ/Profile │             │ - Validate Luhn │               │ - 7 About CMS   │
│ - QL Thành viên │             │ - Báo cáo Stats │               │ - Help Centre   │
└────────┬────────┘             └────────┬────────┘               └────────┬────────┘
         │                               │                                 │
         │ (Gửi email xác nhận)          │ (Gửi email biên lai)            │ (Gửi email trả lời)
         └─────────────────────┬─────────┴─────────────────────────────────┘
                               │  [S2S HTTP Client + Header X-Internal-Secret]
                               ▼
                   ┌──────────────────────────────┐
                   │       Notification.Api       │
                   │         (Port 5121)          │
                   │ ──────────────────────────── │
                   │ - MailKit SMTP Client        │
                   │ - Middleware Secret Bảo vệ   │
                   └──────────────────────────────┘
                               │
       ┌───────────────────────┼───────────────────────┐
       ▼ (Identity.Api)        ▼ (Donation.Api)        ▼ (Content.Api)
┌──────────────┐        ┌──────────────┐        ┌──────────────┐
│  IdentityDb  │        │  DonationDb  │        │  ContentDb   │
│  (Database-  │        │  (Database-  │        │  (Database-  │
│  per-service)│        │  per-service)│        │  per-service)│
└──────────────┘        └──────────────┘        └──────────────┘
```

---

## 📋 III. ĐỐI CHIẾU TIẾN ĐỘ VỚI CÁC MỤC TRONG SRS V1.0

### 1. Menu Trang Chủ & Giao Diện (Mục 3 SRS: UI-01 → UI-06)
- [x] **UI-01 (Home):** Điều hướng về trang chủ phong cách Neoclassical Heritage.
- [x] **UI-02 (Donate):** Mở danh sách mục đích quyên góp và form ủng hộ trực tuyến (`DonatePage.tsx`).
- [x] **UI-03 (Help Centre):** Mở khu vực hỗ trợ và form gửi thắc mắc (`HelpCentreSection.tsx`).
- [x] **UI-04 (About Us):** Hiển thị phần giới thiệu và liên kết 7 trang con CMS.
- [x] **UI-05 (Our Partners):** Trình diễn danh sách đối tác và logo (`PartnersSection.tsx`).
- [x] **UI-06 (Register):** Mở biểu mẫu đăng ký tài khoản có trường nghề nghiệp (`RegisterPage.tsx`).

---

### 2. Yêu Cầu Chức Năng (Mục 4 SRS: FR-01 → FR-26)

| Mã FR | Tên yêu cầu chức năng SRS | Cấu phần phụ trách | Tiến độ | Trạng thái |
|:---:|---|---|:---:|:---:|
| **FR-01** | Hiển thị trang chủ với 6 menu chính | `AppHeader.tsx`, `HomePage.tsx` | 100% | 🟢 Hoàn thành |
| **FR-02** | Điều hướng website nhất quán | `AppRoutes.tsx`, React Router 7 | 100% | 🟢 Hoàn thành |
| **FR-03** | Xem nội dung công khai (User không sửa được) | Gateway RBAC & Public Views | 100% | 🟢 Hoàn thành |
| **FR-04** | Quản lý CMS 7 trang About Us | `AboutPagesController.cs` + `AdminAboutCmsPage.tsx` + `/about/:slug` | 100% | 🟢 Hoàn thành |
| **FR-05** | Quản lý Đối tác tài trợ & logo | `PartnersController.cs`, `PartnersSection.tsx` | 100% | 🟢 Hoàn thành |
| **FR-06** | Trang Contact Us / Help Centre | `HelpCentreSection.tsx`, `QueriesController.cs` | 100% | 🟢 Hoàn thành |
| **FR-07** | Admin xem danh sách thành viên & quản lý | `UsersController.cs` + `AdminUsersPage.tsx` (tìm kiếm, khóa/mở khóa) | 100% | 🟢 Hoàn thành |
| **FR-08** | Quản lý 6 danh mục Causes | `CausesController.cs`, `CausesSection.tsx` | 100% | 🟢 Hoàn thành |
| **FR-09** | Quản lý tổ chức NGO liên kết | `NgosController.cs` + `AdminNgosPage.tsx` (CRUD + toggle + gắn Causes) | 100% | 🟢 Hoàn thành |
| **FR-10** | Quản lý chương trình sự kiện | `ProgrammesController.cs` + `AdminProgrammesPage.tsx` (Superdesign UI) | 100% | 🟢 Hoàn thành |
| **FR-11** | Quản lý câu hỏi & Admin trả lời nhiều lượt | `QueriesController.cs` + `AdminQueriesPage.tsx` (reply + mark resolved) | 100% | 🟢 Hoàn thành |
| **FR-12** | Quản lý thư viện ảnh Gallery | `GalleriesController.cs`, `GallerySection.tsx` | 100% | 🟢 Hoàn thành |
| **FR-13** | Đăng ký tài khoản (thông tin cá nhân & nghề nghiệp) | `AuthController.cs`, `RegisterPage.tsx` (Superdesign UI) | 100% | 🟢 Hoàn thành |
| **FR-14** | Chọn mục đích quyên góp | `DonatePage.tsx`, `CausesPage.tsx` | 100% | 🟢 Hoàn thành |
| **FR-15** | Nhập số tiền quyên góp (preset + tự nhập) | `DonatePage.tsx` (preset $25–$1000, giới hạn $1 – $100.000 USD) | 100% | 🟢 Hoàn thành |
| **FR-16** | Kiểm tra dữ liệu thanh toán giả lập an toàn | `DonationService.cs` (Luhn, không lưu CVV, USD $1–$100.000) | 100% | 🟢 Hoàn thành |
| **FR-17** | Ghi nhận giao dịch (mã `GD-...`, trạng thái) | `DonationsController.cs` (`/track/{code}`) | 100% | 🟢 Hoàn thành |
| **FR-18** | Mời bạn bè qua email thiện nguyện | `InvitationsController.cs` (có `[Authorize]`) | 100% | 🟢 Hoàn thành |
| **FR-19** | Gửi câu hỏi Help Centre | `QueriesController.cs`, `HelpCentreSection.tsx` | 100% | 🟢 Hoàn thành |
| **FR-20** | Đăng ký tham gia chương trình (chống trùng lặp) | `ProgrammesPage.tsx` (Modal đăng ký, guest/member) | 100% | 🟢 Hoàn thành |
| **FR-21** | Xem danh sách sự kiện (Upcoming/Completed) | `ProgrammesController.cs`, `ProgrammesSection.tsx` | 100% | 🟢 Hoàn thành |
| **FR-22** | Đăng nhập / Đăng xuất an toàn | `AuthController.cs`, JWT Token Rotation, Superdesign UI | 100% | 🟢 Hoàn thành |
| **FR-23** | Tìm kiếm / Lọc dữ liệu quản trị | Backend phân trang & search đầy đủ; 9 trang Admin đều có filter UI | 100% | 🟢 Hoàn thành |
| **FR-24** | Quản lý trạng thái câu hỏi (Pending/Answered) | Bảng `Queries`, DTOs | 100% | 🟢 Hoàn thành |
| **FR-25** | Lịch sử quyên góp của User | `DonationsController.cs` + tab "Lịch sử quyên góp" trong `ProfilePage.tsx` | 100% | 🟢 Hoàn thành |
| **FR-26** | Báo cáo thống kê quyên góp & thành viên | `/admin/stats` + `AdminDashboardPage.tsx` & `AdminDonationsPage.tsx` | 100% | 🟢 Hoàn thành |

---

### 3. Quy Tắc Nghiệp Vụ & Yêu Cầu Phi Chức Năng (Mục 5 & 6 SRS)
- [x] **BR-01 & NFR-02 (Phân quyền Admin/User):** Kiểm tra quyền ở cấp máy chủ và Gateway, chặn User truy cập trái phép khu vực quản trị qua URL trực tiếp (401/403).
- [x] **BR-02 & BR-03 (Quyên góp hợp lệ):** Mọi giao dịch đều gắn với 1 Cause; số tiền được kiểm tra > 0 ($1 đến $100.000 USD).
- [x] **BR-04 & BR-05 & NFR-04 (Bảo vệ dữ liệu thẻ):** Thanh toán mô phỏng; có trạng thái rõ ràng (`Successful` / `Failed`); **tuyệt đối không lưu CVV hoặc dãy số thẻ ngân hàng** (chỉ lưu 4 số cuối `CardLastFour`).
- [x] **BR-06 & NFR-03 (Bảo mật tài khoản):** Email là định danh duy nhất; mật khẩu được băm an toàn theo ASP.NET Core Identity; không lưu bản rõ.
- [x] **BR-08 (Ràng buộc sự kiện):** Đăng ký tham gia bắt buộc gắn với chương trình đang mở và kiểm tra chống đăng ký trùng lặp.
- [x] **NFR-08 (Hiệu năng):** Phản hồi qua Gateway đạt `< 120ms` trong môi trường chuẩn (vượt xa yêu cầu ≤ 3s).

---

### 4. Ma Trận Nghiệm Thu 20 Tiêu Chí (Mục 9 SRS: AC-01 → AC-20)

| Tiêu chí | Nội dung nghiệm thu SRS | Trạng thái hiện tại | Đánh giá |
|:---:|---|---|:---:|
| **AC-01** | Trang chủ hiển thị đủ 6 menu; điều hướng đúng và nhất quán | Đã tích hợp đầy đủ trong Header và React Router 7 | 🟢 **ĐẠT** |
| **AC-02** | Khách/User xem nội dung công khai; User không sửa được quản trị | Phân quyền nghiêm ngặt Gateway & Backend API | 🟢 **ĐẠT** |
| **AC-03** | Admin cập nhật 7 trang About Us; nội dung hiển thị theo cấu hình | API `PUT /about/{slug}` và Admin CMS đã nghiệm thu | 🟢 **ĐẠT** |
| **AC-04** | Admin thêm/cập nhật đối tác; logo và danh sách hiển thị đúng | `PartnersController` CRUD & giao diện Admin | 🟢 **ĐẠT** |
| **AC-05** | User gửi câu hỏi lưu DB; Admin xem và lưu được câu trả lời | `QueriesController` lưu DB & gửi email phản hồi S2S | 🟢 **ĐẠT** |
| **AC-06** | Thành viên đăng ký xuất hiện trong danh sách Admin | `UsersController` (`GET /api/users`) quản lý tài khoản | 🟢 **ĐẠT** |
| **AC-07** | Admin quản lý Causes; User thấy các danh mục công bố | `CausesController` (`/causes`) CRUD + toggle status | 🟢 **ĐẠT** |
| **AC-08** | Admin thêm NGO hợp lệ được lưu và hiển thị; sai bị từ chối | `NgosController` CRUD và validate quan hệ Causes | 🟢 **ĐẠT** |
| **AC-09** | Admin tạo sự kiện; hiển thị cho User; validate ngày bắt đầu/kết thúc | `ProgrammesController` kiểm tra `StartDate < EndDate` | 🟢 **ĐẠT** |
| **AC-10** | Admin tải ảnh lên Gallery; ảnh hiển thị đúng | `GalleriesController` lưu trữ và trình chiếu ảnh | 🟢 **ĐẠT** |
| **AC-11** | Đăng ký tài khoản hợp lệ; dữ liệu thiếu/sai báo lỗi; chặn trùng email | `AuthController` validate trường bắt buộc & Occupation | 🟢 **ĐẠT** |
| **AC-12** | User chọn mục đích, nhập tiền hợp lệ, nhận trạng thái mô phỏng | `DonatePage` tiếp nhận quyên góp thành công | 🟢 **ĐẠT** |
| **AC-13** | Số tiền âm, bằng 0, thẻ 0000 bị từ chối; không báo thành công | Xử lý kịch bản lỗi lưu trạng thái `Failed`; biên $1–$100.000 USD | 🟢 **ĐẠT** |
| **AC-14** | Giao dịch có mã định danh `GD-...`, mục đích, số tiền, trạng thái | Hỗ trợ tra cứu công khai `GET /track/{code}` | 🟢 **ĐẠT** |
| **AC-15** | Demo không thu tiền thật; không lưu số thẻ đầy đủ / CVV | Chỉ lưu `CardLastFour`, không lưu CVV | 🟢 **ĐẠT** |
| **AC-16** | Mời bạn bè gửi email; dịch vụ lỗi có thông báo | `InvitationsController` + `Notification.Api` | 🟢 **ĐẠT** |
| **AC-17** | User đăng ký tham gia sự kiện; lưu quan hệ; chống trùng lặp | `ProgrammesController` chặn đăng ký lần 2 | 🟢 **ĐẠT** |
| **AC-18** | Tài khoản User không truy cập được chức năng Admin bằng URL | Kiểm thử Gateway & Backend trả về 403 Forbidden | 🟢 **ĐẠT** |
| **AC-19** | Thất bại hiển thị lỗi dễ hiểu, không báo thành công sai | Toàn bộ API trả về `ApiResponse` chuẩn tiếng Việt / Anh | 🟢 **ĐẠT** |
| **AC-20** | Thời gian tải trang thông thường ≤ 3 giây | Phản hồi API trung bình 30–120ms | 🟢 **ĐẠT** |

---

## 📅 IV. KẾ HOẠCH HÀNH ĐỘNG CHI TIẾT (02/11 – 20/11/2026)

```mermaid
flowchart LR
    PhaseA["Giai đoạn A (02-04/11)\nHoàn thiện UI Người dùng\n(Profile Tabs, Modal Sự kiện, About CMS)"] --> PhaseB["Giai đoạn B (05-08/11)\nXây dựng Cổng Quản trị Admin\n(Dashboard, QL Thành viên, Duyệt câu hỏi)"]
    PhaseB --> PhaseC["Giai đoạn C (09-15/11)\nSuperdesign Overhaul & Nghiệm thu\n(Redesign Auth & Admin, E2E 20 AC)"]
    PhaseC --> PhaseD["Giai đoạn D (16-20/11)\nHoàn tất Báo cáo & Bàn giao eProject\n(Đóng gói mã nguồn, hồ sơ nghiệm thu)"]
```

### 1. Giai đoạn A (02/11 – 04/11): Hoàn thiện Trải nghiệm Người dùng (Client UI) — ✅ HOÀN THÀNH
- [x] **Task A.1 (✅ 03/11):** Tab **"Lịch sử Quyên góp"** trong `ProfilePage.tsx` (`getMyDonationHistory`).
- [x] **Task A.2 (✅ 03/11):** Tab **"Sự kiện đã tham gia"** trong `ProfilePage.tsx` (`getMyRegistrations`).
- [x] **Task A.3 (✅ 03/11):** **Modal Đăng ký Sự kiện** trên `ProgrammesPage.tsx`: hỗ trợ khách vãng lai và thành viên.
- [x] **Task A.4 (✅ 03/11):** Trang **About CMS động `/about/:slug`** (`AboutCmsPage.tsx`) + khối liên kết tự động.
- [x] **Task A.5 (✅ 03/11):** Tách **Trang Contact riêng** (`ContactPage.tsx`), `TransparencyPage`, `PartnersPage`.
- [x] **Task A.6 (✅ 03/11):** **i18n song ngữ Việt/Anh** toàn trang public (`src/i18n/locales`).
- [x] **Task A.7 (✅ 04/11):** **Chuyển đổi tiền tệ toàn hệ thống VNĐ → USD:** Range $1–$100.000, `formatCurrency` USD, preset $25–$1000.

### 2. Giai đoạn B (05/11 – 08/11): Cổng Quản trị Hệ thống (Admin Portal 9/9 trang) — ✅ HOÀN THÀNH
- [x] **Task B.1 (✅ 03/11):** **Khung Admin Portal:** `AdminLayout.tsx`, `AdminRoute.tsx`, routes `/admin/*`.
- [x] **Task B.2 (✅ 04/11):** **Quản lý Thành viên** (`AdminUsersPage.tsx`): tìm kiếm, khóa/mở khóa tài khoản, Gateway route `/api/users`.
- [x] **Task B.3 (✅ 03/11):** **Hộp thư Help Centre** (`AdminQueriesPage.tsx`): xem, lọc, trả lời nhiều lượt, đánh dấu đã giải quyết.
- [x] **Task B.4 (✅ 03/11):** **Quản lý Causes** (`AdminCausesPage.tsx`): tạo/sửa/toggle-status.
- [x] **Task B.5 (✅ 03/11):** **CRUD Nội dung Admin:** Chương trình (`AdminProgrammesPage.tsx`), NGO (`AdminNgosPage.tsx`), About CMS (`AdminAboutCmsPage.tsx`), Gallery (`AdminGalleryPage.tsx`), Đối tác (`AdminPartnersPage.tsx`).
- [x] **Task B.6 (✅ 04/11):** **Database-per-service:** Tách biệt vật lý `IdentityDb`, `DonationDb`, `ContentDb`.

### 3. Giai đoạn C (09/11 – 15/11): Nâng Cấp Superdesign, Tối Ưu UX & Nghiệm Thu E2E — ✅ HOÀN THÀNH
- [x] **Task C.1 (✅ 14/11):** **Thiết kế lại `/admin/programmes` theo Superdesign:** 4 thẻ KPI động, thanh công cụ tìm kiếm và lọc trạng thái, bảng dữ liệu hiện đại, modal xem chi tiết tình nguyện viên.
- [x] **Task C.2 (✅ 14/11):** **Tối ưu hóa bố cục Admin Portal:**
  - Loại bỏ các thẻ sub-header/tag dư thừa trên toàn bộ 9 trang Admin (`/admin/campaigns`, `/admin/donations`, `/admin/users`, `/admin/programmes`, `/admin/ngos`, `/admin/about`, `/admin/gallery`, `/admin/partners`, `/admin/queries`).
  - Cố định (`sticky`) thanh nút thao tác bên phải trên trang quản trị để không bị trôi khi trang có nhiều nội dung.
  - Sửa lỗi khoảng cách viền nút "Tạo chiến dịch mới" trên `/admin/campaigns`.
- [x] **Task C.3 (✅ 14/11):** **Reset số liệu quyên góp từ thiện:** Đặt lại toàn bộ số tiền quyên góp các chiến dịch về $0 (0% funded) để sẵn sàng demo thực tế.
- [x] **Task C.4 (✅ 15/11):** **Tối ưu trang cá nhân `/profile`:** Loại bỏ phần huy hiệu cấp bậc nhà tài trợ thừa theo yêu cầu.
- [x] **Task C.5 (✅ 15/11):** **Thiết kế lại toàn diện `/login` & `/register` theo Superdesign & `DESIGN.md`:**
  - Áp dụng phong cách Neoclassical Botanical (*Rooted Together*), bảng màu Forest Green / Leaf Green / Earth Tan / Sage / Cream.
  - Cột trái: Tường thuật sứ mệnh, 3 thẻ KPI tác động thực tế, đánh giá nhà tài trợ 5 sao có huy hiệu xác thực.
  - Cột phải: Khung thẻ bo tròn cao cấp (`rounded-[32px]`), thanh điều hướng dạng viên nang (segmented control), trường nhập liệu mượt mà, đo độ mạnh mật khẩu động, huy hiệu bảo mật 256-bit SSL.
  - Loại bỏ hoàn toàn các nút đăng nhập mạng xã hội (Google / Apple ID) và đường kẻ phân cách theo yêu cầu.
- [x] **Task C.6 (✅ 15/11):** **Kiểm thử nghiệm thu trực quan (Visual Verification):** Chụp ảnh màn hình thực tế qua browser subagent, xác nhận 20/20 tiêu chí nghiệm thu (AC-01..20) đạt chuẩn.

### 4. Giai đoạn D (16/11 – 20/11): Báo Cáo Đồ Án & Đóng Gói Bàn Giao eProject — 🟡 ĐANG THỰC HIỆN
- [ ] **Task D.1 (Hạn 17/11):** Gửi Status Mail số 2 cho eProjects Team theo quy định Aptech Project Specification.
- [ ] **Task D.2 (Hạn 18/11):** Hoàn thiện Bộ tài liệu Báo cáo Đồ án (Project Report) 13 mục chuẩn:
  1. Certificate of Completion
  2. Table of Contents
  3. Problem Definition
  4. Customer Requirement Specification (SRS v1.0)
  5. Project Plan & Timeline
  6. E-R Diagrams (3 Database: `IdentityDb`, `DonationDb`, `ContentDb`)
  7. Algorithms (Luhn Checksum, JWT Token Rotation, Anti-spoofing Header Middleware)
  8. GUI Standards Document (`DESIGN.md` Superdesign Neoclassical Botanical)
  9. Interface Design Document
  10. Task Sheet & Phân công
  11. Project Review & Monitoring Report
  12. Unit Testing Check List (Ma trận 20 tiêu chí AC-01..20)
  13. Final Check List
- [ ] **Task D.3 (Hạn 19/11):** Đóng gói mã nguồn bàn giao, export file database scripts (`GiveAid_SeedData.sql`, `Create_Databases_Per_Service.sql`) và chuẩn bị bài thuyết trình slide demo.
- [ ] **Task D.4 (Hạn 20/11):** Bàn giao chính thức dự án.

---

## 📌 V. SNAPSHOT HIỆN TRẠNG CODE (15/11/2026)

### Backend — 4 Services + Gateway: 100% Ổn định & Sẵn sàng Demo
| Cấu phần | Endpoint & Chức năng chính | Ghi chú vận hành |
| :--- | :--- | :--- |
| **Identity.Api** (:5131) | Register, Login, Refresh Token, Forgot/Reset Password, Profile, `UsersController` (Khóa/Mở khóa tài khoản) | Chạy trên `IdentityDb`. Auth JWT + Token Rotation an toàn. |
| **Donation.Api** (:5141) | Causes CRUD + `toggle-status`; Quyên góp test, Luhn validation, mã `GD-...`, `/track/{code}`, `my-history`, `admin/stats` | Chạy trên `DonationDb`. Tiền tệ USD chuẩn ($1–$100.000). Dữ liệu demo đã reset về $0. |
| **Content.Api** (:5151) | 7 About CMS Pages (`GET/PUT {slug}`), Partners CRUD, Galleries CRUD, NGOs CRUD + toggle, Programmes CRUD + đăng ký sự kiện, Queries Help Centre, Invitations | Chạy trên `ContentDb`. Hỗ trợ tiếng Việt UTF-8 chuẩn. |
| **Notification.Api** (:5121) | MailKit SMTP Client, gửi email biên lai, email xác nhận, phản hồi Help Centre | Chống truy cập trái phép qua `InternalSecretMiddleware`. |
| **ApiGateway** (:5169) | YARP Reverse Proxy, JWT validation, Header Stripping (`X-User-*`), Route Policy `AdminOnly` | Điểm truy cập duy nhất cho Frontend. |

### Frontend — React 19 Client: 100% Hoàn Thiện (Superdesign Standard)
- **Công nghệ cốt lõi:** React 19, TypeScript 5, Vite 6, Tailwind CSS 3, Lucide React, TanStack Query v5, react-i18next (Việt / Anh).
- **Bộ nhận diện thương hiệu (*Rooted Together*):** Tuân thủ tuyệt đối `DESIGN.md` với cảm hứng thiên nhiên Neoclassical Botanical, typography Playfair Display + DM Sans, bo tròn mềm mại và ánh hào quang thực vật (*ambient botanical glow*).
- **Cổng xác thực hoàn mỹ:** `/login` và `/register` đã loại bỏ social login, tích hợp segmented tab switcher, password strength meter, validation tự động và trust badges.
- **Admin Portal 9/9 trang dữ liệu thật:**
  1. `/admin` (Tổng quan dòng tiền, thống kê thành viên, biểu đồ phân bổ)
  2. `/admin/campaigns` (Quản lý chiến dịch, nút tạo mới thoáng đẹp)
  3. `/admin/donations` (Sổ cái giao dịch, lọc trạng thái, phân trang)
  4. `/admin/users` (Quản trị thành viên, tìm kiếm, khóa/mở khóa)
  5. `/admin/programmes` (Quản trị sự kiện thiện nguyện Superdesign, xem tình nguyện viên)
  6. `/admin/ngos` (Mạng lưới NGO liên kết, gắn kết với Cause)
  7. `/admin/about` (Biên tập CMS 7 trang con về sứ mệnh, lịch sử)
  8. `/admin/gallery` (Thư viện hình ảnh hoạt động thực địa)
  9. `/admin/queries` (Hộp thư Help Centre, phản hồi nhiều lượt, đánh dấu đã xử lý)
  - *Đặc biệt: Toàn bộ thanh nút tác vụ bên phải đã được cố định (`sticky`) và các sub-header dư thừa đã được dọn sạch.*
- **Trang người dùng & Trang công khai:**
  - `HomePage` (12 sections chuẩn đề tài không để khoảng trống thừa).
  - `CampaignsPage` & `CampaignDetailsPage` (Danh mục chiến dịch thực địa).
  - `DonatePage` (Form quyên góp USD giả lập chuẩn Luhn).
  - `ProfilePage` (3 tab hoàn chỉnh: Thông tin, Lịch sử quyên góp, Sự kiện đã tham gia; đã xóa bỏ huy hiệu cấp bậc thừa).
  - `AboutPage` & `/about/:slug` (7 trang CMS nội dung phong phú).
  - `ContactPage`, `PartnersPage`, `ProgrammesPage`, `TransparencyPage`.
