# GiveAid · Báo cáo Pilot 40 bài

Lượt pilot-1797666474949, Chromium e2e_0a835e60519a, 19/12/2026 theo đồng hồ máy. 40/40 ID đạt, không có bài Pilot bị bỏ qua, không retry. Tổng thời gian các bước 153,95 giây gồm kiểm kê và build. Khoảng từ mẫu đầu đến mẫu cuối là 155 giây. Không chạy thêm 230 bài hay triển khai giai đoạn tiếp theo.

## Kết quả và phạm vi

| Vai trò chính | Unit/component | API/integration | E2E | Điểm đã kiểm tra |
|---|---:|---:|---:|---|
| Admin | 4/4 | 4/4 | 2/2 | Lịch sử và biên lai, biểu đồ 225 giao dịch, tìm kiếm Help Desk, thành viên, tạm dừng đồng thời, danh sách và lưới mobile |
| Nhà từ thiện | 4/4 | 4/4 | 2/2 | Đề xuất chiến dịch, trạng thái hồ sơ, phân quyền, báo cáo tác động, số tiền 0, chứng nhận, từ chối và nộp lại |
| User | 4/4 | 4/4 | 2/2 | Phân tách lịch sử theo tài khoản, vòng đời phiên, đăng ký chương trình, hỗ trợ, reset mật khẩu và khôi phục phiên |
| Khách | 4/4 | 4/4 | 2/2 | Hiển thị công khai, giới hạn theo ngày, tra cứu không lộ dữ liệu, nội dung và NGO, liên hệ, chặn gửi trùng |

Một số bài đi qua nhiều vai trò. GST-api-3 có bước quyên góp của thành viên và kiểm tra tracking ẩn danh. PHI-api-4 gọi Gateway bằng Playwright cho nhiều vai trò, chỉ tính vào API. Hai E2E guest dùng phản hồi mô phỏng cho tình huống UI, không chứng minh dịch vụ thật cho riêng các bước đó.

## Rà soát 270 bài

Kiểm kê bằng chức năng list của xUnit, Vitest và Playwright trên workspace hiện tại. Kết quả gồm 122 unit .NET, 35 integration, 90 Vitest trong 18 file và 23 Playwright trong 12 file. Không có định danh trùng khi đối chiếu runner, file và tên. Đã rà soát nhóm chức năng, bộ lọc, dữ liệu dùng chung và điều kiện chạy. Không khẳng định 270 ý nghĩa nghiệp vụ khác nhau hay 270 bài đều đạt. Pilot lấy 40/270 (14,81%), không tạo bản sao. Cặp impact có và không có phê duyệt phân biệt ngày xác minh và mã chứng nhận.

- Có 8 bài Playwright có nhánh bỏ qua khi thiếu admin. Pilot cấp admin tạm và yêu cầu quyền thật. Các kịch bản CMS, thay đổi dữ liệu và Mailpit dùng tài nguyên chung nên chưa tăng mức song song.
- Vitest nạp 22 bài trong các file được chọn, chạy 12 và lọc 10 ngoài manifest. Trình tổng hợp ban đầu báo nhầm các ID ngoài mẫu là phát sinh. Đã sửa cách phân loại báo cáo, đối chiếu lại cùng artifact. ID trong mẫu bị skip vẫn chặn kết luận đạt.
- Chưa ghi nhận lỗi ứng dụng Critical, High, Medium hay Low trong 40 ID. Giới hạn còn lại gồm coverage frontend, quan sát hoạt động dưới 5 giây và phục hồi khi mất process. Chưa đánh giá smoke Firefox/WebKit, mutation, stress, soak, heap hay fault injection.

## Tài nguyên và cô lập

32 mẫu cách nhau khoảng 5 giây. Máy 12 CPU logic. Vitest tối đa 2 worker, các nhóm còn lại chạy tuần tự với một tiến trình test chính. Dữ liệu Testcontainers tách biệt với bộ SQL, Redis, RabbitMQ và Mailpit của E2E. Không dùng thanh toán thật. Sau chạy chỉ còn ba container dev ban đầu, không còn listener trên 11 cổng E2E. Không tự động thay đổi mã nghiệp vụ. Không lấy số liệu này làm benchmark production vì E2E dùng hạn mức riêng.

| Bước | Mẫu | CPU TB | CPU đỉnh | RAM trống thấp nhất GiB | Docker cao nhất | Đĩa C trống thấp nhất GiB |
|---|---:|---:|---:|---:|---:|---:|
| preflight | 1 | 9% | 9% | 8.273 | 4.75% | 31.95 |
| build | 1 | 43% | 43% | 8.113 | 4.2% | 31.95 |
| vitest | 4 | 33.25% | 62% | 7.56 | 5.12% | 31.95 |
| components | 2 | 31% | 36% | 7.261 | 4.2% | 31.95 |
| unit | 1 | 14% | 14% | 7.285 | 4.19% | 31.95 |
| integration | 7 | 19.86% | 29% | 4.766 | 21.36% | 31.94 |
| frontendBuild | 3 | 33% | 58% | 4.961 | 6.24% | 31.94 |
| browser | 13 | 44.23% | 84% | 4.859 | 19.41% | 30.89 |
| Toàn lượt | 32 | 33.56% | 84% | 4.766 | 21.36% | 30.89 |

CPU là toàn máy. Docker là tổng bộ nhớ các container mà docker stats hiển thị chia cho RAM Docker, gồm cả dịch vụ dev, không bao gồm toàn bộ chi phí máy ảo. Nhật ký có CPU, RAM từng container. Dữ liệu tiến trình theo tên có thể gồm cả ứng dụng dev. Không cộng Docker vào RAM máy lần nữa. Không có mẫu chạm ngưỡng dừng. Giữ mức worker hiện tại vì 1 lượt không đủ chứng minh dư tải kéo dài.

## Coverage đo được

Coverlet trên bản Release của 4 unit .NET và 15 integration. Hợp nhất theo file và dòng, theo nhánh của method và theo method có ít nhất một dòng thực thi. Method là chỉ số gần đúng cho Function, có thể gồm mã compiler sinh, nhất là Gateway. Không có đo mã frontend hoặc process E2E. Không dùng tỷ lệ số bài đạt thay cho coverage.

| Module | Line | Branch | Method |
|---|---:|---:|---:|
| Content.Api.dll | 57.57% (1042/1810) | 29.59% (187/632) | 60.24% (247/410) |
| Donation.Api.dll | 56.26% (1142/2030) | 37.31% (413/1107) | 63.97% (245/383) |
| GiveAid.Shared.dll | 68.79% (410/596) | 44.84% (113/252) | 86.39% (127/147) |
| Identity.Api.dll | 34.66% (1123/3240) | 23.94% (214/894) | 46.47% (191/411) |
| Notification.Api.dll | 41.88% (758/1810) | 17.92% (100/558) | 56.44% (92/163) |
| ApiGateway.dll | 48.84% (210/430) | 16.67% (45/270) | 3.85% (1/26) |
| Gộp .NET | 47.25% (4685/9916) | 28.87% (1072/3713) | 58.64% (903/1540) |

Mức 85/75/85% và 90/85/90% cho nghiệp vụ trọng yếu chưa được chứng minh. Nhánh Gateway, Notification và Identity có tỷ lệ thấp trong mẫu. Không suy ra phần chưa được kiểm tra bởi toàn bộ 270 bài từ số liệu Pilot.

## Dự báo thời gian máy chạy

Một mẫu cho mỗi tầng, không phải khoảng tin cậy. Không chia thêm theo số worker. Thời gian từng ID lấy từ TRX, JSON và JUnit. Runner đo 9,64 giây Vitest, 6,65 giây unit .NET, 35,05 giây integration, 67,13 giây cho môi trường trình duyệt kể cả dựng và dọn. Playwright báo 43,7 giây. Build và kiểm kê khoảng 35,5 giây.

- Kịch bản chia lô 50, cùng cơ cấu mẫu và tận dụng môi trường. Tổng thời lượng ID unit 3,89 giây, API 12,97 giây và E2E 36,41 giây. Nhân 25 được khoảng 22,2 phút cho 400/400/200. Cộng phần chênh giữa thời gian thực và tổng thời lượng ID từng runner theo 8 lô unit, 8 lô integration và 4 lô trình duyệt, cộng build và kiểm kê một lần, xấp xỉ 29,5 phút. Đây là phép gần đúng vì Vitest chạy song song và thời gian setup có thể nằm trong từng ID.
- Kịch bản thận trọng nếu phải dựng lại thường xuyên. Nhân chi phí các nhóm thực thi 118,47 giây với 25 rồi cộng khoảng 35,5 giây chung, xấp xỉ 50 phút. Cộng 25% dự phòng cho hai kịch bản, nên dành khoảng 37–63 phút cho 1.000 bài chức năng trên máy này. Nếu nhiều luồng email chậm hơn mẫu, dự báo có thể tăng. Hiệu chỉnh khi hai lô đầu mỗi tầng lệch trên 20%.
- Chưa tính công viết các ca còn thiếu, triage, tải image lần đầu, bổ sung công cụ, chạy lại lỗi, đa trình duyệt hoặc các đợt phi chức năng. Riêng soak dự kiến thêm 60–120 phút. Không có dữ liệu để dự báo chính xác tổng tất cả các đợt.

## Điều kiện trước khi mở rộng

Kết quả Pilot chức năng đạt. Chưa đủ bằng chứng để nghiệm thu toàn bộ. Timeout Vitest và Playwright dùng giới hạn runner, .NET dùng watchdog treo test, không phải trần riêng chính xác cho mọi method. Theo dõi theo lô và cleanup môi trường đã hoạt động. Chưa chứng minh cleanup trong mọi tình huống mất worker, deadline teardown từng fixture hoặc resume giữa giao dịch. Không dùng lại báo cáo cũ để nhận định về build khác. Chờ phê duyệt trước khi mở rộng.

## Bằng chứng cục bộ

Runner cho các lượt được duyệt sau này dùng `node scripts/pilot.mjs` từ gốc project. Sau Pilot đã bổ sung resume theo lô qua `--resume=pilot-<id>` cho lượt có build-id và checkpoint.jsonl. Diễn tập ngoại tuyến trên bản sao artifact đã khôi phục đúng lô component, bỏ qua bản ghi cuối bị cắt, không tái sử dụng browser và từ chối build khác. Lượt Pilot gốc chỉ có stages.json, không dùng làm đầu vào resume. Chưa chạy diễn tập dừng giữa giao dịch thật. Không cộng kiểm tra runner này vào 40 ID.

[Danh mục phát hiện](../test-results/pilot-1797666474949/inventory.json) · [40 ID](../test-results/pilot-1797666474949/manifest.json) · [Tổng hợp JSON](../test-results/pilot-1797666474949/summary.json) · [Tài nguyên](../test-results/pilot-1797666474949/resources.jsonl) · [Playwright HTML](../test-results/e2e_0a835e60519a/report-1/index.html). Artifact nằm trong thư mục test-results được gitignore.

| ID | Runner | Tình huống | Giây | Kết quả |
|---|---|---|---:|---|
| ADM-api-1 | IntegrationTests | TrendsSumEverySuccessfulGiftOnItsLocalCalendarDay | 2.188 | passed |
| ADM-api-2 | IntegrationTests | AdminInboxSearchesOlderTicketsAndPagesTheMatchingSet | 0.456 | passed |
| ADM-api-3 | IntegrationTests | DonationStartedBeforePause_RechecksAfterStatusTransactionCommits | 0.022 | passed |
| ADM-api-4 | IntegrationTests | SearchFindsAnOlderMemberAndReflectsPersistedAdminChanges | 1.203 | passed |
| ADM-e2e-1 | playwright | Admin follows the campaign lifecycle in the same list and grid on desktop and mobile | 7.562 | passed |
| ADM-e2e-2 | playwright | Admin aggregates 225 successful gifts and searches Help Desk beyond the first page | 4.533 | passed |
| ADM-unit-1 | vitest | counts matching campaigns across statuses and keeps table and grid pagination synchronized | 0.638 | passed |
| ADM-unit-2 | vitest | translates the ledger and only offers receipts for paid rows | 0.337 | passed |
| ADM-unit-3 | vitest | opens the selected receipt independently of the visible page, then closes it | 0.234 | passed |
| ADM-unit-4 | vitest | disables Next for exactly one complete page | 0.164 | passed |
| GST-api-1 | IntegrationTests | PublicArticle_ReturnsPublishedContentAnd404ForUnpublishedOrMissingSlug | 0.740 | passed |
| GST-api-2 | IntegrationTests | PublicQuerySubmit_EnforcesRateLimit | 0.168 | passed |
| GST-api-3 | IntegrationTests | EndToEndDonation_PersistsTrackingHash_SendsMailpitEmail_IsIdempotent_AndProtectsPii | 0.637 | passed |
| GST-api-4 | IntegrationTests | NgoVisibility_IncludeInactiveAndDetailAndCauseValidation_EnforcedEndToEnd | 0.362 | passed |
| GST-e2e-1 | playwright | Guest tracking never replays a prior lookup when the language changes | 1.021 | passed |
| GST-e2e-2 | playwright | Guest contact validates the subject and submits once on a double click | 0.937 | passed |
| GST-unit-1 | Tests | GetAllCausesAsync_Public_ReturnsOnlyApprovedAndActiveCauses | 0.035 | passed |
| GST-unit-2 | Tests | PublicListAndDonate_HideArchived_AndBlockBeforeStartOrAfterEnd | 0.087 | passed |
| GST-unit-3 | Tests | TrackDonationAsync_EnforcesTokenAndOmitsPii | 0.969 | passed |
| GST-unit-4 | Tests | ProcessDonationAsync_SimulatedCardFailure_SavesFailedAndSkipsEmail | 0.043 | passed |
| PHI-api-1 | IntegrationTests | CampaignVisibility_ApprovalAndDeactivation_EnforcedEndToEndViaGateway | 0.978 | passed |
| PHI-api-2 | IntegrationTests | ImpactSummaryUsesOnlyTheLatestApprovedReview(hasApproval: True) | 0.188 | passed |
| PHI-api-3 | IntegrationTests | ImpactSummaryUsesOnlyTheLatestApprovedReview(hasApproval: False) | 0.269 | passed |
| PHI-api-4 | playwright | Seeded roles enforce admin access and campaign visibility through the gateway | 1.231 | passed |
| PHI-e2e-1 | playwright | Philanthropist can reapply after rejection and print only the verified certificate | 8.138 | passed |
| PHI-e2e-2 | playwright | Seeded approved philanthropist and ordinary member open their own dashboards | 4.937 | passed |
| PHI-unit-1 | vitest | localizes campaign approval and archive badges in vi | 0.117 | passed |
| PHI-unit-2 | vitest | rejects unsuccessful or incomplete impact data 2 | 0.085 | passed |
| PHI-unit-3 | vitest | preserves real zero contributions and never invents a missing review date | 0.042 | passed |
| PHI-unit-4 | vitest | shows rejection details and accepts a corrected application (Please attach your documents) | 0.113 | passed |
| USR-api-1 | IntegrationTests | AuthFlow_EnforcesEmailConfirmed_HttpOnlyCookieRefresh_Csrf_AndReuseRevocation | 1.854 | passed |
| USR-api-2 | IntegrationTests | ChangePassword_RevokesAllDeviceRefreshTokens_ClearsCookies_AndRequiresReLogin | 0.455 | passed |
| USR-api-3 | IntegrationTests | ProgrammeRegistration_And_VolunteerApproval_EndToEndWithEmailAndArchive | 1.297 | passed |
| USR-api-4 | IntegrationTests | QueryLifecycle_AuthOwnerAdmin_ResolvedAtSync_And_Email_EndToEnd | 0.918 | passed |
| USR-e2e-1 | playwright | Scenarios 8-9: Forgot Password Mailpit -> Reject Invalid Reset Token -> Reset Password & Re-login | 4.836 | passed |
| USR-e2e-2 | playwright | Regular member keeps their session on a profile outage and can join during session restore | 4.444 | passed |
| USR-unit-1 | vitest | translates donation and registration states in Vietnamese | 0.323 | passed |
| USR-unit-2 | vitest | keeps totals across pages and only opens receipts for successful donations | 0.310 | passed |
| USR-unit-3 | vitest | keeps unknown totals separate from real zeroes and retries the failed history request | 0.167 | passed |
| USR-unit-4 | vitest | never renders the previous account’s cached gifts or event details after an identity change | 0.228 | passed |
