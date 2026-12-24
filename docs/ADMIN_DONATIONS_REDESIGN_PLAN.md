# Kế hoạch triển khai giao diện `/admin/donations`

## Nguồn thiết kế

- Superdesign project: `92c8fe23-69c6-4191-8a20-7c2727e129c1`
- Draft: `de18949c-b3a9-4d00-ac0a-47ffddbb19b4`, phiên bản 2
- Bản thiết kế gồm tiêu đề trang, bốn thẻ thống kê, hai tab, thanh tìm kiếm/bộ lọc, danh bạ nhà hảo tâm, huy hiệu hạng, nút xuất CSV và phân trang.
- Draft có dữ liệu ví dụ để minh họa bố cục. Không sao chép số liệu hoặc danh tính mẫu vào ứng dụng.

## Phạm vi

- Chỉ làm mới giao diện frontend của trang quản trị quyên góp.
- Tiếp tục dùng `AdminLayout` làm khung trang, không dựng lại sidebar hoặc header trong nội dung route.
- Giữ nguyên API, truy vấn, phân quyền, quy tắc nghiệp vụ và cấu trúc database hiện tại.
- Không thêm thư viện mới. Dùng component giao diện, token màu, `lucide-react`, React Query và i18n hiện có.

## Hiện trạng và ràng buộc chức năng

- `AdminDonationsPage` mở tab danh bạ theo mặc định. Khi URL có `?receipt=<id>`, tab giao dịch và biên lai tương ứng được mở trực tiếp.
- Danh bạ dùng `/donations/admin/donors`, hỗ trợ tìm theo tên/email, lọc hạng, lọc lần quyên góp gần nhất 30/90 ngày, phân trang, mở rộng lịch sử thành công và xuất CSV cho toàn bộ kết quả đang lọc.
- Sổ giao dịch dùng `/donations/admin/all`, lọc trạng thái, phân trang theo `hasNextPage`, sao chép mã giao dịch và mở biên lai cho giao dịch thành công.
- `/donations/admin/stats` trả về tổng tiền, tổng giao dịch, số giao dịch thành công, đang chờ và thất bại. Không có số liệu nhà hảo tâm định kỳ trong DTO thống kê.
- Danh bạ trả `totalCount` theo bộ lọc hiện tại; đây là số kết quả danh bạ, không phải chỉ số tổng nhà hảo tâm độc lập với bộ lọc.
- Cần giữ bộ lọc danh bạ khi chuyển sang sổ giao dịch rồi quay lại. Các thao tác đổi bộ lọc hoặc tìm kiếm tiếp tục đưa trang về trang đầu.

## Các tệp dự kiến chỉnh sửa

1. `frontend/src/pages/admin/AdminDonationsPage.tsx`
   - Thêm phần giới thiệu trang và nhóm thẻ thống kê theo bố cục draft.
   - Dùng dữ liệu thật từ `useAdminStatsQuery`: tổng tiền, tổng lượt giao dịch, giao dịch thành công và giao dịch đang chờ. Không hiển thị các số mẫu trong draft.
   - Đưa truy vấn thống kê lên cấp trang và truyền kết quả/trạng thái tải/lỗi xuống `DonationLedger` để dùng chung, tránh gọi cùng query ở nhiều nơi.
   - Thiết kế lại hai tab và giữ trạng thái tab, URL receipt, mở/đóng biên lai, bộ lọc giao dịch và trạng thái tải/lỗi hiện tại.
   - Giữ phần thẻ thống kê dùng chung khi xem cả danh bạ lẫn sổ giao dịch; bỏ thanh thống kê trùng lặp bên trong ledger.

2. `frontend/src/components/admin/DonorDirectory.tsx`
   - Làm mới thanh tìm kiếm, bộ lọc hạng/ngày, nút xuất và danh sách theo thiết kế.
   - Dùng các trường `DonorSummary` hiện có; có thể tạo avatar chữ viết tắt từ tên hiển thị, không thêm ảnh hoặc thông tin giả.
   - Giữ dữ liệu ẩn danh, các cột và phân hạng hiện có, lịch sử quyên góp, loading, error/retry, trạng thái rỗng và thao tác xuất mọi trang đang khớp bộ lọc.
   - Bổ sung bố cục responsive: thanh lọc xuống dòng, bảng cuộn ngang có nhãn trợ năng trên màn hình hẹp; giữ hỗ trợ dark mode.
   - Không đổi ý nghĩa tổng số người: dòng phân trang phản ánh số kết quả theo bộ lọc hiện tại.

3. `frontend/src/components/admin/AdminPagination.tsx`
   - Bật số trang cho danh bạ để khớp draft.
   - Bổ sung prop tùy chọn cho dòng tóm tắt/phạm vi kết quả, do phần hiện tại chỉ hỗ trợ nhãn mặc định và nhánh phạm vi đang ghi cứng chữ “chiến dịch”.
   - Dùng prop tùy chọn tại danh bạ; giữ nguyên giao diện mặc định cho các màn hình đang dùng component này.

4. `frontend/src/i18n/locales/vi/admin.json` và `frontend/src/i18n/locales/en/admin.json`
   - Bổ sung nội dung còn thiếu cho tiêu đề/mô tả, nhãn bốn chỉ số, trạng thái tải/lỗi thống kê và tóm tắt phạm vi danh bạ.
   - Không để chuỗi tiếng Việt cố định trong component dùng chung; đảm bảo hai ngôn ngữ có cùng khóa.

5. `frontend/src/__tests__/adminDonorDirectory.test.tsx` và `frontend/src/__tests__/adminReceipt.test.tsx`
   - Cập nhật và mở rộng kiểm tra giao diện mới mà vẫn bao phủ tìm kiếm/lọc, xuất toàn bộ kết quả, lịch sử, chuyển tab, lọc ledger và luồng receipt deep-link.

## Trình tự triển khai

1. Tạo cấu trúc trang và thẻ thống kê trong `AdminDonationsPage`, kết nối dữ liệu từ query hiện có, không tạo API mới.
2. Thiết kế lại tab, bộ lọc, bảng danh bạ và phân trang trong `DonorDirectory`; giữ nguyên callback và state điều khiển dữ liệu.
3. Thêm tùy chọn tóm tắt cho `AdminPagination` và bản dịch vi/en cần thiết.
4. Áp dụng cùng ngôn ngữ thị giác cho sổ giao dịch, giữ bảng giao dịch, nhãn trạng thái, sao chép mã, xuất trang, và modal biên lai.
5. Chạy các kiểm tra hiện có của frontend và kiểm tra trang ở desktop, tablet, mobile, dark mode; sửa lỗi do thay đổi trước khi hoàn tất.

## Điều kiện hoàn tất

- Tất cả số liệu trên trang lấy từ API/query; không còn số liệu minh họa tĩnh.
- Tab mặc định, tab từ URL receipt, các bộ lọc, phân trang, xuất CSV, lịch sử nhà hảo tâm và modal biên lai tiếp tục hoạt động.
- Thay đổi tab không làm mất bộ lọc danh bạ; đổi tìm kiếm/hạng/ngày đặt trang về đầu.
- Danh bạ hiển thị phạm vi và tổng số kết quả đúng, kể cả khi lọc hoặc tìm kiếm.
- Giao diện khớp phong cách màu xanh rừng/kem của ứng dụng, hỗ trợ tiếng Việt/Anh, dark mode và màn hình hẹp.
- Không đổi API, backend, database hay chức năng ngoài phạm vi trang quản trị quyên góp.
