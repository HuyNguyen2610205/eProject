# Kế hoạch 1.000 bài kiểm thử tự động cho 4 vai trò

Trạng thái đề xuất. Chưa triển khai bộ 1.000 bài, chưa chạy stress hoặc kiểm tra rò rỉ. Khi phát hiện lỗi, chỉ ghi nhận, lưu bằng chứng và tái hiện. Mọi sửa đổi mã ứng dụng, kịch bản kiểm thử hoặc cấu hình để xử lý lỗi cần được phê duyệt trước. Không tự cập nhật snapshot, bỏ qua bài lỗi hoặc điều chỉnh điều kiện đạt sau khi xem kết quả.

## 1. Phạm vi và cách đếm

Mục tiêu là 1.000 tình huống chức năng riêng biệt. Đo hiệu năng, stress, soak, memory leak và fault injection là các đợt độc lập ngoài con số này. Không tính lượt chạy lại, retry, số assertion, số worker hay lượt lặp trên cùng dữ liệu. Mỗi bài có một vai trò chính và một tầng chính. Kịch bản liên vai trò chỉ tính một lần.

| Mã dự kiến | Phạm vi | Unit/component | API/integration | E2E | Tổng |
|---|---|---:|---:|---:|---:|
| ADM-001–100 | Vòng đời chiến dịch, lịch sử, phân quyền, xử lý đồng thời | 35 | 45 | 20 | 100 |
| ADM-101–180 | Dashboard, giao dịch, biên lai, xuất CSV | 35 | 30 | 15 | 80 |
| ADM-181–250 | Thành viên, duyệt hồ sơ, NGO, chương trình, đối tác | 25 | 30 | 15 | 70 |
| ADM-251–320 | Help Desk, CMS, thư viện ảnh | 25 | 30 | 15 | 70 |
| PHI-001–060 | Hồ sơ chờ duyệt, từ chối, duyệt, nộp lại | 20 | 25 | 15 | 60 |
| PHI-061–140 | Đề xuất chiến dịch, quyền chủ sở hữu, gửi duyệt | 30 | 35 | 15 | 80 |
| PHI-141–200 | Báo cáo tác động, chứng nhận, lỗi tải, in | 30 | 20 | 10 | 60 |
| USR-001–090 | Xác minh, phiên, mật khẩu, hồ sơ | 35 | 35 | 20 | 90 |
| USR-091–180 | Quyên góp, cam kết, lịch sử, biên lai | 35 | 40 | 15 | 90 |
| USR-181–260 | Đăng ký chương trình, yêu cầu hỗ trợ, quyền A/B | 30 | 35 | 15 | 80 |
| GST-001–080 | Chiến dịch công khai, danh sách, tìm kiếm, ngôn ngữ | 40 | 25 | 15 | 80 |
| GST-081–160 | Thanh toán giả lập, tra cứu, bảo mật dữ liệu | 30 | 35 | 15 | 80 |
| GST-161–220 | Liên hệ, nội dung, điều hướng, mobile, chặn truy cập | 30 | 15 | 15 | 60 |
| **Tổng** | | **400** | **400** | **200** | **1.000** |

Đối chiếu [ma trận hiện có](AUTOMATION_COVERAGE.md) và danh sách thực tế từ Vitest, xUnit, Playwright. Lần ghi nhận trước có 90 frontend, 122 backend unit, 35 integration và 23 E2E. Nếu giữ được cả 270 bài sau rà soát thì cần bổ sung 188 unit/component, 365 API/integration và 177 E2E. Không mặc định mọi bài cũ đều độc lập.

Tạo danh mục có thể kiểm tra bằng máy trước khi chạy chính thức. Mỗi dòng gồm ID, vai trò, tầng, ưu tiên, đường dẫn test, điều kiện đầu vào, thao tác, kết quả mong đợi, tác động lên dữ liệu, cách dọn và nhóm tài nguyên dùng chung. Đối chiếu ID với danh sách runner phát hiện. Chặn công bố kết quả đầy đủ nếu trùng ID, thiếu bài, thiếu tiêu chí hoặc không có test thực thi tương ứng. Chỉ tách bộ dữ liệu nếu kiểm tra một quy tắc hoặc ranh giới khác.

## 2. Các ca cần ưu tiên

| Tình huống | Kết quả phải kiểm chứng |
|---|---|
| Tắt công bố ngay, sửa tên bản nháp | Khách không thấy bản nháp, thứ tự 37 và hai ngày trống được giữ nguyên |
| DRAFT, ACTIVE, PAUSED, COMPLETED, ARCHIVED | Chỉ ACTIVE nhận tiền. Khôi phục từ lưu trữ về COMPLETED. Không xóa chiến dịch có giao dịch |
| Tạm dừng đồng thời với thanh toán | Đồng bộ bằng điểm chờ ở integration, xác nhận thứ tự commit, số bản ghi, tổng tiền và email |
| 99, 100, 101 và 225 giao dịch thành công trong ngày | Kiểm tra ngày theo múi giờ và đối chiếu tổng độc lập. Riêng 225 × 3 USD phải đúng 675 USD, loại pending/failed |
| Help Desk 19, 20, 21, 24 yêu cầu và một yêu cầu ngoài bộ lọc | So tổng hộp thư với tổng khớp từ khóa, kiểm tra trang cuối và tìm yêu cầu cũ |
| NGO ngừng hoạt động, tìm NGO và đối tác ở trang cuối | Đếm đúng chương trình hợp lệ, tìm đúng bản ghi ngoài trang đầu |
| Tài khoản A/B, hồ sơ chờ hoặc bị từ chối | Chặn truy cập trái quyền, không trả dữ liệu của người khác, không cấp chứng nhận sai |
| Gửi hai lần, mất mạng, 401, 403, 429, 503, retry | Kiểm tra giao dịch duy nhất, thông báo đúng lỗi và khả năng phục hồi |

Ưu tiên tính toàn vẹn tiền, quyền truy cập và dữ liệu cá nhân trước. Sau đó kiểm tra chức năng chính, lỗi hồi quy, dữ liệu biên, bàn phím, mobile và hai ngôn ngữ. Với trang có phân trang, so toàn bộ ID sau khi ghép các trang với bộ dữ liệu chuẩn để phát hiện trùng hoặc thiếu.

## 3. Môi trường và tài nguyên

Máy khảo sát có 12 CPU logic, khoảng 15,2 GiB RAM và khoảng 8,9 GiB khả dụng tại thời điểm kiểm tra. Docker có khoảng 5,8 GiB. Đo lại trước mỗi đợt. Runner hiện dùng Playwright 1 worker và dọn container cuối lượt. Lệnh hiện tại trong [runbook](AUTOMATION_TEST_RUNBOOK.md) chỉ chạy suite hiện có.

1. Dùng một bộ SQL Server, Redis, RabbitMQ, Mailpit và các service riêng theo run ID. Dùng MockCard, không gửi thư hoặc thanh toán thật. Không sao chép dữ liệu production. Trước khi ghi, kiểm tra địa chỉ, cổng, định danh container và dấu nhận diện database do chính lượt chạy tạo. Sai hoặc thiếu thì dừng và xuất báo cáo môi trường. Không chuyển sang kết nối mặc định.
2. Gắn dữ liệu với run ID, worker ID và case ID. Tách tài khoản, phiên, email, mã giao dịch và khóa chống gửi trùng. Guest có browser context mới. Các ca sửa CMS dùng chung, thay đổi cấu hình, kiểm tra tổng toàn hệ thống hoặc cần trạng thái trống phải chạy lần lượt trên dữ liệu chuẩn được khôi phục riêng. Không khởi chạy nhiều runner dùng cùng cổng.
3. Chạy lần lượt từng tầng để tránh nhân số tiến trình. Bắt đầu với **2 worker tổng cộng** cho nhóm độc lập, giới hạn cả worker nội bộ của Vitest, xUnit và Playwright. Chạy thử 40 ca đại diện trong danh mục, gồm 10 ca mỗi role. Không cộng lượt thử vào 1.000 kết quả chính thức.
4. Theo dõi từ trước khi dựng dịch vụ đến sau cleanup. Mỗi 5 giây ghi thời gian UTC, lượt, tầng, worker, ID đang chạy, CPU và RAM khả dụng toàn máy, CPU và bộ nhớ riêng của tiến trình, RAM/CPU từng container, số tiến trình Chromium và dung lượng đĩa. Ghi thêm tại đầu và cuối từng bài. Tách số liệu máy chủ và Docker để tránh cộng RAM hai lần.
5. Ngưỡng ban đầu để điều phối, không phải tiêu chuẩn hiệu năng của ứng dụng. Sau ít nhất 2 phút ổn định, chỉ tăng 2 → 3 → 4 giữa các lô nếu CPU trung bình dưới 65%, RAM máy còn trên 4 GiB, Docker dùng dưới 70% và không có timeout hoặc tranh chấp. Ưu tiên giữ 2 worker cho E2E nếu chưa đủ dữ liệu.
6. Nếu CPU trên 85% trong 60 giây, RAM còn dưới 2,5 GiB hoặc Docker dùng trên 85% trong 30 giây, ngừng cấp bài mới và giảm một worker ở lô tiếp. Nếu RAM còn dưới 1,5 GiB, Docker vượt 95%, xảy ra OOM hoặc mất giám sát, tạm dừng, lưu bằng chứng và thu dọn. Đánh dấu bài bị gián đoạn, không coi là đạt. Không thay đổi cấu hình máy hoặc dừng dịch vụ của người dùng.

## 4. Trình tự và dọn tài nguyên

- Dự kiến chạy chính thức theo 20 lô logic, mỗi lô tối đa 50 ID, gồm 8 lô unit/component, 8 lô integration và 4 lô E2E. Ghi thời gian thật của lượt thử để dự kiến thời lượng từng tầng. Giữ một môi trường tạm cho các lô tương thích. Dựng riêng Testcontainers nếu fixture integration yêu cầu, sau khi giải phóng môi trường trước đó.
- Mỗi bài dùng teardown trong finally hoặc fixture tương đương, kể cả khi timeout. Đóng page/context, API client, stream, kết nối DB, hủy timer, listener và mock. Hoàn tất hoặc hủy tác vụ nền, dọn file tạm, email, cache và dữ liệu đúng phạm vi bài. Với luồng qua nhiều service, chờ xử lý outbox rồi xóa theo ID, không dựa vào rollback một transaction. Giữ dữ liệu chuẩn chỉ đọc và tiến trình dùng chung đến cuối lô.
- Kiểm tra tài nguyên còn mở và dữ liệu thừa sau mỗi bài. Nếu dọn thất bại, cô lập worker, ghi lỗi cleanup rồi phục hồi môi trường trước khi cấp thêm bài. Sau mỗi lô, đóng worker, so CPU/RAM với đường cơ sở và ghi báo cáo. Cuối lượt chỉ gỡ tiến trình và container do runner tạo, kiểm tra lại cổng và tài nguyên còn sót.
- Nếu lỗi có thể ảnh hưởng các bài sau, dừng nhóm liên quan. Tiếp tục nhóm độc lập khi môi trường còn an toàn. Lưu kết quả đầu tiên, có thể tái hiện riêng trên dữ liệu sạch. Không ghi đè lỗi ban đầu bằng kết quả chạy lại.

### 4.1. Một lệnh điều phối 1.000 bài

**Thiết kế chờ phê duyệt.** Lệnh dự kiến tại thư mục gốc là `node scripts/automation.mjs`. Chưa có lệnh này. Sau khi được duyệt triển khai và chạy đủ phạm vi, một lần gọi sẽ kiểm tra đầu vào, dựng môi trường test, chạy lần lượt 20 lô, thu dọn và xuất báo cáo. Không cần khởi động từng service hay xác nhận giữa các lô an toàn đã được duyệt. Không tự sửa mã, test, snapshot hoặc cấu hình.

Theo [kết quả lô bổ sung đầu tiên](AUTOMATION_BATCH01.md), hiện có 320 ID ứng viên, còn thiếu 680 nếu giữ được toàn bộ. Lô bổ sung 50 bài và [Pilot 40](PILOT_GIVEAID_40.md) là bằng chứng chuẩn bị, không tính thêm vào lượt chính thức. Với danh mục hiện tại, lệnh đầy đủ phải báo thiếu ngay trước khi dựng môi trường. Không tự sinh bài, lặp ID hay lấy kết quả cũ để bù.

| Thứ tự lô chính thức | Hàng đợi | Số ID | Điều kiện cấp việc |
|---|---|---:|---|
| 01–08 | Unit/component | 8 × 50 = 400 | Vitest và xUnit dùng chung ngân sách worker |
| 09–16 | API/integration | 8 × 50 = 400 | Đã dọn tầng trước, kiểm tra fixture và đích Testcontainers |
| 17–20 | E2E | 4 × 50 = 200 | Đã giải phóng hạ tầng integration, kiểm tra cổng, seed và MockCard |

**Tạo hàng đợi.** Một tiến trình Node điều phối trên máy hiện tại, dùng hàng đợi trong bộ nhớ dựng lại được từ manifest và nhật ký ở mục 12. Không cần thêm broker. Khóa theo workspace để hai lần gọi không tranh cổng hoặc nhân đôi tải. Bật giám sát trước build. Đối chiếu danh mục với test được phát hiện, kiểm tra đủ 1.000 ID duy nhất, đúng ma trận mục 1, điều kiện phụ thuộc không tạo vòng và mỗi ID có đúng một bài thực thi. Sắp theo tầng, thứ tự phụ thuộc, ưu tiên rồi ID. Cố định 20 lô trước khi cấp việc, không đổi thành viên khi thay số worker hay có bài lỗi.

**Worker Pool.** Chỉ mở một lô tại một thời điểm. Mỗi worker rảnh nhận một ID đủ điều kiện, ghi nhận quyền xử lý theo run ID, worker và attempt trước khi chạy. Khi tài nguyên đang bị khóa, lấy bài độc lập tiếp theo. Với runner gom nhiều ID trong một tiến trình, giới hạn song song nội bộ bằng số chỗ đã cấp, kiểm tra danh sách thực chạy và nhận sự kiện từng bài. Không tạo hai tiến trình mỗi tiến trình lại mở hai worker khi ngân sách là hai. Các bài cần độc quyền phải chờ các bài xung đột dọn xong. Fixture chung chưa tách dữ liệu an toàn chỉ dùng một worker. Nếu không còn bài chạy được và không còn tác vụ đang xử lý, ghi Blocked kèm phụ thuộc thiếu thay vì chờ vô hạn.

**Chuyển lô.** Luôn thực hiện cleanup mục 4 theo timeout mục 8.1, kể cả khi lỗi, hủy hoặc mất worker. Tiến trình điều phối thu hồi tài nguyên thuộc worker chết theo nhãn của lượt, xác minh xong mới mở khóa. Kết thúc lô khi đủ 50 ID đã được đối chiếu, kể cả Fail hoặc Blocked, không còn việc đang chạy, đã dọn và ghi checkpoint cùng báo cáo. Lô bị tạm dừng vẫn giữ nguyên phần chưa chạy. Chỉ chuyển tầng sau khi xác nhận tài nguyên tầng trước đã giải phóng và điều kiện mục 13.3 đạt. Không chạy chồng integration với E2E. Mutation, smoke bổ sung, tải, stress, soak, memory và fault nằm ngoài lệnh này.

### 4.2. Điều chỉnh tải và tự tạm dừng

Khởi tạo **2 worker tổng**, giới hạn 1–4 khi chạy, tạm dừng thì không cấp việc. Lấy mẫu mỗi 5 giây theo mục 3. Dùng tỷ lệ bộ nhớ container trên hạn mức Docker, không cộng lại vào RAM máy. Quyết định theo thứ tự ưu tiên từ trên xuống.

| Tín hiệu | Quyết định |
|---|---|
| OOM, RAM trống dưới 1,5 GiB, Docker trên 95%, đĩa trống dưới 5 GiB, monitor chết hoặc không có mẫu mới trong 30 giây | Ngừng cấp việc ngay, hủy có kiểm soát trong hạn an toàn, lưu checkpoint và báo cáo một phần, dọn tài nguyên của lượt. Yêu cầu resume sau khi xử lý nguyên nhân và kiểm tra lại môi trường |
| CPU trên 85% liên tục 60 giây, RAM trống dưới 2,5 GiB hoặc Docker trên 85% liên tục 30 giây | Tự tạm dừng cấp bài, cho bài đang chạy kết thúc trong hạn, giảm một worker đến tối thiểu 1. Vẫn giám sát và ưu tiên điều kiện dừng khẩn cấp |
| Sau tạm dừng do tải, CPU dưới 75%, RAM trống trên 3 GiB và Docker dưới 80% liên tục 60 giây | Nếu giám sát, cô lập và cleanup đều đạt, tự tiếp tục với mức đã giảm. Nếu không hồi phục trong 5 phút hoặc hết ngân sách lô trước đó, lưu tiến độ và thoát ở trạng thái tạm dừng |
| Cuối lô, cùng tầng và mức song song ổn định ít nhất 120 giây hoạt động, CPU trung bình dưới 65%, RAM trống luôn trên 4 GiB, Docker luôn dưới 70%, không timeout, lỗi cleanup hoặc tranh chấp | Tăng tối đa một worker cho lô kế tiếp nếu có đủ bài độc lập và fixture cho phép. Không dùng thời gian nghỉ để chứng minh khả năng tăng tải |
| Còn lại | Giữ mức hiện tại. Khi đổi tầng, đặt lại cửa sổ đo và bắt đầu tối đa 2 worker, giữ mức thấp hơn nếu vừa giảm tải |

Ghi lại mẫu đo, lý do, mức trước và sau mỗi lần điều chỉnh. Không tăng chỉ vì một lô ngắn chạy nhanh. Duy trì giới hạn thời gian mục 8.1, lưu thời gian đã dùng qua resume, không tự làm mới hạn lô đã hết.

### 4.3. Xử lý lỗi, tiếp tục và báo cáo một lệnh

- **Lỗi nghiệp vụ.** Ghi Fail và bằng chứng đầu tiên, phân loại theo mục 13.1. Nếu chưa xác định nguồn thì ghi rõ, không tự kết luận là bug ứng dụng. Chặn các ID phụ thuộc bị ảnh hưởng, tiếp tục ID độc lập theo mục 13.2. Không thử lại để đổi Fail thành Pass. Lỗi mất cô lập, nguy cơ thanh toán thật hoặc dữ liệu không còn đáng tin có quyền dừng theo mục 13.2.
- **Resume.** Sau gián đoạn, dùng cùng lệnh với `--resume=<run-id>`. Một lần gọi mới không âm thầm nối lượt cũ. Kiểm tra khóa, dấu vân tay, tài nguyên còn sót và tính toàn vẹn của checkpoint theo mục 12. Dựng lại hàng đợi từ nhật ký nếu bản tổng hợp hỏng. Giữ nguyên cả Pass và Fail đã xác thực, chỉ cấp lại phần chưa chạy hoặc gián đoạn an toàn. Mất liên lạc với worker chưa chứng minh được nó đã dừng thì chưa giao lại ID. Giao dịch chưa rõ kết quả phải đối soát trước. Nếu không đủ bằng chứng, cô lập và ghi Blocked. Checkpoint theo file của lô 01 chưa đủ cho trường hợp này.
- **Tiến độ.** In run ID và đường dẫn báo cáo từ lúc bắt đầu. Cập nhật terminal và JSON sau từng bài, HTML sau mỗi lô và khi thoát. Hiển thị lô đang chạy trên 20, tầng, số worker, số ID đã chạy xong trên 1.000, Pass, Fail, Blocked, gián đoạn, bỏ qua, đang chạy và còn chờ. Đếm theo ID duy nhất, tách số attempt. Không đưa Blocked vào số bài đã thực thi. Tách thời gian dựng, chạy, chờ, dọn và tổng thời gian thực. Ước tính còn lại theo mục 8 khi đủ mẫu.
- **Kết quả.** Bổ sung vào bộ báo cáo mục 14 lịch sử thay đổi worker, thời điểm dừng và resume, CPU trung bình và đỉnh, RAM trống thấp nhất, mức Docker cao nhất, đĩa trống thấp nhất và danh sách lỗi theo nguồn, mức độ, ID liên quan và bằng chứng đã che dữ liệu. Đối chiếu tổng trạng thái với manifest trước khi công bố. Mã thoát dự kiến là `0` khi đủ 1.000 bài đạt hợp lệ, `1` khi đã chạy hết hàng đợi nhưng còn lỗi hoặc thiếu kết quả hợp lệ, `2` khi bị chặn trước chạy, tạm dừng hoặc gián đoạn. Mã `0` chỉ áp dụng cho lượt chức năng, nghiệm thu toàn dự án vẫn theo mục 13.3.

**Điều kiện duyệt sử dụng sau triển khai.** Diễn tập trên dữ liệu giả các tình huống thiếu ID, trùng ID, một bài Fail còn bài độc lập, tăng và giảm tải bằng mẫu đo mô phỏng, mất worker, mất giám sát, checkpoint hỏng và giao dịch chưa rõ kết quả. Đối chiếu sau resume không mất hay đếm trùng ID, không lặp giao dịch, không vượt ngân sách worker, không chồng tầng nặng, không còn tài nguyên mồ côi. Các diễn tập này không tính vào 1.000 bài.

## 5. Khả năng triển khai và giới hạn của bằng chứng

Tài liệu này chờ phê duyệt. Các ngưỡng dưới đây là đề xuất nghiệm thu cho môi trường local, chưa phải số đo hay cam kết production. Chỉ rà soát tĩnh và đọc thông tin máy. Chưa chạy Pilot, chưa đo coverage, chưa thử gián đoạn hoặc tải. Khi được phê duyệt, chốt phiên bản kế hoạch, ngưỡng và danh mục trước khi đo chính thức.

| Căn cứ trong project | Có thể tận dụng | Khoảng trống và cách xử lý dự kiến |
|---|---|---|
| [Runner PowerShell](../scripts/run-isolated-e2e.ps1) | Build Release, Vite preview, cổng riêng, SQL giới hạn 3 GiB với bộ nhớ SQL 2.048 MiB, RabbitMQ, Redis, Mailpit, thu dọn cuối lượt | Dùng cổng cố định, 1–3 lượt chia sẻ hạ tầng. Chưa có phân lô, giám sát liên tục, checkpoint bền vững hoặc dọn từng ca ở mọi tầng. Cần thiết kế các phần này trước khi mở rộng |
| [Playwright](../frontend/playwright.config.ts), [reporter](../frontend/e2e/quality-reporter.ts), [seed](../frontend/e2e/seed.ts) | Chromium, HTML/JUnit/JSON, trace khi lỗi, tài khoản theo lượt | Reporter ghi cuối lượt, tài khoản dùng chung, có thao tác CMS thay đổi dữ liệu toàn cục. Giữ 1 worker cho nhóm dùng chung, tách seed và đường dẫn artifact trước khi chạy song song |
| [Fixture tích hợp](../backend/Tests/GiveAid.IntegrationTests/Fixtures/GiveAidPlatformFixture.cs) | .NET 10, xUnit, Testcontainers, collection dùng chung | Biến GIVEAID_IT_* có thể trỏ ra ngoài container. Kiểm tra đích trước khởi tạo, từ chối đích không thuộc lượt. Không nhân bản bộ SQL cho mỗi worker |
| [Gateway](../backend/Gateway/ApiGateway/Program.cs), Identity, Donation, Content, Notification | YARP, JWT/cookie, EF outbox, RabbitMQ, inbox, Redis, SMTP giả lập | /health không chứng minh mọi phụ thuộc hoạt động. Cần kiểm tra đọc/ghi nghiệp vụ, hàng đợi và email. Môi trường HTTP Development không chứng minh chính sách HTTPS |
| [CI](../.github/workflows/ci.yml), [Vitest](../frontend/vitest.config.ts) | Coverlet ở hai project test .NET, CI lấy coverage unit, Vitest chạy component | Chưa có báo cáo ba chỉ số toàn diện, bộ phát tải, thu heap và resume đồng bộ. Giới hạn CI integration 10 phút, E2E 20 phút. Dự kiến tách job dài sau phê duyệt, không ghép soak vào job hiện tại |

Máy có khoảng 33,5 GiB đĩa C trống lúc rà soát. Đo lại trước lượt, dự báo dung lượng bằng số byte artifact mỗi lô Pilot cộng ngân sách snapshot. Chừa ít nhất 5 GiB, dừng thu tải nếu xuống dưới mức này. Không cộng RAM Docker lần nữa vào tổng RAM host. Không có cơ sở để đảm bảo 4 worker, 16 người dùng ảo hay 1.000 tình huống độc lập trước Pilot.

**Thứ tự tối giản.** Ưu tiên manifest, bộ lọc ID của runner sẵn có, nhật ký cục bộ, đo tài nguyên và teardown. Dùng báo cáo hiện có làm bằng chứng khi hợp lệ. Không cần thêm dịch vụ điều phối hoặc dashboard riêng. Chỉ mở rộng ca khi rủi ro, biên dữ liệu hoặc kết quả cần kiểm chứng khác biệt. Các con số phân bổ là mục tiêu lập kế hoạch. Chọn tầng thấp nhất chứng minh được hành vi, chỉ bổ sung E2E khi cần kiểm tra tương tác xuyên tầng. Lô 50 là giới hạn trên, không phải chỉ tiêu phải lấp đầy.

## 6. Kiểm tra bảo mật theo vai trò

Mỗi yêu cầu bảo mật gắn với ID ở mục 1. Gắn nhãn bổ sung cho ca đã có. Đối chiếu từng thao tác với quyền công bố trong controller, chính sách Gateway và yêu cầu nghiệp vụ. Ghi cả kết quả cho phép và từ chối, dữ liệu trả về, biến động DB, outbox và audit. Dùng tài khoản, đối tượng A/B và phiên hết hạn đã tạo riêng trong môi trường thử nghiệm.

| Chủ thể | Kiểm tra cần có | Bằng chứng đạt |
|---|---|---|
| Khách | Danh sách và chi tiết chiến dịch, tracking thiếu/sai token, nội dung chưa công bố, API quản trị, dữ liệu ẩn danh | Không thấy bản nháp/lưu trữ, không lộ PII hoặc sự tồn tại của giao dịch riêng, không có thay đổi trái phép |
| User thường | Phạm vi hồ sơ, giao dịch, đăng ký và Help Desk của A/B. Đăng xuất, đổi mật khẩu, thu hồi phiên, quyền tự cập nhật hồ sơ | Chỉ đọc/sửa dữ liệu được phép, không tự nâng quyền, refresh đã thu hồi không tạo phiên mới, thanh toán lặp không nhân giao dịch |
| Nhà từ thiện | Trước và sau duyệt, bị từ chối, phiên cũ sau đổi quyền, đề xuất của chủ sở hữu khác, báo cáo tác động và chứng nhận | Không tự phê duyệt, không truy cập chéo, chỉ xem hoặc in chứng nhận đủ điều kiện, không lộ dữ liệu nhà tài trợ ngoài phạm vi |
| Admin | Duyệt hồ sơ, quản lý quyền, chuyển trạng thái, xóa, biên lai, CSV, CMS, lịch sử thay đổi | Thao tác đặc quyền xác thực phía API, không bỏ qua điều kiện vòng đời, xuất đúng trường và phạm vi, lịch sử ghi đúng chủ thể và kết quả |

- Kiểm tra giao diện và API riêng. Với API bảo vệ, xác nhận 401 khi chưa xác thực, 403 khi thiếu quyền hoặc 404 khi hợp đồng yêu cầu che tài nguyên. Không chấp nhận chuyển trang UI như bằng chứng duy nhất.
- Kiểm tra vòng đời refresh cookie HttpOnly, CSRF cho thao tác dùng cookie, chính sách origin, giới hạn phiên và dữ liệu nhạy cảm trong bộ nhớ trình duyệt, URL, cache, log, email, báo cáo. Với liên kết xác minh và tracking, kiểm tra đúng mục đích và phạm vi token. Không lưu bí mật trong bằng chứng. Đánh dấu Secure và chính sách HTTPS chưa xác minh cho đến khi có môi trường TLS thử nghiệm riêng.
- Kiểm tra mã hóa đầu ra khi hiển thị dữ liệu do người dùng nhập, kiểm soát trường được phép sửa, an toàn xuất CSV, phân quyền liên dịch vụ và tính nhất quán khi bị từ chối. Dùng dữ liệu vô hại và đối chiếu chính sách. Kiểm thử giới hạn với chính sách mặc định riêng, xác nhận 429, Retry-After và phục hồi sau cửa sổ. Không suy từ profile E2E đã nâng hạn mức.
- Bắt buộc mọi kiểm tra bảo mật ưu tiên cao đều đạt, không có rò rỉ hoặc ghi trái phép. Nếu thiếu môi trường kiểm chứng, ghi Blocked và giới hạn kết luận tương ứng.

## 7. Coverage và chất lượng kiểm tra

| Phạm vi đo riêng | Line | Branch | Function |
|---|---:|---:|---:|
| Frontend ứng dụng | ≥ 85% | ≥ 75% | ≥ 85% |
| Backend theo từng service, Gateway và thư viện nghiệp vụ chung | ≥ 85% | ≥ 75% | ≥ 85% |
| Logic phân quyền, xác thực, thanh toán, vòng đời chiến dịch và chống xử lý trùng | ≥ 90% | ≥ 85% | ≥ 90% |

Line đo dòng thực thi được chạm, Branch đo nhánh quyết định đã đi qua, Function đo hàm hoặc phương thức được gọi ít nhất một lần. Chia số đã chạm cho tổng điểm đo tương ứng trong phạm vi, gồm cả file chưa được nạp. Phần quan trọng phải đạt cả ngưỡng riêng và ngưỡng tổng. Không lấy trung bình phần trăm giữa các tầng. Không thay coverage bằng tỷ lệ test đạt.

- Frontend cần provider coverage tương thích Vitest sau phê duyệt. Backend dự kiến hợp nhất điểm đo unit và integration trên cùng build bằng Coverlet. Dùng dữ liệu có định danh method cho Function, xác minh hỗ trợ trước khi áp ngưỡng. Không cộng tỷ lệ hoặc tính hai lần method async do compiler sinh. E2E chỉ đóng góp khi có đo tương thích, mặc định báo cáo riêng.
- Chốt phạm vi file trước Pilot. Loại test, mã sinh tự động, thư viện bên thứ ba và khai báo thuần kiểu, ghi rõ danh sách và lý do. Không tự loại file khó đạt. Thiếu báo cáo, mẫu số bất thường hoặc thiếu metric là chưa xác minh. Phạm vi thực sự không có nhánh ghi N/A kèm bằng chứng.
- Đo nền và công bố chênh lệch sau Pilot. Chỉ xét đạt ngưỡng trên toàn bộ suite tương ứng. Mỗi nhánh nghiệp vụ trọng yếu cần assertion kiểm tra kết quả và tác động phụ. Đo hiệu năng ở lượt riêng không bật instrumentation coverage.

### 7.1. Mutation Testing có chọn lọc

Mục tiêu là phát hiện quy tắc chưa được assertion bảo vệ dù dòng lệnh đã chạy. Chỉ sau phê duyệt mới đánh giá công cụ phù hợp .NET 10, chẳng hạn Stryker.NET, trên bản sao tạm. Không ghi biến thể vào thư mục nguồn chính. Chạy khi bộ unit liên quan đạt ổn định trên mã gốc, 1 worker, từng module, không chạy cùng các đợt đo hiệu năng. Không cần thêm công cụ frontend ở giai đoạn này.

| Ưu tiên | Quy tắc cần được test phát hiện khi thay đổi |
|---|---|
| Donation | Số tiền hợp lệ, trạng thái tính vào tổng, chống ghi trùng |
| Identity | Điều kiện xác minh, hạn phiên và thu hồi refresh token |
| Phân quyền | Kiểm tra vai trò và chủ sở hữu trong logic ứng dụng |
| Vòng đời chiến dịch | Cạnh chuyển hợp lệ, điều kiện nhận tiền, khôi phục và xóa |

Chọn một nhóm hàm thuần hoặc service có unit test ổn định cho mỗi vùng. Với quy tắc chỉ tồn tại trong middleware hoặc cấu hình, giữ kiểm tra integration hiện có. Không đưa cả hệ thống vào mỗi biến thể. Thử một module trước, giới hạn 15 phút/module và tối đa 60 phút cho bốn vùng. Nếu công cụ không tương thích hoặc vượt ngân sách, ghi phạm vi chưa đo.

Báo số biến thể bị test phát hiện, sống sót, không có test chạm tới, tương đương đã được rà soát, không biên dịch và timeout/lỗi công cụ. Điểm cho nhóm đã phân loại = phát hiện / (phát hiện + sống sót không tương đương + không được chạm tới). Ghi cả mẫu số và phạm vi. Không tính timeout là phát hiện. Không kết luận đủ khi mẫu số bằng 0 hoặc còn kết quả chưa phân loại. Đề xuất ≥ 80% mỗi vùng đã chọn và không còn biến thể làm sai quyền, tiền hoặc trạng thái nhận tiền mà test bỏ sót. Đây là tiêu chí chất lượng test, không tự suy ra lỗi ứng dụng. Mọi biến thể và lượt chạy lại đều nằm ngoài 1.000 ID.

### 7.2. Cross-browser Smoke Testing

Giữ Chromium cho bộ E2E chính. Chọn lại 4 ID E2E hiện có, mỗi vai trò một luồng ổn định. Ưu tiên khách gửi liên hệ, user đăng nhập và khôi phục phiên, nhà từ thiện xem chứng nhận, admin tìm và lọc chiến dịch. Nếu luồng nằm trong một bài dài, tái sử dụng nguyên bài phù hợp và tính theo ID gốc. Chốt danh sách trước đo, không tạo bản sao cho từng trình duyệt.

Chạy tuần tự Chromium, Firefox, WebKit trên cùng build và dữ liệu tương đương, 1 worker và context mới mỗi ca. Đóng trình duyệt trước khi chuyển engine. Tận dụng kết quả Chromium nếu cùng build, profile và ID. Ma trận có 12 ô, tối đa 8 lượt bổ sung khi tái sử dụng Chromium. Báo phiên bản, thời gian, bước lỗi và bằng chứng theo engine. Yêu cầu 12/12 ô đạt ngay để xác nhận phạm vi ba engine. Thiếu binary là Blocked của engine đó. WebKit không xác nhận thiết bị Safari thật. Cấu hình hiện chỉ có Chromium nên cần duyệt bổ sung trước khi thực hiện.

## 8. Pilot và ước tính thời gian

Chọn 40 ca gồm 4 unit/component, 4 API/integration và 2 E2E cho mỗi vai trò. Bao gồm thao tác nhanh, luồng email chậm, dữ liệu lớn, lỗi có kiểm soát và nhóm chạy tuần tự. Đo build, khởi động, seed, thời gian chờ, chạy, dọn, ghi báo cáo và bộ nhớ đỉnh riêng. Thử dừng giữa lô, khôi phục và đối soát kết quả. Chỉ tăng worker nếu đạt mục 3. Nếu mẫu quá ngắn để đánh giá ổn định, giữ nguyên số worker.

Ước tính bằng thời gian thực trên đồng hồ của từng nhóm cùng tầng và mức song song. Với nhóm g, lấy số ca kế hoạch nhân thời gian chạy Pilot của nhóm rồi chia cho số ca Pilot đã hoàn tất của nhóm. Không chia thêm cho worker. Tách nhóm tuần tự và nhóm song song, không gộp thời gian dựng dịch vụ vào từng ca. Nếu nhóm chưa có mẫu, bổ sung phép đo trước khi dự báo.

| Khoản | Cách dự toán |
|---|---|
| 1.000 bài | Tổng dự báo từng nhóm + thời gian build, dựng và seed theo số lần thực tế + chi phí thực tế của các lần chuyển lô (19 nếu chạy liền 20 lô) + cleanup cuối lượt |
| Khoảng thời gian | Báo mức điển hình và mức chậm từ các lượt Pilot so sánh được. Nếu chỉ có một lượt, ghi dự báo sơ bộ, thêm 25% dự phòng điều phối và tránh gọi đó là khoảng tin cậy |
| Đợt riêng | Cộng phần smoke chưa chạy, mutation theo phạm vi chọn, thời gian baseline hiệu năng, stress, soak 60–120 phút, memory, fault, phục hồi và báo cáo từng đợt. Không chạy chồng lên nhau. Thời gian viết test mới và chờ phê duyệt tách khỏi thời gian máy chạy |
| Hiệu chỉnh | Sau hai lô đầu mỗi tầng, nếu lệch trên 20% so với dự báo, cập nhật thời gian còn lại theo tốc độ thực tế và lưu cả hai phiên bản |

Khi tính thời gian còn lại cho mục 4.3, tham khảo [Pilot 40](PILOT_GIVEAID_40.md) và [lô 50 frontend](AUTOMATION_BATCH01.md) theo đúng tầng và mức song song. Ba lượt Chromium lịch sử 23 bài mất 1,8–1,9 phút mỗi lượt. Nếu giữ nguyên cơ cấu và tốc độ 1 worker, riêng 200 E2E khoảng 16–17 phút, chưa tính build, seed, dọn và tăng độ phức tạp. Đây chỉ là tham chiếu cho giới hạn CI 20 phút. Không suy ra thời gian 1.000 bài từ 23 E2E.

### 8.1. Giới hạn thời gian ban đầu

| Phạm vi | Giới hạn đề xuất |
|---|---|
| Build và chuẩn bị | 10 phút mỗi bản build. Ghi riêng thời gian tải image, dependency và browser lần đầu |
| Dựng môi trường sau build | 6 phút tổng gồm container, migration, seed và preflight. Mỗi service tối đa 120 giây trong ngân sách chung |
| Một bài | Unit/component 10 giây, integration 90 giây hoặc 180 giây cho ca có email/retry được gắn nhãn trước, E2E 60 giây hoặc 120 giây cho luồng nhiều bước. Giữ hạn ngắn hơn đang có nếu đủ |
| Một lô tối đa 50 ID | Unit/component 5 phút, integration 20 phút, E2E 20 phút. Tính từ lúc cấp bài đầu đến hết teardown từng bài. Lô Pilot nhỏ áp dụng trần theo tầng |
| Cleanup | 15 giây mỗi ca, 60 giây cuối lô, 3 phút cuối môi trường. Luôn dành ngân sách thu dọn riêng khi hết giờ chạy |
| Đợt đo độc lập | Theo thời lượng đã chốt từng đợt cộng warm-up, thời gian nghỉ và phục hồi. Không dùng trần lô chức năng cho soak, stress hoặc phân tích heap |

Sau Pilot, đối chiếu thời gian thực của từng loại với trần. Với mẫu nhỏ dùng thời gian dài nhất hợp lệ cộng 50% dự phòng, khi đủ mẫu tham khảo p95 và ca chậm nhất. Xem riêng ca khởi động lạnh, thời gian chờ email và cleanup. Trần lô dựa trên dự báo thời gian thực của lô cộng 25%. Chốt trước lượt chính thức, không tăng tự động sau lỗi. Nếu vượt giới hạn CI kể cả build và cleanup, giảm kích thước lô hoặc tách job sau phê duyệt. Không nhân số worker để bù thời gian.

Timeout từng bài phải hủy thao tác, lưu bằng chứng và thu dọn. Khi hết hạn lô, ngừng cấp việc mới, đánh dấu ID chưa chạy, ghi checkpoint. Hết hạn khởi động thì không gửi tải. Cleanup quá hạn thì cô lập môi trường đó và xác minh tài nguyên trước khi tái sử dụng. Với xUnit hoặc tiến trình ngoài không hỗ trợ hủy an toàn từng ca, dùng giới hạn tiến trình riêng cho nhóm có nguy cơ treo. Các ngưỡng này là thiết kế dự kiến, runner hiện còn chờ Playwright không giới hạn bằng WaitForExit.

## 9. Hiệu năng, stress và soak

Chạy từng đợt trên môi trường tạm sạch. Ghi phiên bản build, dung lượng dữ liệu, thời gian nghĩ giữa các thao tác, lưu lượng gửi và thực nhận, mã phản hồi, lỗi, timeout, CPU/RAM và độ trễ theo từng nhóm API. Đo qua Gateway từ lúc gửi tới lúc đọc xong phản hồi. Đo riêng thời gian email tới Mailpit. Không đưa warm-up hay lỗi từ chối có chủ đích vào chỉ số luồng hợp lệ. Vẫn báo cáo riêng tất cả lỗi và lượt retry.

**Baseline** dùng 2 người dùng ảo, tối đa 2 worker. Làm nóng 2 phút, đo 15 phút ở tổng 1,5 yêu cầu/giây, phân bố đều theo thời gian. Mục tiêu 1.350 yêu cầu gồm 945 đọc công khai (70%), 270 đọc đã xác thực (20%) và 135 ghi hợp lệ (10%). Trong 135 lượt ghi, lên lịch ít nhất 25 giao dịch MockCard có email dự kiến. Đối soát từng thư qua ID, không tính thư từ seed. Chọn route ghi phù hợp ngân sách, không dồn toàn bộ vào Help Desk. Kiểm tra profile thực tế trước khi chạy. 90 yêu cầu/phút dưới mức chung 120 nhưng từng route có hạn mức riêng. Tách đăng nhập, tracking và ca thử 429 khỏi mẫu tải chuẩn, vẫn ghi lưu lượng nền.

Cần ít nhất 100 phản hồi thành công mỗi nhóm để tính p95 và 500 phản hồi thành công toàn đợt để tính p99 tổng. Tính phân vị theo thứ hạng làm tròn lên trên mẫu đã sắp xếp. Ghi số mẫu thực và lỗi riêng. Với đủ 1.350 lượt gửi, tối đa 13 lỗi ngoài dự kiến, trong đó tối đa 6 lỗi 5xx, và cần ít nhất 1.283 phản hồi thành công trong 900 giây để đạt riêng tiêu chí thông lượng. Tất cả điều kiện phải cùng đạt. Nếu số gửi khác dự kiến, tính tỷ lệ theo số gửi thực, thông lượng theo toàn bộ thời gian đo. Không kéo dài để xóa vi phạm. Thiếu mẫu vì hệ thống chậm vẫn ghi Fail chỉ số đã vi phạm và chưa đủ dữ liệu cho phân vị còn thiếu. Nếu máy phát tải không theo kịp, đánh dấu phép đo bị ảnh hưởng và đo lại riêng sau khi xử lý.

| Chỉ số ở tải chuẩn | Đạt khi |
|---|---|
| p95 đọc công khai / đọc đã xác thực / ghi | Lần lượt ≤ 500 ms / 800 ms / 1.500 ms |
| p99 tổng | ≤ 3.000 ms |
| Thông lượng hoàn tất thành công | ≥ 95% mục tiêu, tương đương ≥ 1,425 yêu cầu/giây |
| Lỗi ngoài dự kiến trên số lần gửi | ≤ 1% tổng, trong đó 5xx ≤ 0,5%, không timeout và không 429 ngoài dự kiến |
| Email nghiệp vụ | p95 ≤ 30 giây trên ít nhất 20 thư nhận được. Chờ tối đa 5 phút sau cửa sổ đo để đối soát đủ mọi thư dự kiến, không mất hoặc trùng |
| Dữ liệu | 0 giao dịch mất, trùng, sai tiền hoặc ghi trái phép. Không còn bản ghi treo ngoài chính sách retry |

Tất cả tiêu chí phải đạt. Vượt một ngưỡng trên phép đo hợp lệ là Fail. Dừng bảo vệ tài nguyên hoặc thiếu dữ liệu là Interrupted/Blocked, giữ nguyên lỗi đã quan sát. Không tự đổi ngưỡng để đạt.

**Stress** chạy riêng sau baseline. Giữ 1–2 worker phát tải, tăng 2 → 4 → 8 → 16 người dùng ảo, mỗi mức 3 phút, tăng theo bậc khi tài nguyên cho phép. Người dùng ảo không phải tiến trình trình duyệt. Giữ cùng thời gian nghỉ giữa thao tác mỗi người dùng và ghi tốc độ thực từng mức. Chỉ so phân vị khi đủ mẫu. Nếu chưa đủ, ghi số đo mô tả và xác định điểm giới hạn theo tỷ lệ lỗi, thông lượng và backlog. Phân biệt 429 đúng chính sách với 5xx. Nếu chính sách chặn trước bão hòa, chỉ báo điểm giới hạn quan sát được. Không tự nâng hạn mức. Dừng tăng khi 5xx vượt 5% trong 30 giây, có sai lệch dữ liệu hoặc chạm ngưỡng mục 3. Hạ về tải chuẩn, theo dõi 5 phút. Đạt khả năng phục hồi khi không crash/OOM, không sai dữ liệu, trong 5 phút có 2 phút liên tục đạt thông lượng và tỷ lệ lỗi của baseline và backlog trở về mức nền. Hai phút ở tải chuẩn chỉ có khoảng 180 yêu cầu, không dùng để kết luận p99 hoặc p95 từng nhóm. Nếu cần xác nhận lại các phân vị, đo lại baseline đủ 15 phút. Ghi riêng các mức chưa thử.

**Soak** chạy riêng 60 phút liên tục, dự kiến kéo dài đến 120 phút nếu máy ổn định. Chốt thời lượng trước lượt, không tính làm nóng và hồi phục. Dùng 70% tốc độ mục tiêu baseline đã đạt, tức 1,05 yêu cầu/giây, 1–2 worker, cùng tỷ lệ nghiệp vụ. Dự kiến 3.780–7.560 lượt. Mỗi 10 phút khoảng 630 mẫu với 63 lượt ghi, nên chỉ so xu hướng p95 tổng theo cửa sổ. Đánh giá p95 từng nhóm và p99 trên toàn đợt. Dọn dữ liệu tạm có giới hạn và ghi nhận tăng trưởng hợp lệ của database. So từng cửa sổ 10 phút với 10 phút ổn định đầu tiên. Đạt nếu đủ thời lượng, đạt ngưỡng độ trễ và lỗi của baseline trên toàn lượt, thông lượng ≥ 95% mục tiêu soak, p95 tổng không tăng trên 20% trong hai cửa sổ liên tiếp, không restart/OOM, không backlog tăng liên tục ba cửa sổ, không sai lệch dữ liệu và không còn nghi vấn rò rỉ chưa phân tích. Sau hạ tải, đối soát và theo dõi hồi phục 5 phút. Gián đoạn phải đo lại toàn bộ cửa sổ liên tục.

## 10. Memory leak và phân tích heap

Chạy riêng với 1 worker. Làm nóng 10 vòng rồi đo 5 nhóm × 20 vòng, nghỉ 60 giây sau mỗi nhóm và 5 phút cuối. Thực hiện riêng hai chế độ dùng lại trang và tạo/đóng context. Chỉ giữ tài nguyên cần cho phép đo, giải phóng phần còn lại mỗi vòng.

- Trình duyệt thử đăng nhập/đăng xuất, đổi A/B, chuyển ngôn ngữ, tìm kiếm/phân trang, mở đóng modal, báo cáo, in chứng nhận, tải CSV/PDF, chuyển route khi API đang chờ và phục hồi sau lỗi. Theo dõi JS heap, detached DOM, listener, timer, cache truy vấn, Blob URL, page và context còn sống.
- Backend thử đọc lịch sử lớn, hủy request, MockCard lặp, truy vấn EF, phát/nhận sự kiện và retry có kiểm soát. Đo riêng từng process .NET về managed heap, LOH, Gen 2, bộ nhớ riêng, thread, handle, connection pool và backlog. Phân biệt cache đạt trạng thái ổn định với đối tượng còn bị giữ sau khi hết vòng đời.
- Thu snapshot Chromium và heap .NET ở các lượt chẩn đoán riêng để tránh làm sai thời gian phản hồi. So sau làm nóng, sau vòng 50, vòng 100 và sau nghỉ cuối ở cùng trạng thái, cùng điều kiện GC. Với context đã đóng, so tài nguyên process và số context, không so trực tiếp heap của hai trang khác nhau. Chỉ thu một process mỗi lần nếu đủ RAM và đĩa.
- So số lượng đối tượng sống, kích thước giữ lại, nhóm tăng mạnh, dominator và đường tham chiếu tới GC root. Đối chiếu object bị giữ với route, subscription, cache hoặc scope DI. Nếu heap ổn định nhưng bộ nhớ process tăng, kiểm tra tài nguyên native và handle. Lưu snapshot nhạy cảm riêng, hạn chế truy cập, không đưa bản thô vào HTML/CI công khai.
- Báo nghi vấn khi sau nghỉ tăng liên tiếp ba nhóm và vượt 15% so với nền, hoặc tài nguyên đáng lẽ giải phóng tiếp tục tích lũy. Tái hiện trên môi trường sạch. Fail khi xác nhận tích lũy bất thường còn tồn tại sau cleanup hoặc có OOM. Chưa giải thích được thì giữ trạng thái cần điều tra. Chỉ đạt khi không có tích lũy bất thường, tài nguyên về mức dự kiến và đủ bằng chứng đo.

## 11. Fault injection và phục hồi

Mỗi đợt dùng hạ tầng test có định danh riêng. Dùng lỗi mô phỏng hoặc gián đoạn có kiểm soát trên đúng phụ thuộc tạm. Một lỗi mỗi lần, đo nền 2 phút, gây lỗi ngắn 15–30 giây, khôi phục trong finally và có bộ hẹn giờ phục hồi độc lập. Không tác động Docker Desktop, mạng máy, dịch vụ dev, production hay hệ thống bên ngoài. Kiểm tra sẵn đường phục hồi trước khi gây lỗi.

| Thành phần | Sự cố giả định | Kết quả cần đối chiếu |
|---|---|---|
| Gateway, Identity | Mất kết nối, profile/refresh chậm hoặc 503 | Không tự cấp quyền, phân biệt mất kết nối với phiên hết hạn, đăng nhập và tải lại hồ sơ phục hồi |
| Donation, SQL test | Lỗi trước commit hoặc mất phản hồi sau commit | Không báo thành công sai. Đối soát bằng ID nghiệp vụ, retry cùng khóa chỉ có một giao dịch, đúng tiền và sự kiện |
| Content | Danh sách chương trình/CMS lỗi, cập nhật Help Desk bị ngắt | UI có trạng thái lỗi và thử lại, không ghi trùng, không công bố sai hoặc trả dữ liệu riêng |
| RabbitMQ, Notification | Giao sự kiện chậm, consumer khởi động lại, nhận trùng | Đối chiếu outbox, inbox, retry, trạng thái cuối và số email theo ID. Không mất sự kiện đã cam kết |
| Redis | Kho giới hạn phân tán không sẵn sàng | Hành vi đúng chính sách RequireDistributed, không bỏ qua kiểm soát quyền, hạn mức hoạt động lại sau phục hồi |
| Mailpit/SMTP | Gửi chậm, tạm lỗi và lỗi không thể thử lại | Giao dịch vẫn nguyên vẹn, lỗi tạm được xử lý lại, lỗi vĩnh viễn có trạng thái cuối và bằng chứng điều tra |

Đo từ lúc gỡ lỗi. Mục tiêu phục hồi API trong 60 giây với 3 lần gọi nghiệp vụ liên tiếp thành công, cách nhau 5 giây. Mục tiêu giải quyết tồn đọng trong 5 phút với tải Pilot. Đối chiếu trước với thời hạn retry/lease thực tế từng service. Nếu chính sách dài hơn, trình điều chỉnh trước lượt đo. Không chỉ dựa vào /health. Fail khi sai dữ liệu, sai quyền, không phục hồi đúng hạn hoặc mất dấu thông điệp. Nếu không xác nhận được hoàn nguyên thì dừng và hủy môi trường test.

## 12. Checkpoint và resume

1. Lưu manifest bên ngoài container theo run ID, commit và dấu vân tay nội dung làm việc kể cả file chưa commit, build, danh mục ID, phiên bản schema/migration, cấu hình đã loại bí mật, seed và ngưỡng. Mỗi worker có nhật ký nối tiếp riêng, một tiến trình tổng hợp ghi checkpoint nguyên tử qua tệp tạm. Không lưu token hoặc mật khẩu.
2. Ghi Started trước khi chạy, kết quả sau assertion, trạng thái cleanup và vị trí artifact trước khi đánh dấu hoàn tất. Flush mỗi bài, tổng hợp mỗi lô. Khi dừng, ngừng nhận việc, chờ tác vụ đang chạy trong thời hạn giới hạn, phục hồi lỗi mô phỏng, lưu báo cáo một phần, thu dọn theo ID. Nếu mất điện, dùng bản ghi bền vững cuối cùng.
3. Khi resume, khóa một tiến trình điều phối, so manifest và kiểm tra cô lập lại. Nếu build, dữ liệu chuẩn, danh mục hoặc ngưỡng khác, mở lượt mới. Dựng lại môi trường và seed xác định, cấp phiên mới, không trông chờ container cũ còn tồn tại. Chỉ giữ kết quả hoàn tất có bằng chứng hợp lệ và cleanup thành công.
4. Chạy tiếp ID chưa bắt đầu hoặc gián đoạn. Với bước ghi không rõ đã commit chưa, đối soát trước, không phát lại mù. Với nhóm phụ thuộc, dựng lại tiền điều kiện hoặc chạy lại cả nhóm trên seed sạch. Giữ lịch sử mọi attempt và lỗi đầu tiên. Không cộng ID lặp hoặc biến lỗi thành đạt nhờ resume. Đợt đo liên tục hoặc có chuỗi trạng thái như memory, stress, soak, fault phải bắt đầu lại đợt bị gián đoạn.
5. Trong Pilot, diễn tập dừng và tiếp tục ở ranh giới lô, kiểm tra giao dịch chưa rõ kết quả bằng dữ liệu giả lập. Trước khi mở rộng, kiểm tra thêm mất worker và checkpoint cuối hỏng bằng bản sao nhật ký. Đây là kiểm tra runner, không thêm ID nghiệp vụ. Đạt khi khôi phục từ nhật ký hợp lệ, không thiếu hoặc trùng ID, không lặp giao dịch, kết quả đã hoàn tất không bị ghi đè và không còn tài nguyên mồ côi. Nếu thiếu bằng chứng, báo Blocked.

## 13. Phân loại lỗi, điều kiện dừng và nghiệm thu

### 13.1. Nguồn lỗi và mức độ ảnh hưởng

Ghi hai thuộc tính độc lập cho từng phát hiện. Chưa đủ bằng chứng thì ghi Chưa xác định, kèm giả thuyết và bước xác minh. Timeout hoặc HTTP 429 tự nó không xác định trách nhiệm.

| Nguồn | Cách nhận biết | Bằng chứng ưu tiên |
|---|---|---|
| Ứng dụng | Hành vi sai hợp đồng trên đúng build, dữ liệu và điều kiện hợp lệ | Request/response đã che dữ liệu, trạng thái DB, audit, bước tái hiện độc lập |
| Test | Locator cũ, kỳ vọng sai, chờ sai sự kiện, fixture hoặc seed do kịch bản tạo không đúng | Đối chiếu hợp đồng và trace với thao tác thực, kiểm tra thứ tự bài |
| Môi trường | Profile, biến môi trường, phiên bản, migration, múi giờ, browser binary hoặc cấu hình hạn mức sai so với kế hoạch | Manifest thực tế so với cấu hình đã duyệt, kết quả preflight |
| Hạ tầng | Host thiếu RAM/đĩa, Docker hoặc mạng hỏng, máy phát tải không theo kịp | Số đo host/container, sự kiện OOM, lỗi Docker và mốc thời gian |

Nếu ứng dụng gây tăng bộ nhớ dẫn tới OOM, ghi sự cố hạ tầng quan sát được và chỉ chốt nguyên nhân ứng dụng sau khi phân tích. Ghi nguồn chính, yếu tố góp phần, ảnh hưởng đến ID nào và người phụ trách dự kiến. Không đổi lỗi test hoặc hạ tầng thành Pass.

| Mức | Ví dụ | Ảnh hưởng nghiệm thu |
|---|---|---|
| Critical | Mất cô lập, lộ dữ liệu, sai quyền nghiêm trọng, mất hoặc nhân đôi tiền | Chặn nghiệm thu, báo ngay |
| High | Luồng chính không hoạt động, sai tổng trọng yếu, không phục hồi | Chặn nghiệm thu phạm vi bắt buộc |
| Medium | Lọc sai có cách xử lý tạm, chức năng bị ảnh hưởng một phần | Cần quyết định xử lý hoặc chấp nhận rủi ro có ghi nhận |
| Low | Lỗi chữ hoặc trình bày nhỏ | Ghi nhận và chốt hướng xử lý trước nghiệm thu |

### 13.2. Quyết định trong lúc chạy

- **Dừng toàn bộ** nếu không còn chứng minh được cô lập, có nguy cơ chạm production, thanh toán thật, rò dữ liệu, hoặc tài nguyên/giám sát chung mất an toàn theo mục 3. Ngừng phát tải, giữ bằng chứng tối thiểu, phục hồi và thu dọn đúng phạm vi. Chỉ resume khi nguyên nhân đã được kiểm soát và preflight lại đạt.
- **Dừng nhóm bị ảnh hưởng** nếu fixture nhiễm dữ liệu, service dùng chung hỏng, cleanup thất bại, timeout dây chuyền hoặc kết quả không còn đáng tin. Khoanh vùng theo DB, tài khoản, worker và service. Đánh dấu ID phụ thuộc là Blocked, rà lại bằng chứng từ checkpoint sạch gần nhất. Nếu chưa xác định được phạm vi ảnh hưởng, tạm dừng phần dùng chung.
- **Tiếp tục nhóm độc lập** trong phạm vi đã được duyệt khi dữ liệu, môi trường, giám sát và tiêu chí của nhóm đó vẫn hợp lệ. Ví dụ, Firefox thiếu binary vẫn cho phép Chromium và WebKit chạy. Lỗi tổng tiền có thể chặn đo luồng Donation nhưng không ngăn unit CMS cách ly. Ghi lý do tiếp tục. Mức độ nghiêm trọng không tự quyết định dừng mọi nhóm.
- **Chặn nghiệm thu** là quyết định về chất lượng đầu ra, không phải lệnh dừng thu thập bằng chứng. Không tự sửa source, test, cấu hình hoặc đổi ngưỡng. Lưu kết quả đầu tiên và xuất báo cáo một phần trong mọi trường hợp.

### 13.3. Điều kiện bắt đầu công việc phụ thuộc

| Phạm vi | Điều kiện bắt buộc |
|---|---|
| Chuẩn bị | Người dùng duyệt triển khai. Hiện chỉ hoàn thiện kế hoạch |
| Pilot | Chốt 40 ID, xác minh cô lập và MockCard, có giám sát, timeout, cleanup, lưu tiến độ và báo cáo một phần |
| Mở rộng sau Pilot | Báo cáo 40 ID, thời gian, tài nguyên và khả năng khôi phục. Mục tiêu 40/40 đạt ngay. Chỉ mở rộng nhóm có bằng chứng hợp lệ, seed lặp lại được, đủ tài nguyên, dự toán và phê duyệt phạm vi. Nhóm lỗi chờ xử lý riêng |
| API/integration và E2E | Hợp đồng và tiền điều kiện liên quan được xác minh, dữ liệu chuẩn và service cần thiết sẵn sàng. Tầng độc lập không phải đợi coverage tổng |
| Mutation và smoke | Unit gốc liên quan ổn định trước mutation. Luồng Chromium chuẩn và engine tương ứng sẵn sàng trước đối chiếu đa trình duyệt |
| Baseline, stress và soak | Luồng được đo đúng chức năng, hạn mức và dữ liệu đã chốt. Baseline hợp lệ và đạt trước khi tăng tải hoặc chạy soak trên cùng luồng |
| Memory và fault | Có mức nền ổn định, tài nguyên đủ, xác minh khả năng hoàn nguyên. Mỗi đợt riêng phải thu dọn và đưa máy về nền trước đợt tiếp theo |

**Chặn nghiệm thu cuối** khi còn Critical/High, phát hiện chưa phân loại, bằng chứng bắt buộc bị thiếu hoặc không hợp lệ, ID bắt buộc bị bỏ qua, gián đoạn, flaky hoặc Blocked, tiêu chí bảo mật, coverage, mutation, smoke, hiệu năng hay phục hồi đã chốt chưa đạt. Medium/Low cần quyết định rõ ràng của người dùng. Chấp nhận rủi ro không biến bài lỗi thành đạt. Nếu danh mục thực không đủ 1.000 tình huống độc lập, trình số thực và phạm vi còn thiếu. Không tuyên bố đạt 1.000 bài bằng cách lặp lại.

## 14. Báo cáo và phê duyệt

Xuất `test-results/<run-id>/<suite>/` gồm `index.html`, `summary.json`, `cases.json`, `resources.jsonl` và bằng chứng lỗi đã che thông tin nhạy cảm. Tạo bản ghi ngay từ preflight, cập nhật sau từng bài và chốt sau từng lô, kể cả khi dừng sớm. Stress và memory leak có thư mục, biểu đồ và kết luận riêng.

Ghi commit, môi trường, seed, số worker, thời lượng, CPU/RAM trung bình và đỉnh, kết quả theo vai trò và tầng, lỗi cleanup. Mỗi lỗi có ID, mức độ, bước tái hiện, đầu vào, mong đợi, thực tế, trace hoặc log, ảnh hưởng và đề xuất xử lý. Không ghi mật khẩu, token hoặc dữ liệu thẻ vào báo cáo.

Đối chiếu đủ 1.000 ID duy nhất với trạng thái đạt ngay, lỗi, flaky, bỏ qua, gián đoạn hoặc chưa chạy. Chỉ công bố 1.000/1.000 đạt khi toàn bộ đạt ngay, không có bài bị thiếu, dữ liệu giám sát đầy đủ và cleanup thành công. Nếu thiếu, báo rõ số chưa chạy và lý do. Sau khi gửi danh sách lỗi, chờ phê duyệt từng nhóm sửa trước khi thay đổi source. Khi được duyệt mới sửa, chạy lại ca lỗi và nhóm hồi quy liên quan.

Bổ sung checkpoint, lịch sử attempt, báo cáo ba loại coverage, bảng lỗi theo mức độ, số liệu phục hồi, ngân sách tài nguyên, dự báo so với thời gian thực và quyết định từng mốc. Tách kết luận chức năng khỏi kết luận phi chức năng. Báo cáo 1.000 bài đạt không thay thế kết quả soak, stress, heap hay phục hồi.
