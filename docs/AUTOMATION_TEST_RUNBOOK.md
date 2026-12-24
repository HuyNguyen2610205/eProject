# Chạy automation test

## Điều phối toàn bộ từ thư mục gốc trên Windows

Cần Node 24, PowerShell 7, .NET 10, Git, Docker Desktop chạy Linux containers, dependency frontend và Chromium đã cài. Không chạy đồng thời với Pilot hoặc một E2E khác. Để trống cổng của bộ E2E cô lập. Không dùng kết nối DB bên ngoài. Chỉ dùng dữ liệu tạm và thẻ mô phỏng.

### Chạy bằng chuột

Nhấp đúp `run-automation.cmd` tại thư mục gốc rồi nhấn **Enter** hai lần. Lần đầu chọn tất cả bài, lần sau chọn **Maximized** với độ trễ 300 ms. Muốn xem riêng 200 bài E2E, chọn **5** rồi nhấn **Enter** ở menu trình duyệt.

Chỉ phần E2E mới mở Chromium. Với 1.100 bài, runner chạy 10 lô unit/component, 8 lô integration rồi 4 lô E2E. Mỗi lô có tối đa 50 bài. Số bài trong menu là số liệu lần dò gần nhất hoặc mốc ban đầu. Báo cáo HTML tự mở khi chạy xong. Chọn **0** để quay lại hoặc thoát.

### Chế độ trình duyệt

| Mục | Chế độ | Lệnh chạy riêng E2E |
|---|---|---|
| 1 hoặc Enter | Phóng to, giữ thanh địa chỉ và thanh tác vụ | `.\run-automation.cmd -Suite browser` |
| 2 | Toàn màn hình như F11 | `.\run-automation.cmd -Suite browser -BrowserMode Fullscreen` |
| 3 | Cửa sổ thường | `.\run-automation.cmd -Suite browser -BrowserMode Windowed` |
| 4 | Chạy ẩn, không thêm độ trễ | `.\run-automation.cmd -Suite browser -BrowserMode Headless` |

Thêm `-SlowMo 0` để tắt độ trễ hoặc `-SlowMo 500` để xem chậm hơn. Giá trị hợp lệ từ 0 đến 500 ms. Maximized và Fullscreen dùng vùng hiển thị thực tế. Các bài responsive vẫn đặt kích thước riêng. Khi tiếp tục từ checkpoint, runner khôi phục chế độ và tốc độ đã lưu. Checkpoint tạo trước khi cập nhật runner cần được thay bằng lượt mới vì mã kiểm thử đã thay đổi.

| Mục | Chức năng | Lệnh chạy trực tiếp trong PowerShell |
|---|---|---|
| 1 | Chạy danh mục hiện tại | `.\run-automation.cmd -Suite current` |
| 2 | Kiểm tra đủ 400 unit, 400 integration và 200 E2E rồi chạy đúng 20 lô | `.\run-automation.cmd -Suite goal` |
| 3 | Unit và component | `.\run-automation.cmd -Suite unit` |
| 4 | Integration | `.\run-automation.cmd -Suite integration` |
| 5 | E2E trên môi trường tạm | `.\run-automation.cmd -Suite browser` |
| 6 | Lô thứ 1 hoặc nhóm có mã B01 đến B17 | `.\run-automation.cmd -Suite batch -Batch 1` hoặc `.\run-automation.cmd -Suite batch -Batch B17` |
| 7 | Tiếp tục lượt bị gián đoạn | `.\run-automation.cmd -Suite resume -RunId auto-123456789` |
| 8 | Chạy lại bài trượt trong lượt mới | `.\run-automation.cmd -Suite retry -RunId auto-123456789` |
| 9 | Báo cáo gần nhất | `.\run-automation.cmd -Suite report` |

Thay mã ví dụ bằng mã trong thư mục `test-results`. Mục 7 giữ kết quả đã xác minh, kể cả bài trượt. Nếu mã nguồn hoặc runner đã thay đổi, bắt đầu lượt mới. Mục 8 có thể chạy thêm bài cùng tệp Vitest hoặc cùng phương thức xUnit có tham số. Nếu ID trượt đã biến mất, runner sẽ dừng để tránh chạy nhầm. Số lô thực thi có thể thay đổi theo danh mục. Nhóm B01–B17 giữ nguyên ID.

Thêm `-NoOpen` để không tự mở báo cáo hoặc `-PauseAfter 1` để dừng có chủ đích sau lô đầu. Trên CI dùng `.\run-automation.cmd -Suite all -BrowserMode Headless -NoOpen`. Lệnh Node trực tiếp vẫn mặc định chạy ẩn. Menu quay lại sau mỗi lần chạy. Thời gian dự kiến dựa trên tốc độ trung bình và có thể thay đổi nhiều khi chuyển tầng.

| Mục đích | Lệnh |
|---|---|
| Chạy danh mục thử 320 ID | `node scripts/automation.mjs --trial` |
| Chạy cả 1.100 ID hiện có, gồm 1.000 bài đến B15 và 100 bài B16 và B17 | `node scripts/automation.mjs --current` |
| Chạy riêng 50 bài Identity B02 | `node scripts/automation.mjs --batch=02` |
| Chạy riêng 50 bài frontend B03 | `node scripts/automation.mjs --batch=03` |
| Chạy riêng 50 bài Gateway và Identity với Testcontainers B04 | `node scripts/automation.mjs --batch=04` |
| Chạy riêng 50 bài Gateway B05 với YARP và dịch vụ mô phỏng trong bộ nhớ | `node scripts/automation.mjs --batch=05` |
| Chạy riêng 50 bài CMS và thông báo B06 với SQL Server tạm và Mailpit | `node scripts/automation.mjs --batch=06` |
| Chạy riêng 50 bài chương trình, đăng ký và phiên đăng nhập B07 | `node scripts/automation.mjs --batch=07` |
| Chạy riêng 50 bài chiến dịch, biên lai, tra cứu và quyên góp mô phỏng B08 | `node scripts/automation.mjs --batch=08` |
| Chạy riêng 50 bài NGO, Help Desk và báo cáo tác động B09 | `node scripts/automation.mjs --batch=09` |
| Chạy riêng 50 bài vai trò, thành viên và tài khoản B10 | `node scripts/automation.mjs --batch=10` |
| B11 gồm 38 bài frontend rồi 12 bài E2E trên Chromium, 3 bài mỗi vai trò | `node scripts/automation.mjs --scope=B11` |
| B12 gồm 15 bài Integration rồi 35 bài E2E trên Chromium cho 4 vai trò | `node scripts/automation.mjs --scope=B12` |
| B13 gồm 50 bài E2E Chromium cho 4 vai trò | `node scripts/automation.mjs --scope=B13` |
| B14 gồm 50 bài E2E Chromium cho 4 vai trò | `node scripts/automation.mjs --scope=B14` |
| B15 gồm 30 bài E2E Chromium cho 4 vai trò | `node scripts/automation.mjs --scope=B15` |
| B17 gồm 24 bài Vitest và 26 bài unit .NET | `node scripts/automation.mjs --scope=B17` |
| B16 gồm 30 bài Vitest và 20 bài unit .NET | `node scripts/automation.mjs --scope=B16` |
| Dừng có chủ đích sau lô đầu | `node scripts/automation.mjs --trial --pause-after=1` |
| Tiếp tục lượt có manifest | `node scripts/automation.mjs --resume=auto-123456789` với mã in ra khi khởi chạy |
| Chạy mốc lịch sử đến B15 với 400 unit, 400 integration, 200 E2E | `node scripts/automation.mjs` |

Lệnh mặc định từ chối số lượng sai. Không cộng kết quả cũ sang lượt mới. Lượt thử có 262 unit/component, 35 integration và 23 E2E, tổng cộng tám lô vì không trộn các tầng. Trần mỗi lô 50 ID. Chỉ unit độc lập dùng pool có thể mở rộng. Integration và E2E chạy tuần tự với môi trường tạm riêng.

Xem `test-results/<run-id>/index.html`, `summary.json`, `cases.json` và `bugs.json`. Nhật ký điều phối ở `journal.jsonl`, mẫu tài nguyên và báo cáo gốc theo thư mục attempt. Không chia sẻ log thô, TRX, video hay trace trước khi kiểm tra và che dữ liệu. Mã thoát Node 0 là đạt phạm vi, 1 là có bài lỗi hoặc kết quả khác Pass, 2 là tạm dừng hoặc không đủ bằng chứng. Trong PowerShell kiểm tra `$LASTEXITCODE` ngay sau lệnh.

Checkpoint chốt khi runner con đã thoát và kết quả khớp các ID đã giao. Mỗi nhóm gồm một file Vitest, một bộ phương thức xUnit hoặc cả fixture nặng. Sau resume, runner kiểm kê lại, so dấu vân tay và xác minh báo cáo gốc. Giữ cả nhóm đã Fail. Nhóm unit dở dang có thể chạy lại trên fixture mới. Nếu mất tiến trình giữa thao tác ghi integration/E2E, kiểm tra tài nguyên và giao dịch trước khi mở lượt sạch. Không xóa khóa để ép chạy song song. Nếu dừng trước khi có manifest, khởi chạy lại sau khi giải quyết nguyên nhân.

## Lệnh

Trong frontend: `npm run e2e:smoke` chạy nhóm luồng quan trọng của đủ 4 role; `npm run e2e:full` chạy toàn bộ spec. Thêm `-- --list` để kiểm kê mà không thực thi.

Cả hai lệnh yêu cầu E2E_ADMIN_EMAIL/E2E_ADMIN_PASSWORD của môi trường thử nghiệm. E2E_BASE_URL mặc định http://localhost:5173; E2E_MAILPIT_URL mặc định http://127.0.0.1:8025. Preflight kiểm tra frontend, Mailpit, đăng nhập và truy cập API admin. Không ghi token hoặc mật khẩu vào báo cáo.

Local Windows: từ thư mục gốc chạy `pwsh -NoProfile -File scripts/run-isolated-e2e.ps1`, hoặc `npm --prefix frontend run e2e:isolated`. Cần Docker Desktop (Linux containers), PowerShell 7, .NET 10, Node và dependencies/Chromium đã cài. Không cần nhập tài khoản admin. Dùng `-Runs 3` để kiểm tra độ ổn định; mỗi lượt dùng run ID riêng.

Runner tạo SQL/RabbitMQ/Redis/Mailpit riêng, database từ full scripts + migrations, build frontend/backend, khởi động trên cổng 15121–15173. SQL 15433, RabbitMQ 15673, Redis 16379, SMTP 11025, Mailpit 18025. Cổng đang bận sẽ làm runner dừng. Cấu hình Development được dùng cho HTTP loopback/cookie local, nhưng content root riêng chỉ nhận appsettings nền và biến môi trường test, không đọc appsettings.Development.json của máy. Không dùng database chính.

Seed tạo admin ngẫu nhiên, user A/B, nhà từ thiện approved/pending/rejected qua API/Mailpit; campaign DRAFT/ACTIVE/PAUSED/COMPLETED/ARCHIVED. SQL fixture idempotent có guard session `e2e_disposable`, 225 giao dịch thành công × 3 USD, 1 pending, 1 failed, 24 yêu cầu. Chỉ runner và CI trên container tạm gọi fixture này. Account seed dùng namespace mới cho từng lượt, không tái sử dụng account thật. Guest dùng context không đăng nhập.

CI tạo admin và các container tạm tương tự; workflow hỗ trợ chạy thủ công và full E2E. `e2e:full`/`e2e:smoke` dùng trực tiếp chỉ dành cho môi trường test đã có SQL fixtures và tài khoản admin, tự seed các tài khoản còn lại. Không chạy các lệnh này trên production.

## Kết quả

Runner dùng bản Release để tránh xung đột với Gateway Debug đang mở. Nhiều phiên Chromium dùng chung một IP nên local E2E và CI đặt `RateLimiting:GeneralPermitLimit` ở mức 2.000 yêu cầu/phút. Gateway chỉ đọc giá trị này trong Development. Mức mặc định và production vẫn là 120 yêu cầu/phút. Kết quả E2E không đo năng lực chịu tải ở mức production.

Khi kiểm tra Help Desk, nút Tất cả hiển thị tổng hộp thư. Phần phân trang hiển thị số yêu cầu khớp từ khóa. Bài seeded-pagination kiểm tra 24 kết quả của bộ dữ liệu riêng, chuyển trang rồi tìm yêu cầu cũ từ trang đầu.

HTML: frontend/playwright-report. JUnit: frontend/test-results/e2e-junit.xml. JSON phân loại từng test: frontend/test-results/quality-summary.json. Trace/video/screenshot được giữ khi lỗi theo cấu hình hiện tại.

Strict suite trả lỗi khi có test skipped hoặc flaky, kể cả khi lần retry đạt. Lỗi preflight là chưa chạy, không được tính là đạt. Lệnh e2e cũ vẫn dành cho chẩn đoán; không thay thế full gate.

## Phạm vi hiện có

| Role | Spec tiêu biểu |
|---|---|
| Admin | admin-campaign-publication, about-cms-admin, content-lists, sponsor-directory, donation-programmes-admin |
| Nhà từ thiện | philanthropist |
| User | auth-security, user-session, business-workflows-phase1-4, donation-programmes-admin |
| Khách | guest-regression, donation-programmes-admin, content-lists |

Ma trận route/API và giới hạn cụ thể: [AUTOMATION_COVERAGE.md](AUTOMATION_COVERAGE.md). Runner giữ log/HTML/JUnit/JSON của từng lượt tại `test-results/<run-id>/`; container và process do runner tạo được dọn trong `finally`, kể cả khi test lỗi. Không thu dọn database chính. Nếu process runner bị kill cứng/mất điện, kiểm tra container tên `e2e_<id>-*` trong log trước khi xóa thủ công; không xóa container `giveaid-*`.

Trace có thể chứa thông tin đăng nhập test; tài khoản hết hiệu lực khi container bị hủy. Không công khai artifact; CI giữ artifact E2E 7 ngày. Chưa bật lịch nightly.

## Coverage từ B16

Mục 1 hoặc `run-automation.cmd -Suite all` chạy toàn bộ danh mục hiện tại. Mục 2 hoặc `-Suite goal` giữ mốc 1.000 bài đến B15. Để chạy riêng B17 dùng `run-automation.cmd -Suite batch -Batch B17`.

Runner giữ nguyên kết quả đo thô và lọc khi tổng hợp. Bỏ các tệp .generated.cs, .g.cs, .g.i.cs, .generated.ts và .generated.tsx, cùng tệp .Designer.cs và ModelSnapshot.cs trong thư mục Migrations. Giữ phần migration thực thi cùng mọi phương thức ánh xạ về mã viết tay. Xem danh sách tệp đã loại ở excluded và lô thiếu dữ liệu ở missing trong coverage.json. Coverage của một lô riêng chỉ phản ánh các bài trong lô đó.
