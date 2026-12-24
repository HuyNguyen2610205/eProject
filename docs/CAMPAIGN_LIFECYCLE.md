# Vòng đời chiến dịch quyên góp

| Trạng thái | Hiển thị công khai | Tiếp nhận quyên góp |
| --- | --- | --- |
| `DRAFT` | Ẩn | Đóng |
| `ACTIVE` | Công khai | Mở trong khoảng ngày nhận quyên góp |
| `PAUSED` | Giữ chế độ hiển thị trước khi tạm dừng | Đóng |
| `COMPLETED` | Công khai kết quả | Đóng |
| `ARCHIVED` | Ẩn | Đóng |

Quản trị viên có thể công bố bản nháp, tạm dừng, tiếp tục, kết thúc, lưu trữ chiến dịch đã kết thúc và khôi phục. Chiến dịch lưu trữ qua luồng mới trở lại `COMPLETED`. Chiến dịch lưu trữ từ dữ liệu cũ chưa có lịch sử kết thúc trở lại `DRAFT`. Cả hai trường hợp đều giữ đóng quyên góp. Phê duyệt đề xuất của nhà từ thiện vẫn là luồng riêng. Xóa vĩnh viễn chỉ áp dụng cho bản nháp không chờ duyệt và chưa có bất kỳ giao dịch quyên góp nào, kể cả giao dịch thất bại.

## API

- `GET /api/donations/campaigns` trả `status` và `isVisible` cùng các trường tương thích `isActive`, `isArchived` và `approvalStatus`. Tham số `includeInactive=true` vẫn yêu cầu quyền Admin.
- `PATCH /api/donations/campaigns/{id}/status` yêu cầu quyền Admin. Body gồm `action` và `expectedStatus`. Các thao tác gồm `publish`, `pause`, `resume`, `complete`, `archive` và `restore`. Trạng thái không còn khớp hoặc chuyển đổi không hợp lệ trả HTTP 409.
- `DELETE /api/donations/campaigns/{id}` xóa bản nháp đủ điều kiện.
- `GET /api/donations/campaigns/admin/{id}/status-history` trả lịch sử theo thứ tự mới nhất. Nhật ký giữ lại bản ghi ngay cả khi bản nháp đã được xóa.
- Endpoint cũ `toggle-status` vẫn dùng được cho `ACTIVE` và `PAUSED`. Khi tắt qua endpoint cũ, chiến dịch tiếp tục được ẩn như trước. Endpoint `archive` cũ áp dụng điều kiện phải kết thúc trước.

SQL Server dùng khóa giao dịch theo ID chiến dịch. Ghi quyên góp giữ khóa dùng chung đến lúc lưu giao dịch và outbox. Chuyển trạng thái, cập nhật và xóa giữ khóa độc quyền. Backend kiểm tra lại trạng thái và ngày nhận quyên góp sau khi nhận khóa. Giao dịch đã ghi xong trước một lần chuyển trạng thái được giữ nguyên. Hết thời gian chờ khóa trả HTTP 503 và có thể thử lại.

## Migration và rollback

1. Sao lưu `DonationDb` và thử khôi phục bản sao lưu. Ghi nhận tổng số `Causes` và `Donations` trước khi nâng cấp.
2. Tạm dừng ghi từ bản Donation API cũ trước khi chạy `database/migrations/20261214_Campaign_Lifecycle.sql`. Mọi instance nhận quyên góp phải dùng phiên bản mới trước khi mở lại ghi.
3. Migration bổ sung `LifecycleStatus`, `IsVisible` và `CampaignStatusHistory`. Dữ liệu đã lưu trữ thành `ARCHIVED`. Dữ liệu chưa duyệt thành `DRAFT`. Chiến dịch đã duyệt, đang công khai và quá hạn thành `COMPLETED`. Chiến dịch đã duyệt, đang công khai và còn hạn thành `ACTIVE`. Chiến dịch đã duyệt nhưng đang ẩn thành `PAUSED` và tiếp tục ẩn. Các cột mới cho phép giá trị null để tương thích với công cụ nhập dữ liệu cũ. API mới ghi trạng thái rõ ràng.
4. Migration chạy trong một transaction với `XACT_ABORT` và tự rollback khi lỗi. Sau khi chạy thành công, đối chiếu số chiến dịch, số giao dịch và thực hiện một lượt kiểm tra đọc danh sách trước khi mở lại ghi.
5. Nếu phải quay về bản ứng dụng cũ, giữ nguyên các cột và nhật ký mới. Tạm dừng thay đổi trạng thái trong thời gian quay lui vì bản cũ không thể hiện đầy đủ trạng thái mới và không dùng khóa giao dịch mới. Khôi phục toàn bộ bản sao lưu chỉ phù hợp trước khi mở lại ghi, hoặc sau khi đối soát và bảo toàn các giao dịch phát sinh.

## Tệp thay đổi

| Phần | Tệp |
| --- | --- |
| API Donation | `Controllers/CausesController.cs`, `Services/Interfaces/ICauseService.cs`, `Services/Implementations/CauseService.cs`, `Services/Implementations/DonationService.cs`, `DTOs/Requests/CreateCauseRequest.cs`, `DTOs/Responses/CauseResponse.cs`, `Program.cs` |
| Dữ liệu Donation | `Data/DonationDbContext.cs`, `Data/CampaignTransaction.cs`, `Data/Entities/Cause.cs`, `Data/Entities/CampaignLifecycle.cs` |
| Database | `database/migrations/20261214_Campaign_Lifecycle.sql` |
| Giao diện admin | `frontend/src/pages/admin/AdminCausesPage.tsx`, `AdminCampaignEditorPage.tsx`, `frontend/src/components/admin/AdminPagination.tsx`, `CampaignActionDialog.tsx`, `CampaignReadOnly.tsx`. Hộp thoại `ArchiveCampaignDialog.tsx` được thay bằng hộp thoại dùng chung. |
| Giao diện công khai | `frontend/src/pages/CampaignDetailsPage.tsx`, `DonatePage.tsx`, `frontend/src/components/causes/CampaignCard.tsx`, `StoryDetailModal.tsx` |
| Frontend dùng chung | `frontend/src/types/donation.ts`, `frontend/src/services/donationService.ts`, `frontend/src/hooks/queries/useCausesQuery.ts`, `frontend/src/utils/campaignAdapter.ts`, `campaignLifecycle.ts`, `campaignResolution.ts` |
| Kiểm thử | `backend/Tests/GiveAid.Tests/CampaignDraftArchivePhase2Tests.cs`, `backend/Tests/GiveAid.IntegrationTests/CampaignPhase2IntegrationTests.cs`, `frontend/src/__tests__/campaignLifecycle.test.tsx`, `frontend/e2e/admin-campaign-publication.spec.ts`, `frontend/e2e/donation-programmes-admin.spec.ts` |
| Tài liệu | `docs/CAMPAIGN_LIFECYCLE.md`, `docs/DEPLOYMENT_GUIDE.md` |

Danh sách admin dùng một yêu cầu đọc dữ liệu và phân trang ở trình duyệt. Số trên mỗi bộ lọc được tính theo toàn bộ kết quả tìm kiếm, độc lập với trang hiện tại. Cách này giữ API và các màn hình đang dùng chung danh sách. Với danh mục rất lớn, tải danh sách ban đầu vẫn tăng theo số chiến dịch.

## Kết quả kiểm thử ngày 14/12/2026

- Backend đạt 122/122 test đơn vị và 35/35 test tích hợp. Có ca cho phép một yêu cầu chuyển trạng thái thắng khi hai yêu cầu dùng cùng trạng thái dự kiến, và ca quyên góp phải đọc lại trạng thái sau khi khóa giao dịch được thả.
- Frontend đạt 87/87 test. Type check và build đạt. Lint không có lỗi, còn 17 cảnh báo hiện có.
- Playwright Chromium đạt đủ 19 ca khi tính lượt chạy lại. Ba ca gặp HTTP 429 khi chạy liên tiếp và đều đạt khi chạy riêng. Hai ca quản lý chiến dịch đạt trên bản build cuối, gồm kiểm tra bảng và lưới ở chiều rộng máy tính, 768 px và 390 px.
- Dữ liệu thử gồm sáu chiến dịch cũ và hai giao dịch. Migration giữ đủ bản ghi, tổng tiền và chỉ tạo sáu dòng lịch sử khởi tạo khi chạy hai lần. Lỗi giả lập trước commit không để lại thay đổi cấu trúc hoặc dữ liệu.
- Migration chỉ chạy trên môi trường thử nghiệm của đợt này. Chưa áp dụng vào database chính hay thử trên cổng thanh toán thật.
