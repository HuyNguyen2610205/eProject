# Deslop Please trong GiveAid

Nhấp đúp `run-automation.cmd`, chọn **10** rồi nhấn Enter. Lượt quét tự mở báo cáo HTML. Lựa chọn 1 vẫn chỉ chạy bộ automation test.

```powershell
.\run-automation.cmd -Suite deslop
.\run-automation.ps1 -Suite deslop -NoOpen
node --test scripts/deslop-report.test.mjs
```

## Môi trường

Dùng PowerShell 7, Node.js 24, Git, tar và Docker Desktop chạy Linux containers x86-64. Lần đầu trên máy mới cần Internet để tải [Deslop Please v0.3.0](https://github.com/deterministic-machines/deslop-please/releases/tag/v0.3.0) và image Docker theo digest cố định. Runner kiểm tra SHA-256 trước khi dùng công cụ và lưu bản cục bộ trong `test-results/deslop`.

Container chỉ dùng BusyBox của image redis:7-alpine, không khởi động Redis. Mỗi lượt chạy tuần tự, tối đa 2 CPU và 1.500 MiB RAM mỗi container. Bộ quét không có mạng và chỉ nhận bản sao nguồn ở chế độ đọc. Không cần tài khoản E2E hay database.

## Phạm vi và kết quả

Runner lấy các tệp JS/TS, JSX/TSX, MJS và Java từ Git, kể cả tệp mới chưa bị ignore. Bốn nhóm là frontend, scripts, Android app và proxy. Nhóm proxy quét `deployment/android`. Không quét backend .NET, PowerShell, CMD, CSS hay workflow bằng Deslop. Danh mục là số tệp nguồn đưa vào quét, không phải coverage kiểm thử.

Mỗi lần hoàn tất có thư mục riêng `test-results/deslop/scan-YYYYMMDD-HHMMSS-fff/` theo UTC.

- `index.html` hiển thị cảnh báo và liên kết đến lượt trước.
- `comparison.json` phân nhóm initial, added, existing và removed.
- `inventory.json`, `summary.json` lưu danh mục và thống kê.
- `findings.json`, `findings.sarif` tổng hợp kết quả. SARIF tổng hợp dùng mức warning. Thư mục `raw/` giữ mức gốc của Deslop.

Mốc so sánh là lượt thành công gần nhất cùng phiên bản còn trên máy, bao gồm báo cáo thủ công tương thích. Lượt đầu chưa có mốc. Khóa so sánh gồm nhóm, quy tắc và khóa Deslop. Thay đổi số dòng không làm phát sinh cảnh báo mới nếu khóa giữ nguyên. Đổi tên có thể tạo một mục mới và một mục biến mất. Giữ các thư mục báo cáo để duy trì lịch sử.

Mã thoát 0 khi quét hoàn tất kể cả có cảnh báo. Mã 2 báo lỗi công cụ hoặc môi trường ở lệnh quét riêng. Lượt lỗi không thay mốc. Runner không gắn vào build, CI hoặc lệnh chạy toàn bộ test, không tự sửa mã.
