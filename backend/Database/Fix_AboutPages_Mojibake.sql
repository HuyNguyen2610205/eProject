-- Script sửa triệt để lỗi Mojibake và cập nhật nội dung chuẩn 7 trang About Us CMS (Rooted Together)
-- Database: ContentDb

USE [ContentDb];
GO

SET NOCOUNT ON;

MERGE [dbo].[AboutPages] AS Target
USING (VALUES
    (
        N'what-we-do',
        N'Chúng Tôi Làm Gì (What We Do)',
        N'Rooted Together là tổ chức phi lợi nhuận hoạt động với sứ mệnh kết nối nguồn lực cộng đồng trực tiếp đến những địa bàn khó khăn nhất, kiến tạo những thay đổi căn cơ và bền vững thay vì cứu trợ ngắn hạn.

### 4 Trụ Cột Chiến Lược

- **Giáo Dục Khai Phóng & Tri Thức Xanh**: Xây mới và kiên cố hóa các điểm trường vùng cao, trang bị thư viện số, tủ sách mở và bảo trợ học bổng dài hạn cho trẻ em đồng bào thiểu số có nguy cơ bỏ học.
- **Y Tế Cơ Sở & Dinh Dưỡng Thực Địa**: Tổ chức các đoàn y bác sĩ lưu động khám chữa bệnh miễn phí, tài trợ phẫu thuật tim nhân đạo cho trẻ em và đảm bảo các bữa ăn bán trú đủ chất dinh dưỡng tại trường học vùng sâu.
- **Nước Sạch Năng Lượng Mặt Trời & Môi Trường**: Khoan giếng nước ngọt, lắp đặt hệ thống lọc nước tự động vận hành bằng điện mặt trời tại các bản làng hạn hán, đồng thời phục hồi các cánh rừng đầu nguồn bản địa.
- **Sinh Kế Bền Vững & Tự Chủ Kinh Tế**: Chuyển giao kỹ thuật canh tác nông nghiệp thích ứng khí hậu, đào tạo nghề dệt thổ cẩm truyền thống và cấp vốn hạt giống vi mô cho phụ nữ vùng cao.

> **Cam kết 100% Sổ Cái Minh Bạch**: 100% các khoản đóng góp từ cộng đồng đều được giải ngân trực tiếp cho dự án thực địa. Toàn bộ chi phí vận hành nền tảng được tài trợ riêng biệt bởi các nhà bảo trợ sáng lập.',
        N'/hero-background.jpg',
        1
    ),
    (
        N'our-mission',
        N'Sứ Mệnh & Tầm Nhìn (Our Mission & Vision)',
        N'Chúng tôi tin rằng mọi trẻ em và cộng đồng, dù ở đỉnh núi xa xôi hay hải đảo cách trở, đều xứng đáng có một điểm tựa vững chãi để tự tin vươn lên làm chủ tương lai của chính mình.

### Sứ Mệnh Của Chúng Tôi
Kiến tạo những tác động xã hội mang tính "gốc rễ" (Rooted) thông qua việc kết hợp công nghệ minh bạch thời gian thực với sự đồng hành kiên trì tại hiện trường, xóa bỏ rào cản bất bình đẳng trong giáo dục, chăm sóc sức khỏe và cơ hội sinh kế.

### Tầm Nhìn Chiến Lược 2030
Trở thành hệ sinh thái thiện nguyện minh bạch và đáng tin cậy hàng đầu khu vực, đồng hành cùng hơn **100.000 trẻ em và hộ gia đình khó khăn** xây dựng cuộc sống tự chủ, hạnh phúc và bền vững.

### 4 Giá Trị Cốt Lõi

1. **Liêm Chính (Integrity)**: Trung thực tuyệt đối trong mọi báo cáo số liệu, từ nguồn thu đến từng đồng giải ngân tại thực địa.
2. **Minh Bạch Tuyệt Đối (Radical Transparency)**: Mọi giao dịch được ghi nhận công khai trên hệ thống sổ cái điện tử, cho phép nhà hảo tâm truy vết bất kỳ lúc nào.
3. **Tận Tâm Phụng Sự (Devoted Service)**: Đặt con người và cộng đồng bản địa vào trung tâm của mọi quyết định can thiệp.
4. **Bền Vững Lâu Dài (Lasting Impact)**: Không tạo sự phụ thuộc cứu trợ, mà trang bị năng lực tự lực cho người dân địa phương.',
        N'/classroom-library.jpg',
        1
    ),
    (
        N'our-team',
        N'Đội Ngũ Điều Hành & Quản Trị (Our Team & Governance)',
        N'Sức mạnh của Rooted Together bắt nguồn từ sự kết hợp hài hòa giữa những trái tim nhân hậu và những cái đầu chuyên nghiệp, kỷ luật cao.

### Cơ Cấu Quản Trị Độc Lập

- **Hội Đồng Cố Vấn Chiến Lược**: Quy tụ các chuyên gia hàng đầu về phát triển cộng đồng, y tế công cộng và luật pháp nhân đạo quốc tế, định hướng chiến lược dài hạn và thẩm định tác động xã hội.
- **Ban Giám Đốc Điều Hành**: Các nhà quản lý dự án dày dạn kinh nghiệm, chịu trách nhiệm triển khai ngân sách, phân bổ nguồn lực và vận hành các chương trình thực địa hàng ngày.
- **Mạng Lưới Điều Phối Viên Tiền Tuyến (Frontline Team)**: Những người con của bản làng, các cán bộ xã hội bám chốt thường trực tại các điểm trường và trạm y tế vùng cao để đảm bảo viện trợ đến đúng người, đúng thời điểm.
- **Ban Kiểm Toán & Giám Sát Tài Chính Độc Lập**: Đảm bảo toàn bộ quy trình thu chi tuân thủ nghiêm ngặt chuẩn mực kế toán kiểm toán quốc tế, ngăn ngừa tối đa rủi ro thất thoát.

> Mỗi thành viên của Rooted Together làm việc với tinh thần tôn trọng sâu sắc bản sắc văn hóa địa phương, lắng nghe tiếng nói từ cơ sở để đồng hành cùng người dân vượt khó.',
        N'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=80',
        1
    ),
    (
        N'career-with-us',
        N'Cơ Hội Nghề Nghiệp & Tình Nguyện (Careers & Volunteering)',
        N'Tại Rooted Together, công việc của bạn không chỉ là một nghề nghiệp, mà là hành trình mỗi ngày biến tình thương thành những thay đổi có thật cho hàng ngàn cuộc đời.

### Các Vị Trí Thường Xuyên Tuyển Dụng

- **Cán Bộ Điều Phối Dự Án Thực Địa (Field Project Coordinator)**: Trực tiếp bám sát các dự án xây trường, lắp đặt giếng nước và điều phối nguồn trợ cấp tại vùng cao Tây Bắc và Tây Nguyên.
- **Chuyên Viên Truyền Thông & Kể Chuyện Cộng Đồng (Content & Storytelling Specialist)**: Ghi lại những thước phim, câu chuyện chân thực về nghị lực của các em nhỏ và tinh thần sẻ chia của các nhà hảo tâm.
- **Kỹ Sư Phần Mềm & Dữ Liệu Thiện Nguyện (Fullstack/Data Engineer)**: Phát triển và tối ưu nền tảng số hóa minh bạch, hệ thống cấp phát chứng từ tự động và bảng điều khiển dữ liệu tác động.

### Chương Trình Tình Nguyện Viên Tiên Phong (Rooted Frontline Volunteers)

- Cơ hội tham gia các chuyến xe y tế lưu động, lớp học hè dạy bơi và kỹ năng sống cho học sinh nghèo.
- Được tập huấn chuyên sâu về sơ cứu y tế cơ bản, kỹ năng sinh tồn thực địa và đạo đức công tác xã hội.
- Được cấp giấy chứng nhận đóng góp xã hội chính thức từ Rooted Together và bảo hiểm an toàn trong suốt các đợt công tác thực địa.

*Liên hệ nộp hồ sơ hoặc đăng ký tình nguyện qua email: **careers@rootedtogether.org**.*',
        N'https://images.unsplash.com/photo-1517048676732-d65bc937f952?auto=format&fit=crop&w=1200&q=80',
        1
    ),
    (
        N'our-achievements',
        N'Dấu Ấn Tác Động & Cột Mốc (Our Achievements & Milestones)',
        N'Sau chặng đường 5 năm bền bỉ cống hiến, Rooted Together tự hào ghi dấu những đổi thay tích cực bằng các con số thực chứng tại thực địa:

### Những Dấu Ấn Thực Tế

- **18 Điểm Trường & Thư Viện Mới**: Thay thế hoàn toàn các lớp học tranh tre nứa lá tạm bợ bằng những phòng học kiên cố, khang trang chống bão lũ.
- **1.450+ Học Sinh Vùng Cao**: Được nhận học bổng bảo trợ ăn học trọn vẹn, không một em nào phải bỏ học vì hoàn cảnh kinh tế gia đình.
- **3.200 Bữa Ăn Dinh Dưỡng Mỗi Tuần**: Cung cấp đầy đủ dưỡng chất qua dự án bếp ăn bán trú tại các điểm trường xa xôi.
- **12 Trạm Lọc Nước Năng Lượng Mặt Trời**: Cung cấp nguồn nước uống sạch tinh khiết cho hơn **8.000 đồng bào** và học sinh.
- **520 Chị Em Phụ Nữ Bản Địa**: Được đào tạo nghề thủ công dệt vải thổ cẩm và hỗ trợ đầu ra sản phẩm, tăng thu nhập bình quân 65%.

### Dòng Thời Gian Phát Triển

- **2021**: Đặt viên gạch đầu tiên tại các bản nghèo Mèo Vạc (Hà Giang) với 2 lớp học mầm non kiên cố.
- **2023**: Triển khai nền tảng số hóa quản lý tài trợ, phát hành biên nhận quyên góp điện tử đầu tiên tại Việt Nam.
- **2025**: Đạt cột mốc 100% Sổ cái minh bạch thời gian thực, tỷ lệ giải ngân thực địa đạt 88.4% tổng nguồn thu.
- **2026**: Mở rộng mạng lưới liên minh 8 chương trình cứu trợ bền vững trên khắp 3 miền đất nước.',
        N'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=1200&q=80',
        1
    ),
    (
        N'our-supporters',
        N'Nhà Hảo Tâm & Đối Tác Bảo Trợ (Our Supporters & Partners)',
        N'Hành trình gieo mầm hy vọng của Rooted Together sẽ không thể trở thành hiện thực nếu thiếu đi sự tin tưởng và chung tay của cộng đồng nhà hảo tâm và các đối tác đồng hành.

### Lời Tri Ân Sâu Sắc

Chúng tôi xin gửi lời cảm tạ chân thành nhất tới:
- **Hơn 12.000 Nhà Hảo Tâm Cá Nhân & Gia Đình**: Những người âm thầm trích từng phần thu nhập hàng tháng để tiếp sức cho các em nhỏ đến trường.
- **Khối Doanh Nghiệp Có Trách Nhiệm Xã Hội (CSR Partners)**: Các tập đoàn công nghệ, ngân hàng và doanh nghiệp sản xuất đã tài trợ kinh phí xây dựng trường học, lắp đặt trạm nước sạch và hệ thống điện mặt trời.
- **Các Quỹ Từ Thiện & Tổ Chức Phi Chính Phủ Đồng Minh**: Phối hợp chuyên môn trong công tác y tế, giáo dục đặc biệt và phục hồi môi trường sinh thái.

### Chính Sách Vinh Danh & Báo Cáo Tài Trợ

- Mọi đóng góp, dù nhỏ nhất, đều được ghi nhận trang trọng trên **Sổ Vàng Tri Ân Điện Tử** của tổ chức.
- Các đối tác doanh nghiệp bảo trợ dự án được cung cấp báo cáo tác động chi tiết (Impact Report) kèm hình ảnh thực địa và chứng từ kiểm toán hoàn thành công trình theo từng quý.',
        N'https://images.unsplash.com/photo-1559526324-4b87b5e36e44?auto=format&fit=crop&w=1200&q=80',
        1
    ),
    (
        N'read-about-us',
        N'Báo Chí & Truyền Thông (Read About Us / In the Media)',
        N'Hành trình cống hiến bền bỉ của Rooted Together vinh dự được các cơ quan báo đài, truyền hình quốc gia và độc giả cả nước ghi nhận và lan tỏa:

### Phóng Sự & Bài Báo Tiêu Biểu

- **Đài Truyền Hình Việt Nam (VTV1) — Chương trình Việc Tử Tế**:
  *"Dòng nước mát ngọt ngào hồi sinh sự sống nơi buôn làng khô hạn"* — Phóng sự ghi lại niềm hân hoan của bà con khi trạm bơm năng lượng mặt trời chính thức hoạt động.
- **Báo Tuổi Trẻ Online**:
  *"Những lớp học bừng sáng giữa mây ngàn Tây Bắc"* — Phản ánh tinh thần học tập kiên cường của các em nhỏ tại điểm trường mới khang trang do Rooted Together khánh thành.
- **Chuyên Mục Nhân Ái — Báo Điện Tử VnExpress**:
  *"Mô hình thiện nguyện ứng dụng công nghệ minh bạch 100% tại Việt Nam"* — Phân tích bước đột phá trong việc công khai từng đồng quyên góp theo thời gian thực.
- **Báo Tiền Phong & Báo Lao Động**:
  *"Nối dài những vòng tay: Khi tình nguyện viên trở thành chỗ dựa cho trẻ em mồ côi sau bão lũ"*.

### Bộ Tư Liệu Báo Chí (Press Kit) & Liên Hệ Phỏng Vấn

- Tải về logo chuẩn nhận diện, ảnh thực địa độ phân giải cao và hồ sơ năng lực tại: `media.rootedtogether.org`
- Mọi đề nghị phỏng vấn, quay phóng sự xin vui lòng gửi về: **press@rootedtogether.org** hoặc Hotline Truyền thông: **+84 (0) 24 3899 6688**.',
        N'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=1200&q=80',
        1
    )
) AS Source ([Slug], [Title], [Content], [BannerUrl], [IsPublished])
ON Target.[Slug] = Source.[Slug]
WHEN MATCHED THEN
    UPDATE SET 
        [Title] = Source.[Title],
        [Content] = Source.[Content],
        [BannerUrl] = Source.[BannerUrl],
        [IsPublished] = Source.[IsPublished],
        [UpdatedAt] = SYSUTCDATETIME()
WHEN NOT MATCHED THEN
    INSERT ([Slug], [Title], [Content], [BannerUrl], [IsPublished], [UpdatedAt])
    VALUES (Source.[Slug], Source.[Title], Source.[Content], Source.[BannerUrl], Source.[IsPublished], SYSUTCDATETIME());

PRINT N'Hoàn tất cập nhật 7 trang AboutPages không còn lỗi Mojibake!';
GO
