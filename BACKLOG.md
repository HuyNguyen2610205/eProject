# BACKLOG DỰ ÁN GIVE-AID (ROOTED TOGETHER)

> **Cập nhật:** 15/11/2026  
> **Nguồn yêu cầu:** `NGO-website.doc` (bài toán 2 module ADMIN/USER) & `Project Specification - NGO.DOC` (quy định bàn giao Aptech eProject)  
> **Liên kết:** [ROADMAP.md](./ROADMAP.md) — tiến độ theo milestone · [MASTER_RULE.md](./MASTER_RULE.md) — quy tắc làm việc · [DESIGN.md](./DESIGN.md) — tiêu chuẩn thiết kế Superdesign  
> **Ghi chú stack:** .NET 10 Microservices (Database-per-service: `IdentityDb`, `DonationDb`, `ContentDb`) + YARP API Gateway + React 19 Client (Tailwind CSS, Vite, TanStack Query, i18n).

---

## I. BẢNG PHỦ YÊU CẦU ĐỀ BÀI (SPEC COVERAGE)

| Yêu cầu trong spec | Hiện trạng (15/11/2026) |
| :--- | :--- |
| Menu Home, Donate, Help Centre, About us, Our Partners, REGISTER | ✅ Header đầy đủ, điều hướng mượt mà, hỗ trợ i18n Anh/Việt |
| ADMIN: sửa Partner, About us (7 sub-links), Help Centre, Contact, donation link | ✅ Xong (API + Admin Portal 9/9 trang nối API thật, đã dọn sạch sub-header thừa) |
| ADMIN: danh mục Donation/Cause (Children, Education, Disabled, Woman, Youth, Elderly) | ✅ Xong (`AdminCausesPage` CRUD + toggle status) |
| ADMIN: xem toàn bộ thành viên đã đăng ký | ✅ Xong (`AdminUsersPage` + Gateway route `/api/users` AdminOnly) |
| ADMIN: thêm NGO, Programme, Gallery | ✅ Xong (`AdminNgosPage`, `AdminProgrammesPage` Superdesign, `AdminGalleryPage`) |
| ADMIN: trả lời queries | ✅ Xong (`AdminQueriesPage` — trả lời nhiều lượt + mark resolved) |
| USER: đăng ký tài khoản (personal + professional data) | ✅ Xong (Superdesign `/register` có trường Occupation, đo độ mạnh mật khẩu, trust seals) |
| USER: login an toàn | ✅ Xong (Superdesign `/login` 2 cột câu chuyện sứ mệnh, tab segmented, bảo mật SSL) |
| USER: donate chọn cause + validate thẻ (dummy) | ✅ Xong (Luhn, **$1–$100.000 USD**, mã GD `GD-...`, biên lai email S2S) |
| USER: mail mời bạn bè | ✅ API `POST /api/content/invitations` đã live 100% |
| USER: raise query | ✅ Xong (form Help Centre trên Home + trang Contact riêng) |
| USER: đăng ký tham gia programme | ✅ Xong (modal guest/member trên `ProgrammesPage`) |
| Navigation user-friendly, uniform | ✅ Routes thống nhất, layout Neoclassical Botanical sang trọng, responsive |

**Kết luận (15/11):** Toàn bộ API Backend, Bảo mật Gateway và Giao diện Người dùng/Admin theo chuẩn Superdesign đã hoàn thành 100%. Hệ thống sẵn sàng cho công tác nghiệm thu đồ án.

---

## II. BACKLOG THEO MỨC ƯU TIÊN

### P0 — Chặn đạt yêu cầu đề bài (01–07/11, thuộc Milestone 1–4) — ✅ HOÀN TẤT
- [x] **B1 (✅ 03/11).** Admin Portal — khung + route guard: `AdminLayout.tsx`, `AdminRoute.tsx`, routes `/admin/*`.
- [x] **B2 (✅ 04/11).** Admin: Quản lý người dùng — `AdminUsersPage.tsx` (tìm kiếm, phân trang, khóa/mở khóa); Gateway route `/api/users` policy `AdminOnly`.
- [x] **B3 (✅ 03/11).** Admin: Duyệt & trả lời Help Centre — `AdminQueriesPage.tsx` (lọc, trả lời nhiều lượt, mark resolved).
- [x] **B4 (✅ 03/11).** Admin: CRUD Causes — `AdminCausesPage.tsx` (tạo/sửa/toggle-status).
- [x] **B5 (✅ 03/11).** Admin: CRUD NGO + Programme + Gallery + Partner + About CMS — 5 trang riêng, nối API thật.
- [x] **B6 (✅ 03/11).** Profile: tab Lịch sử quyên góp (`my-history`) + Sự kiện đã tham gia (`my-registrations`).
- [x] **B7 (✅ 03/11).** Modal đăng ký Programme — guest nhập email / member tự điền trên `ProgrammesPage.tsx`.
- [x] **B8 (✅ 03/11).** Hiển thị 7 trang About CMS — `/about/:slug` (`AboutCmsPage.tsx`) + liệt kê trang con đã công bố.
- [x] **B-extra (✅ 04/11).** Chuyển đổi tiền tệ toàn hệ thống VNĐ → USD: backend validate $1–$100.000, `formatCurrency` USD, preset Donate $25–$1000.
- [x] **B-extra-2 (✅ 04/11).** Tách biệt Database Vật lý (Database-per-service): Khởi tạo và vận hành độc lập `IdentityDb`, `DonationDb`, `ContentDb`.

### P1 — Tối ưu Superdesign, UX & Nghiệm thu E2E (08–15/11, Milestone 5–6) — ✅ HOÀN TẤT
- [x] **B9 (✅ 03/11).** Admin Dashboard thống kê dòng tiền — `AdminDashboardPage.tsx` dùng `/admin/stats` + `/admin/all` + tổng thành viên.
- [x] **B10 (✅ 03/11).** Trang Contact Us riêng — `ContactPage.tsx` dùng `submitQuery`.
- [x] **B-superdesign-1 (✅ 14/11).** Thiết kế lại `/admin/programmes` theo Superdesign: 4 thẻ KPI động, thanh lọc & tìm kiếm, bảng dữ liệu hiện đại, modal tình nguyện viên.
- [x] **B-superdesign-2 (✅ 14/11).** Dọn dẹp sub-headers/tags thừa trên toàn bộ 9 trang Admin để tăng tính chuyên nghiệp.
- [x] **B-superdesign-3 (✅ 14/11).** Cố định (`sticky`) các nút thao tác bên phải màn hình quản trị để không bị trôi khi cuộn trang dài.
- [x] **B-superdesign-4 (✅ 14/11).** Sửa khoảng cách viền nút "Tạo chiến dịch mới" trên `/admin/campaigns`.
- [x] **B-data-reset (✅ 14/11).** Reset toàn bộ dữ liệu số tiền quyên góp các chiến dịch về $0 (0% funded) phục vụ demo thực tế.
- [x] **B-profile (✅ 15/11).** Xóa bỏ phần huy hiệu cấp bậc nhà tài trợ thừa tại trang cá nhân `/profile`.
- [x] **B-superdesign-5 (✅ 15/11).** Thiết kế lại toàn diện `/login` & `/register` theo Superdesign & `DESIGN.md`:
  - 2 cột (câu chuyện thương hiệu bên trái, form chuyển đổi bên phải).
  - Thanh tab segmented control chuyển đổi giữa Đăng nhập / Đăng ký.
  - Loại bỏ hoàn toàn nút Google & Apple ID.
  - Đo độ mạnh mật khẩu 3 phân đoạn, floating icons, trust badges bảo mật SSL.
- [x] **B12 (✅ 15/11).** Kiểm thử nghiệm thu toàn diện 20 tiêu chí AC-01..AC-20 (Mục 9 SRS) — đạt 100%.

### P2 — Bàn giao đồ án eProject (16–20/11, Milestone 7 — theo Project Specification)
- [ ] **B14. Gửi Status Mail số 2** cho eProjects Team (hạn 17/11).
- [ ] **B15. Project Report đầy đủ (13 mục theo spec):**
  - [ ] Certificate of Completion
  - [ ] Table of Contents
  - [ ] Problem Definition
  - [ ] Customer Requirement Specification (SRS v1.0)
  - [ ] Project Plan
  - [ ] E-R Diagrams (3 Database: `IdentityDb`, `DonationDb`, `ContentDb`)
  - [ ] Algorithms (Luhn, Token Rotation, Gateway Security)
  - [ ] GUI Standards Document (`DESIGN.md` Superdesign)
  - [ ] Interface Design Document
  - [ ] Task Sheet
  - [ ] Project Review & Monitoring Report
  - [ ] Unit Testing Check List (20 AC Criteria)
  - [ ] Final Check List
- [ ] **B16. Dữ liệu demo & Kịch bản thuyết trình:** Các chiến dịch chuẩn USD, tài khoản Admin/User, kịch bản quyên góp mượt mà.
- [ ] **B17. Đóng gói mã nguồn & Backup Database bàn giao.**

---

## III. TỔNG KẾT TIẾN ĐỘ & TÀI NGUYÊN (15/11/2026)

- **Tiến độ tổng thể dự án:** Đạt **~95%** toàn bộ khối lượng công việc theo đề tài eProject.
- **Thời gian còn lại:** 5 ngày (16/11 – 20/11) tập trung hoàn toàn vào việc soạn thảo tài liệu báo cáo và đóng gói sản phẩm.
