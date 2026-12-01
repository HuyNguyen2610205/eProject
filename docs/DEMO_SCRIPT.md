# Dữ liệu Demo & Kịch bản Thuyết trình (Demo Script) — Give-AID NGO Platform

**Phiên bản:** 2.2  
**Cập nhật:** 01/12/2026  
**Mục tiêu:** Hướng dẫn trình diễn trơn tru toàn bộ luồng chức năng & bảo mật của Give-AID NGO Platform trên môi trường Development bằng dữ liệu giả lập an toàn (không chứa PII/thẻ thật).

*(Xem danh sách file SQL khởi tạo tại [database/03_ContentDb_Full.sql](../database/03_ContentDb_Full.sql) và [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md)).*

---

## 1. Quy tắc An toàn & Chuẩn bị Dữ liệu Demo

### 1.1. Tài khoản Demo (Chỉ dùng cho Development / Presentation Local)
- **Tuyệt đối không dùng tài khoản/mật khẩu demo ở Staging hoặc Production**, và **không ghi mật khẩu nhạy cảm vào repository công khai**.
- Trước buổi demo, đảm bảo biến môi trường được nạp từ `.env` (gitignored) hoặc tạo nhanh tài khoản Admin/User sạch trên SQL Server local với `EmailConfirmed = 1`:
  - **Tài khoản Admin:** Khởi tạo bởi [01_IdentityDb_DevelopmentSeed.sql](../database/seeds/01_IdentityDb_DevelopmentSeed.sql) khi chạy `start.ps1` ở môi trường `Development` (`admin@eproject.com`, mật khẩu cấu hình/lưu cục bộ khi chạy trình diễn nội bộ; hoàn toàn tách khỏi `01_IdentityDb_Full.sql` và bị cấm trên Staging/Production) hoặc tạo tài khoản Admin riêng cho buổi thuyết trình.
  - **Tài khoản User mới:** Tạo trực tiếp ngay trên sân khấu qua `/register` + xác thực bằng Mailpit (`http://localhost:8025`) với email giả lập dạng `demo.donor@example.com` *(hoàn toàn không dùng email, số điện thoại hay số thẻ thật)*.

### 1.2. Bộ Dữ liệu Mẫu Sẵn Có (USD Baseline)
- **6 Danh mục Chiến dịch (`DonationDb.Causes`):**
  1. *A classroom for every child* (`a-classroom-for-every-child`)
  2. *Good food, strong futures* (`good-food-strong-futures`)
  3. *A place to put down roots* (`a-place-to-put-down-roots`)
  4. *Solar-Powered Clean Water Boreholes for Turkana* (`clean-water-turkana`)
  5. *Mobile Neonatal & Maternal Clinics for Remote Highlands* (`neonatal-clinics-oaxaca`)
  6. *Indigenous Agroforestry & Rainforest Buffer Guardians* (`agroforestry-rainforest-guardians`)
- **Thông số thẻ giả lập (Mock Payment Only — Không thu tiền thật):**
  - **Thẻ hợp lệ chuẩn Luhn:** `4242 4242 4242 4242` • Hết hạn: `12/29` • CVV: `888`
  - **Thẻ lỗi test từ chối:** `4242 4242 4242 4243` (sai Luhn), `01/20` (hết hạn), `12` (CVV thiếu ký tự)
- **Nội dung CMS & Chương trình (`ContentDb`):** Các trang `AboutPages` (7 trang con), `Ngos`, `Programmes` (kèm seed mặc định NGO & `Clean Water & Community Resilience 2026` trong [03_ContentDb_Full.sql](../database/03_ContentDb_Full.sql)), `Partners`, `Galleries` và mẫu `Queries` sẵn sàng.

---

## 2. Kiểm tra Sẵn sàng Trước Giờ Demo (T-5 phút)

```powershell
# 1. Đảm bảo Docker Desktop đang bật, khởi động 5 backend services + frontend + RabbitMQ + Mailpit + Redis
.\start.ps1
```
Xác nhận các điểm sau đã sẵn sàng:
- `http://localhost:5173` — Frontend React 19 hiển thị bình thường.
- `http://localhost:5169/health` — API Gateway trả `200 Healthy`.
- `http://localhost:8025` — Mailpit Web UI mở được (khuyến nghị xóa thư rác cũ bằng nút *Delete all* trước khi demo).

---

## 3. Kịch bản Thuyết trình Từng bước (Khoảng 10–12 phút)

### Bước 1: Đăng ký & Bảo vệ Xác thực Email (~2 phút)
1. Mở `/register`, nhập họ tên mẫu (`Nguyễn Minh An`), email giả lập (`demo.donor@example.com`), thử gõ mật khẩu yếu (`123456`) để minh họa kiểm tra **Password Policy 8 ký tự** (chữ hoa, chữ thường, số, ký tự đặc biệt).
2. Nhập mật khẩu đạt chuẩn (`DemoStrong#2026`) và nhấn Đăng ký -> Ứng dụng điều hướng về `/login` và **chưa cấp JWT**.
3. Thử đăng nhập ngay khi chưa xác thực email -> Hệ thống chặn đăng nhập với thông báo yêu cầu xác thực email (không lộ/cấp token).
4. Mở Mailpit (`http://localhost:8025`) -> mở email *"Xác thực địa chỉ email"* -> bấm liên kết xác thực (`/verify-email?userId=...&token=...`).
5. Quan sát: thanh địa chỉ tự xóa query token (`history.replaceState`), Frontend gọi `POST /api/auth/verify-email` và báo xác thực thành công.

### Bước 2: Đăng nhập, HttpOnly Cookie & Silent Refresh (~1 phút)
1. Đăng nhập với `demo.donor@example.com` -> vào `/profile`.
2. Mở nhanh DevTools (`Application -> Storage`): chỉ ra `localStorage` & `sessionStorage` **không chứa Access Token hay Refresh Token**; kiểm tra tab `Cookies` thấy cookie `giveaid_refresh_token` có cờ **`HttpOnly`**.
3. Nhấn **F5 tải lại trang `/profile`** -> phiên vẫn giữ nguyên nhờ luồng silent refresh qua HttpOnly Cookie + header `X-CSRF-Token`.

### Bước 3: Xem Chiến dịch & Quyên góp Mock USD (~2 phút)
1. Điều hướng sang `/campaigns`, chọn một chiến dịch xem chi tiết (`/campaigns/:idOrSlug`).
2. Vào `/donate`, chọn mức quyên góp USD (ví dụ `$50`), điền thông tin giả lập (`0909000111`, ghi chú riêng tư `DemoNotePrivate-01`).
3. **Thử nhập thẻ lỗi:** số thẻ `4242 4242 4242 4243`, hết hạn `01/20`, CVV `12` -> Hệ thống từ chối ngay, không ghi nhận giao dịch.
4. **Nhập thẻ Luhn hợp lệ:** `4242 4242 4242 4242`, `12/29`, `888` -> Xác nhận quyên góp -> Màn hình hiển thị biên lai mã **`#GD-YYYYMMDD-NNNNNN`**.
5. Nhấn mạnh: DB chỉ lưu 4 số cuối (`4242`), tuyệt đối không lưu full số thẻ hoặc CVV.

### Bước 4: Tra cứu Ẩn danh Không lộ PII (`/donations/track`) (~1.5 phút)
1. Quay lại Mailpit -> mở email biên lai cảm ơn chứa đường dẫn `/donations/track?code=GD-...&token=...` (cơ chế Outbox -> RabbitMQ -> Notification.Api).
2. Copy link và mở trong **Cửa sổ Ẩn danh (Incognito)**:
   - Hiển thị chỉ các thông tin công khai (`TransactionCode`, `CauseName`, `Amount`, `Status`, `CreatedAt`) — **tuyệt đối không có Email, SĐT, ghi chú riêng tư `DemoNotePrivate-01` hay CardLastFour**.
3. Thử xóa tham số `token` hoặc sửa sai `token` -> Backend từ chối tra cứu để chống dò mã giao dịch thu thập dữ liệu người khác.

### Bước 5: Hồ sơ Cá nhân, Đăng ký Tình nguyện viên & Mời bạn bè (`R-06`) (~1.5 phút)
1. Trên trình duyệt đang đăng nhập User, vào `/programmes`, nhấn *Tham gia ngay* ở một chương trình đang `Active` và gửi đăng ký.
2. Vào `/profile`:
   - Tab *Lịch sử quyên góp*: thấy giao dịch `GD-...` vừa thực hiện (chỉ hiển thị thông tin công khai / chủ tài khoản, không trả raw tracking token qua API POST).
   - Tab *Sự kiện tham gia*: thấy chương trình vừa đăng ký (thử đăng ký trùng lặp cùng chương trình sẽ bị từ chối).
3. Nhấn nút **Mời bạn bè** trên `/profile` (hoặc menu Header):
   - Thử nhập chính email của mình -> Hệ thống báo lỗi tự mời (`self-invite`).
   - Nhập email bạn giả lập (`demo.friend@example.com`) kèm lời nhắn -> Hệ thống lưu `[ContentDb].[dbo].[EmailInvitations]`, đẩy sự kiện mã hóa AES-256-GCM qua Outbox/RabbitMQ và gửi email mời vào **Mailpit** (`http://localhost:8025`).
4. Thử truy cập trực tiếp URL `/admin` bằng tài khoản User thường -> Guard chặn và điều hướng ra khỏi khu vực quản trị.

### Bước 6: Khu Quản trị Admin Portal & Hỗ trợ (~2.5 phút)
1. Đăng xuất tài khoản User (minh họa xóa cookie/thu hồi phiên), đăng nhập bằng tài khoản **Admin**.
2. Vào `/admin` xem **Dashboard tổng quan**, nhấn biểu tượng **Mailpit** ở sidebar Admin (chỉ tài khoản Admin mới thấy nút này) để minh họa khả năng kiểm tra hộp thư hệ thống nhanh.
3. Vào `/admin/campaigns` -> nhấn *Tạo Chiến Dịch Mới* (`/admin/campaigns/new`) -> tạo và xuất bản chiến dịch demo -> xác nhận hiển thị ngay trong danh sách.
4. Vào `/admin/queries` -> xem câu hỏi Help Centre và gửi phản hồi (trạng thái chuyển sang đã trả lời & đẩy email phản hồi qua Mailpit).

### Bước 7: Quên mật khẩu & Đặt lại mật khẩu (~1.5 phút)
1. Đăng xuất khỏi Admin -> mở `/forgot-password` với email `demo.donor@example.com` (nhấn mạnh response chống dò tài khoản).
2. Mở Mailpit -> bấm link `/reset-password?email=...&token=...`.
3. Nhập mật khẩu mới mạnh (`DemoReset#2026!`) -> xác nhận thành công -> đăng nhập lại bằng mật khẩu mới để kết thúc demo.

---

## 4. Kịch bản Dự phòng (Fallback Plan)

| Tình huống sự cố khi demo | Phương án xử lý tức thì |
|---|---|
| **Mất kết nối Internet / Không dùng được SMTP ngoài** | Toàn bộ Development mặc định chạy **Mailpit cục bộ trong Docker (`localhost:1025` / `:8025`)**, hoạt động 100% offline không cần mạng Internet. *(Ảnh chiến dịch/avatar dự phòng vẫn có thể hiển thị fallback UI bình thường).* |
| **RabbitMQ chậm khởi động hoặc ngắt kết nối tạm** | `NotificationClient` ghi event vào bảng `OutboxMessage` trong DB giao dịch; ngay khi container `giveaid-rabbitmq` khỏe lại (`.\start.ps1` hoặc `docker compose start rabbitmq`), Outbox worker tự động gửi tiếp email vào Mailpit mà không mất dữ liệu. |
| **Gặp `429 TooManyRequests` khi bấm thử liên tục** | Cấu hình Development tại `start.ps1` đã mở rộng ngưỡng rate-limit trên `ApiGateway`; nếu bấm vượt ngưỡng, chờ 1 phút hết cửa sổ fixed-window hoặc kiểm tra `.logs/ApiGateway.log`. |
| **Cần khôi phục nhanh dữ liệu mẫu sạch** | Chạy `.\stop.ps1`, chạy lại script init SQL hoặc restore từ file `.bak` mới nhất trong `database/backups/` theo [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md). |
