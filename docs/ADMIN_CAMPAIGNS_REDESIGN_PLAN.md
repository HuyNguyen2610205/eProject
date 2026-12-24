# Kế hoạch triển khai giao diện `/admin/campaigns`

## Nguồn thiết kế

- Superdesign project: `92c8fe23-69c6-4191-8a20-7c2727e129c1`
- Draft: `b48624c0-8952-4810-8393-b773b05aba18`, phiên bản 2
- Bản v2 sắp xếp lại phần nội dung thành tiêu đề và CTA, thẻ tổng quan, thanh trạng thái, tìm kiếm/chuyển chế độ xem, bảng có tiến độ huy động và phân trang dạng số.
- HTML trên canvas dùng dữ liệu mẫu để minh họa. Khi triển khai, mọi số liệu và trạng thái phải lấy từ query hiện có; không đưa số liệu mẫu vào sản phẩm.

## Phạm vi

Chỉ làm mới phần giao diện quản lý chiến dịch trong frontend. Giữ nguyên `AdminLayout` làm khung điều hướng hiện tại, API, query, luật chuyển trạng thái, hộp thoại xác nhận, thông báo thành công/thất bại và hành vi lọc hiện có. Không cần migration, thay đổi backend hay thư viện mới.

## Các tệp dự kiến

1. `frontend/src/pages/admin/AdminCausesPage.tsx`
   - Thay hàng CTA đơn lẻ bằng tiêu đề “Chiến dịch quyên góp”, mô tả ngắn và nút tạo chiến dịch.
   - Thiết kế lại bốn thẻ tổng quan bằng các giá trị đã có: tổng chiến dịch, chiến dịch hoạt động, tổng tiền và lượt quyên góp.
   - Tách bộ lọc sáu trạng thái thành thanh tab có thể cuộn ngang trên màn hình hẹp. Số đếm tiếp tục phản ánh kết quả khớp từ khóa như hiện tại.
   - Gom tìm kiếm và chọn dạng bảng/lưới vào thanh công cụ. Tiếp tục đặt lại trang khi từ khóa hoặc trạng thái đổi.
   - Làm mới bảng với tên/slug, số tiền, lượt quyên góp, huy hiệu trạng thái và thao tác gọn. Dùng `fundingGoal` tùy chọn của `Cause` để tính thanh tiến độ khi có mục tiêu hợp lệ; không hiện phần trăm giả khi thiếu mục tiêu.
   - Với nút menu gọn trong thiết kế, vẫn giữ đủ thao tác hợp lệ theo trạng thái: thao tác chính hiển thị trực tiếp, thao tác còn lại trong menu truy cập được bằng bàn phím. Thư viện hiện chưa có dropdown menu dùng chung, nên ưu tiên `<details>/<summary>` native, không thêm package. Giữ đầy đủ các nhánh Duyệt/Từ chối cho đề xuất đang chờ và quy tắc không cho công bố đề xuất đã bị từ chối; tiếp tục dùng `CampaignActionDialog`.
   - Đồng bộ cách trình bày ở dạng lưới với huy hiệu và thao tác tương tự. Giữ nguyên loading, lỗi, thử lại, trạng thái rỗng và hỗ trợ dark mode.

2. `frontend/src/components/admin/AdminPagination.tsx`
   - Bổ sung tùy chọn giao diện số trang và dòng “Hiển thị x–y trong n chiến dịch” để khớp bản thiết kế.
   - Mặc định giữ nguyên giao diện hiện tại để không làm đổi các trang đang dùng chung component như thành viên, yêu cầu hỗ trợ và danh bạ nhà tài trợ.
   - Truyền khoảng hiển thị từ trang chiến dịch; giữ các nút trước/sau, trạng thái disabled, nhãn trợ năng và `onPageChange`.

3. `frontend/src/__tests__/campaignLifecycle.test.tsx`
   - Mở rộng kiểm tra trạng thái tab đang chọn, số đếm theo từ khóa, tìm kiếm, đồng bộ bảng/lưới, phân trang số và thao tác trạng thái.
   - Thêm trường hợp chiến dịch không có `fundingGoal` để bảo đảm không xuất hiện phần trăm sai.

## Quy trình triển khai

1. Tách các phần trình bày nhỏ trong `AdminCausesPage` nếu giúp giảm lặp JSX, nhưng tiếp tục dùng các component hiện có (`Badge`, `Button`, `Input`, `AdminPagination`, `CampaignActionDialog`). Dùng nút lọc có trạng thái `aria-pressed` để tránh khai báo tab ARIA khi không triển khai đầy đủ điều hướng bàn phím của tab.
2. Đổi bố cục bằng utility class hiện có, dùng màu trạng thái và token Rooted Together; kiểm tra dark mode và các breakpoint điện thoại, tablet, desktop.
3. Bổ sung tùy chọn phân trang tương thích ngược, rồi nối giao diện mới với các biến dữ liệu và callback đang dùng.
4. Cập nhật kiểm thử vòng đời chiến dịch, sau đó chạy frontend unit test, type check, lint và build. Kiểm tra trực tiếp `/admin/campaigns` ở cả hai chế độ xem và các độ rộng màn hình.

## Điều kiện hoàn tất

- Sáu bộ lọc luôn có số đếm đúng theo tìm kiếm; chuyển bộ lọc hoặc từ khóa đưa trang về trang đầu.
- Bảng và lưới hiển thị cùng tập kết quả, trạng thái và thao tác; menu thao tác không làm mất lựa chọn của từng trạng thái.
- Số liệu KPI lấy từ API hiện có; không phát sinh request mới chỉ để vẽ giao diện.
- Phân trang hiển thị đúng khoảng bản ghi và vẫn hoạt động; các nơi dùng `AdminPagination` khác giữ nguyên mặc định.
- Trang hiển thị phù hợp trên desktop, tablet, mobile và dark mode; không thay đổi API hay dữ liệu backend.
