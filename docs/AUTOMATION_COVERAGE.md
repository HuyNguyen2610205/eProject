# Ma trận automation theo chức năng

Ngày cập nhật: 18/12/2026. Một dòng có test không có nghĩa mọi thao tác trên route đó đã được kiểm tra. Kết quả thực thi xem báo cáo từng lượt.

| Role / route hoặc API | Hành động và quyền cần kiểm tra | Test |
|---|---|---|
| Khách `/register`, `/verify-email`, `/login` | Consent, validation, chưa xác minh bị chặn, xác minh Mailpit, đăng nhập | auth-security; guest-regression |
| Khách `/forgot-password`, `/reset-password` | Token sai, reset, đăng nhập lại; mobile 320px | auth-security; guest-regression |
| Khách `/campaigns/:id`, `/donations/track` | Ẩn DRAFT/ARCHIVED, tra cứu bằng token, không lộ PII | seeded-roles; CampaignPhase1/2IntegrationTests; DonationIntegrationTests |
| Người dùng đã đăng nhập `/donate`, `POST /api/donations` | Chỉ ACTIVE trong thời gian nhận tiền, kiểm tra thẻ giả lập, biên lai, chống gửi trùng. Khách chưa đăng nhập bị từ chối khi tạo giao dịch | donation-programmes-admin; DonationIntegrationTests |
| Khách `/contact`, `/terms`, `/privacy`, `/transparency` | Validation, double submit, ngôn ngữ, nhãn báo cáo mẫu, liên kết chính sách | guest-regression (một số API được mock có chủ đích) |
| Khách `/programmes`, `/partners`, `/about/:slug` | Public visibility, đăng ký cần login, nội dung thật từ Gateway | content-lists; sponsor-directory; about-cms-admin; business-workflows-phase1-4 |
| User `/profile` | Lưu hồ sơ, lịch sử, pledge, phân trang, quyền admin bị chặn | user-session; business-workflows-phase1-4; donation-programmes-admin |
| User auth cookies | Refresh, logout, reset, token không nằm trong browser storage | auth-security; user-session; ApiGatewayYarpSecurityTests |
| User `/api/content/queries/:id` | A đọc được, B bị 403 | seeded-roles |
| Nhà từ thiện `/philanthropist/register` | Nộp, từ chối, nộp lại, duyệt | philanthropist; seed |
| Nhà từ thiện `/philanthropist` | Tải lỗi/retry, impact summary, in chứng nhận đã xác minh | philanthropist; seeded-roles; PhilanthropistImpactTests |
| Nhà từ thiện `/api/donations/campaigns/my` | Quyền Philanthropist; chỉ chủ sở hữu gửi duyệt | seeded-roles; CampaignDraftArchivePhase2Tests |
| Admin `/admin/campaigns`, editor/report | Công bố trì hoãn, giữ metadata, toàn bộ vòng đời, tìm kiếm/count, list/grid, desktop/tablet/mobile | admin-campaign-publication; campaignLifecycle component tests |
| Admin `/api/donations/campaigns` | Donation khi pause đồng thời, bảo toàn lịch sử, không xóa campaign có giao dịch | CampaignPhase2IntegrationTests; CampaignDraftArchivePhase2Tests |
| Admin `/admin`, `/admin/donations` | 225 giao dịch = 675 USD, trend không cắt ở 100, trạng thái ledger, receipt, CSV toàn bộ trang | seeded-pagination; donation-programmes-admin; AdminDonorDirectoryTests; RoleRegressionTests; adminDashboard/adminDonorDirectory/adminReceipt component tests |
| Admin `/admin/queries` | 24 yêu cầu, tìm yêu cầu cũ; trả lời/resolve/reopen và email | seeded-pagination; business-workflows-phase1-4 |
| Admin `/admin/programmes` | Duyệt đăng ký, email; bộ đếm loại NGO inactive | business-workflows-phase1-4; contentLists component tests; ProgrammeAndNgoPhase3Tests |
| Admin `/admin/about` | Sửa 7 trang, ẩn/công bố, guest visibility, user 403 | about-cms-admin |
| Admin `/admin/gallery`, `/admin/partners` | CRUD, reload, số lượng, thứ tự/public visibility | content-lists; sponsor-directory |
| Admin `/admin/users`, `/admin/ngos` | Search dữ liệu cũ, thay đổi lưu được, inactive/public filtering | AdminMemberDirectoryTests; NgoServiceTests; contentLists component tests |
| Toàn bộ role API admin | 401 guest, 403 user/pending/rejected/philanthropist, 200 admin | seeded-roles; ApiGatewayYarpSecurityTests |

## Giới hạn được ghi nhận

- Chromium là trình duyệt gate. Firefox/WebKit, thiết bị Android thật và kiểm tra pixel toàn bộ màn hình chưa thuộc suite này.
- Các trang quản lý thành viên/NGO chưa có CRUD UI E2E toàn bộ; hiện có kiểm tra API/component. Không diễn giải thành đã kiểm thử mọi nút của project.
- Thanh toán dùng MockCard của project; không kiểm tra cổng tiền thật.
- SQL fixture Pending là dữ liệu tổng hợp để kiểm tra thống kê, không giả lập một luồng thanh toán đang chờ thật.
- Lịch nightly chỉ được bật sau 3 lượt full ổn định và thống nhất lịch; không tự tạo lịch ngoài CI.
