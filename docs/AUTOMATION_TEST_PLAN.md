# Kế hoạch automation test cho 4 role

Ngày lập: 18/12/2026. Đã triển khai runner môi trường riêng, seed, preflight, strict full/smoke, báo cáo và cấu hình CI. Cách chạy ở AUTOMATION_TEST_RUNBOOK.md; ma trận và giới hạn ở AUTOMATION_COVERAGE.md. Kết quả thực thi được ghi riêng, không dùng checklist này thay bằng chứng chạy.

## 1. Hiện trạng

- Frontend có Vitest, Testing Library, Playwright Chromium, typecheck, oxlint và build.
- Backend có GiveAid.Tests và GiveAid.IntegrationTests; integration fixture dùng SQL Server, RabbitMQ, Mailpit và Redis qua Testcontainers hoặc cấu hình môi trường.
- `.github/workflows/ci.yml` đã chạy các job frontend, backend và E2E trên push/PR vào main/develop, có lưu kết quả và thu dọn môi trường CI.
- Playwright hiện chạy 1 worker, lưu trace/video/screenshot khi lỗi, retry 1 lần trong CI.
- Kết quả lần chạy ngày 16/12: frontend 90 đạt, backend unit 122 đạt, integration 35 đạt; E2E 11 đạt và 8 bỏ qua. Đây là kết quả lịch sử, không phải kết quả chạy ngày lập kế hoạch.
- Các bài admin yêu cầu E2E_ADMIN_EMAIL/E2E_ADMIN_PASSWORD. CI đã có E2E_REQUIRE_ADMIN=true; cần đồng bộ điều kiện này cho lệnh chạy full local.
- CI có bộ lọc loại trừ một số test invitation/cleanup; cần ghi rõ phạm vi và lý do trước khi xem CI là kiểm tra toàn bộ.

## 2. Mục tiêu và phân lớp

| Lớp | Mục đích | Công cụ |
|---|---|---|
| Unit/component | Quy tắc trạng thái, tính toán, validation, giao diện khi loading/error/empty | Vitest/Testing Library và bộ test .NET hiện có |
| Integration/API | Phân quyền, database, đồng thời, transaction, outbox và email | GiveAid.IntegrationTests/Testcontainers |
| E2E | Luồng người dùng xuyên frontend, Gateway, API và email | Playwright + Mailpit |
| Kiểm tra giao diện | Responsive, bàn phím, modal, bảng, dữ liệu dài | Playwright viewport và kiểm tra trực quan có chọn lọc |

Không dùng số lượng test thay cho độ bao phủ chức năng. Lập bảng route/API × role × hành động và gắn từng ô với test tương ứng hoặc lý do chưa kiểm tra.

## 3. Ma trận ưu tiên

| Role | P0: bắt buộc trước merge | P1: hồi quy đầy đủ |
|---|---|---|
| Khách | Chỉ thấy chiến dịch công khai; chỉ quyên góp ACTIVE; validation/thanh toán; theo dõi giao dịch không lộ dữ liệu; chặn API quản trị | Tìm/lọc/phân trang, NGO/đối tác/chương trình, liên hệ, ngôn ngữ, mobile |
| User thường | Đăng ký/xác minh/đăng nhập/logout/reset mật khẩu; phiên đăng nhập; quyên góp và biên lai; chặn truy cập dữ liệu người khác | Hồ sơ, lịch sử/phân trang, đăng ký chương trình và ngăn trùng, tình huống API lỗi |
| Nhà từ thiện | Đăng ký/duyệt/từ chối/nộp lại; quyền sở hữu chiến dịch; báo cáo tác động; chứng nhận đúng điều kiện | Các trạng thái đề xuất, dữ liệu rỗng, báo cáo/in chứng nhận, lỗi tải và retry |
| Admin | Vòng đời chiến dịch; xóa có giao dịch bị chặn; duyệt nhà từ thiện; thống kê chính xác; tìm/lọc/đếm/phân trang; phân quyền API | Quản lý NGO/đối tác/chương trình/thành viên, Help Desk, CMS/thư viện, CSV và biên lai |

Regression bắt buộc từ lịch sử lỗi: công bố trì hoãn; đổi tên không đổi ngày/thứ tự; tổng tiền vượt 100 giao dịch; Help Desk vượt 20 yêu cầu; tìm bản ghi ở trang cuối; đếm chương trình của NGO ngừng hoạt động; danh bạ xuất đủ mọi trang theo bộ lọc.

## 4. Môi trường và dữ liệu

1. Dùng môi trường E2E biệt lập cho full E2E, với database và Mailpit riêng; chạy payment mock của project. Runner local dùng cấu hình Development cho HTTP loopback trong content root riêng, không đọc cấu hình dev cá nhân.
2. SQL fixture idempotent; tài khoản admin và nhà từ thiện đã duyệt/chờ/từ chối, user A/B được tạo trong namespace mới mỗi lượt; khách dùng browser context không có phiên.
3. Tài khoản và dữ liệu gắn E2E_TEST_RUN_ID. Tạo chiến dịch đủ 5 trạng thái, giao dịch thành công/chờ/thất bại, dữ liệu vượt các ngưỡng phân trang và tài khoản A/B để kiểm tra quyền sở hữu.
4. Preflight kiểm tra dịch vụ sẵn sàng, đăng nhập admin và role thực tế, Mailpit, seed và quyền truy cập đúng database thử nghiệm. Thiếu điều kiện thì dừng với lỗi có hướng dẫn.
5. Giữ teardown theo run ID; thu dọn cả khi thất bại. CI hủy container dùng riêng. Không bật cleanup hàng loạt trên database chính.
6. Dùng CI secrets hoặc biến môi trường cho thông tin đăng nhập; không commit storageState, token hay mật khẩu. Hạn chế thời gian lưu artifact vì trace có thể chứa dữ liệu phiên.

## 5. Tổ chức và cách chạy

- Tái sử dụng spec và helper hiện có; tách các bài quá dài thành tình huống độc lập có fixture riêng.
- Nhãn đề xuất: @smoke, @regression và @admin/@philanthropist/@member/@guest. Chọn theo nhãn thay vì sao chép suite.
- Giữ login qua UI cho test xác thực; các test nghiệp vụ có thể dùng fixture phiên riêng theo role. Không chia sẻ phiên có thể bị logout/refresh giữa bài chạy đồng thời.
- Dùng locator theo role/label hoặc test ID ổn định; chờ trạng thái/response thay vì thời gian ngủ cố định.
- Giữ 1 worker ban đầu; chỉ tăng khi dữ liệu và tài khoản đã được cô lập.
- Đã thêm `npm run e2e:smoke`, `npm run e2e:full`, `npm run e2e:isolated`; full bật yêu cầu admin, seed và kiểm tra skip/flaky. Smoke chọn spec theo cấu hình, có thể lọc thêm tên test bằng `-- --grep`.

## 6. CI và cổng chất lượng

- PR: lint, typecheck, build, unit/component, integration liên quan và smoke đủ 4 role. Tận dụng workflow hiện tại.
- Full regression: chạy thủ công bằng workflow_dispatch và trước phát hành. Chạy định kỳ ban đêm chỉ sau khi suite ổn định và chốt lịch với nhóm.
- Chromium desktop là cổng chính; thêm viewport mobile cho luồng quan trọng, Firefox/WebKit ở regression khi cần xác nhận hỗ trợ trình duyệt.
- P0 phải đạt, không có skip ngoài danh sách ngoại lệ được ghi nhận. Thiếu credentials là lỗi môi trường, không được tính là đạt.
- Phân biệt passed, failed, skipped và flaky (chỉ qua sau retry). Retry không được che một lỗi lặp lại.
- Lưu HTML/JUnit/TRX, trace/screenshot/video lỗi và log dịch vụ đã che thông tin nhạy cảm; báo cáo ghi commit, môi trường, role, dữ liệu seed và lý do skip.

## 7. Thứ tự triển khai và đầu ra

1. **Khép khoảng trống môi trường:** kiểm kê 8 bài skip, chuẩn hóa preflight/seed/cleanup, hoàn thành một lượt E2E đủ điều kiện cho 4 role. Tệp chính: helpers, global-teardown, cấu hình Playwright, script môi trường thử nghiệm.
2. **Bao phủ P0:** đối chiếu route/API với test hiện có, bổ sung ca còn thiếu về ownership, trạng thái chiến dịch và thanh toán đồng thời. Đặt kiểm tra đồng thời/transaction ở integration; không phụ thuộc timing UI.
3. **Bao phủ P1:** kiểm tra phân trang/tổng số/CSV, CMS, Help Desk, nội dung công khai, responsive và ngôn ngữ. Mỗi bug tái hiện được phải có bước tái hiện và regression phù hợp.
4. **Hoàn thiện CI:** mở rộng `.github/workflows/ci.yml`, bổ sung nhãn/lệnh trong `frontend/package.json`, báo cáo skip/flaky và artifact; xem xét các bộ lọc loại trừ hiện có.
5. **Bàn giao:** cập nhật `docs/TESTING_DOCUMENTATION.md` với cách dựng môi trường, chạy theo role, đọc báo cáo và xử lý lỗi môi trường.

## 8. Điều kiện hoàn tất

- Có ma trận chức năng và quyền cho đủ 4 role, với test ID và khoảng trống được ghi rõ.
- Full E2E chạy được từ môi trường thử nghiệm sạch, không bỏ qua do thiếu tài khoản.
- Dữ liệu test được cô lập và có bằng chứng cleanup đúng phạm vi.
- Các regression quan trọng đều được kiểm tra bằng dữ liệu đủ lớn và cả trường hợp thành công/thất bại.
- CI thất bại khi có lỗi P0 hoặc thiếu điều kiện chạy; báo cáo không diễn giải test chưa chạy thành chức năng đã đạt.
- Có ít nhất 3 lượt chạy liên tiếp ổn định trước khi bật lịch tự động định kỳ.
