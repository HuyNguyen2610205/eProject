-- ========================================================
-- Script sửa triệt để Mojibake & Chuẩn hóa toàn bộ nội dung:
-- 1. Đối tác NGO (Ngos & NgoCauses)
-- 2. Lĩnh vực hoạt động (Causes - cả ContentDb & DonationDb)
-- 3. Chương trình thực địa (Programmes)
-- 4. Đối tác liên kết (Partners)
-- 5. Thư viện ảnh (Galleries)
-- ========================================================

-- A. CẬP NHẬT TRÊN ContentDb
USE [ContentDb];
GO

SET NOCOUNT ON;

-- 1. CẬP NHẬT 4 TỔ CHỨC NGO
MERGE [dbo].[Ngos] AS Target
USING (VALUES
    (
        1,
        N'Quỹ Trò Nghèo Vùng Cao',
        N'Tổ chức thiện nguyện hơn 10 năm kinh nghiệm xây dựng trường học kiên cố, trao học bổng và tiếp sức học sinh nghèo vùng cao biên giới phía Bắc.',
        N'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=250&q=80',
        N'https://trongheovungcao.vn',
        N'contact@trongheovungcao.vn',
        N'0243.999.888',
        N'Số 12 phố Liễu Giai, Quận Ba Đình, Hà Nội',
        1,
        1
    ),
    (
        2,
        N'Tổ chức Trái Tim Cho Em',
        N'Chương trình bảo trợ và hỗ trợ 100% chi phí phẫu thuật can thiệp tim bẩm sinh chuyên sâu cho các bệnh nhi nghèo có hoàn cảnh đặc biệt khó khăn trên toàn quốc.',
        N'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?auto=format&fit=crop&w=250&q=80',
        N'https://traitimchoem.vn',
        N'info@traitimchoem.vn',
        N'0243.777.666',
        N'Tầng 5, Tòa nhà Y Tế Cộng Đồng, Quận Đống Đa, Hà Nội',
        1,
        2
    ),
    (
        3,
        N'Mái Ấm Hy Vọng',
        N'Trung tâm bảo trợ, nuôi dưỡng trẻ em mồ côi, khuyết tật và đào tạo nghề thủ công truyền thống giúp thanh thiếu niên có hoàn cảnh khó khăn tự lập kinh tế.',
        N'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
        N'https://maiamhyvong.vn',
        N'info@maiamhyvong.vn',
        N'0283.888.999',
        N'215 đường Nguyễn Trãi, Phường Nguyễn Cư Trinh, Quận 1, TP. Hồ Chí Minh',
        1,
        3
    ),
    (
        4,
        N'Quỹ Xanh Việt Nam (Green Earth Guardians)',
        N'Liên minh bảo tồn rừng phòng hộ đầu nguồn, lắp đặt hệ thống giếng nước sạch năng lượng mặt trời và hỗ trợ đồng bào thiểu số canh tác sinh thái bền vững.',
        N'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=250&q=80',
        N'https://greenearthguardians.org',
        N'contact@greenearth.org',
        N'0263.388.999',
        N'Số 88 đường Hùng Vương, Phường 9, Thành phố Đà Lạt, Tỉnh Lâm Đồng',
        1,
        4
    )
) AS Source ([Id], [Name], [Description], [LogoUrl], [Website], [ContactEmail], [Phone], [Address], [IsActive], [DisplayOrder])
ON Target.[Id] = Source.[Id]
WHEN MATCHED THEN
    UPDATE SET 
        [Name] = Source.[Name],
        [Description] = Source.[Description],
        [LogoUrl] = Source.[LogoUrl],
        [Website] = Source.[Website],
        [ContactEmail] = Source.[ContactEmail],
        [Phone] = Source.[Phone],
        [Address] = Source.[Address],
        [IsActive] = Source.[IsActive],
        [DisplayOrder] = Source.[DisplayOrder],
        [UpdatedAt] = SYSUTCDATETIME()
WHEN NOT MATCHED THEN
    INSERT ([Name], [Description], [LogoUrl], [Website], [ContactEmail], [Phone], [Address], [IsActive], [DisplayOrder], [CreatedAt])
    VALUES (Source.[Name], Source.[Description], Source.[LogoUrl], Source.[Website], Source.[ContactEmail], Source.[Phone], Source.[Address], Source.[IsActive], Source.[DisplayOrder], SYSUTCDATETIME());

PRINT N'[OK] Đã cập nhật 4 Tổ chức NGO sạch đẹp!';

-- 2. CẬP NHẬT LIÊN KẾT NGO - CAUSES (NgoCauses)
DELETE FROM [dbo].[NgoCauses];

INSERT INTO [dbo].[NgoCauses] ([NgoId], [CauseId], [CreatedAt])
VALUES
    (1, 1, SYSUTCDATETIME()), -- Quỹ Trò Nghèo Vùng Cao -> A classroom for every child
    (1, 2, SYSUTCDATETIME()), -- Quỹ Trò Nghèo Vùng Cao -> Good food, strong futures
    (2, 5, SYSUTCDATETIME()), -- Trái Tim Cho Em -> Mobile Neonatal & Maternal Clinics
    (2, 1, SYSUTCDATETIME()), -- Trái Tim Cho Em -> A classroom for every child
    (3, 3, SYSUTCDATETIME()), -- Mái Ấm Hy Vọng -> A place to put down roots
    (4, 4, SYSUTCDATETIME()), -- Quỹ Xanh Việt Nam -> Clean Water Boreholes
    (4, 6, SYSUTCDATETIME()); -- Quỹ Xanh Việt Nam -> Agroforestry & Rainforest Buffer

PRINT N'[OK] Đã gán đầy đủ lĩnh vực hoạt động (Causes) cho 4 NGO!';

-- 3. CẬP NHẬT CAUSES TRÊN ContentDb
UPDATE [dbo].[Causes] SET [Description] = N'Xây dựng trường lớp kiên cố, khang trang và trang bị thư viện chuẩn số cho học sinh vùng cao.', [UpdatedAt] = SYSUTCDATETIME() WHERE [Id] = 1;
UPDATE [dbo].[Causes] SET [Description] = N'Cung cấp bữa ăn dinh dưỡng học đường và phát triển các vườn rau sạch tự cung tự cấp cho các điểm trường bán trú.', [UpdatedAt] = SYSUTCDATETIME() WHERE [Id] = 2;
UPDATE [dbo].[Causes] SET [Description] = N'Đào tạo nghề truyền thống, hỗ trợ vốn vi mô và sinh kế bền vững cho đồng bào dân tộc thiểu số.', [UpdatedAt] = SYSUTCDATETIME() WHERE [Id] = 3;
UPDATE [dbo].[Causes] SET [Description] = N'Khoan giếng sâu năng lượng mặt trời cung cấp nguồn nước ngọt mát lành cho các bản làng khô hạn.', [UpdatedAt] = SYSUTCDATETIME() WHERE [Id] = 4;
UPDATE [dbo].[Causes] SET [Description] = N'Xe y tế lưu động chuyên dụng mang dịch vụ siêu âm, sàng lọc tim bẩm sinh và thuốc men đến tận các thôn bản vùng sâu.', [UpdatedAt] = SYSUTCDATETIME() WHERE [Id] = 5;
UPDATE [dbo].[Causes] SET [Description] = N'Phục hồi vành đai rừng tự nhiên đầu nguồn bằng các giống cây bản địa và hỗ trợ đồng bào canh tác bền vững.', [UpdatedAt] = SYSUTCDATETIME() WHERE [Id] = 6;

PRINT N'[OK] Đã cập nhật mô tả chuẩn cho 6 Causes trên ContentDb!';

-- 4. CẬP NHẬT CHƯƠNG TRÌNH THỰC ĐỊA (Programmes)
UPDATE [dbo].[Programmes] SET 
    [Title] = N'Áo Ấm Mùa Đông & Tủ Sách Vùng Cao 2026',
    [Description] = N'Chiến dịch mang 5.000 chiếc áo ấm dày, 20.000 cuốn sách truyện và thiết bị học tập số đến các điểm trường mầm non và tiểu học tại Mèo Vạc, Đồng Văn (Hà Giang).',
    [Location] = N'Huyện Mèo Vạc & Đồng Văn, Tỉnh Hà Giang',
    [UpdatedAt] = SYSUTCDATETIME()
WHERE [Id] = 1;

UPDATE [dbo].[Programmes] SET 
    [Title] = N'Trái Tim Hồi Sinh Cho Trẻ Em Tây Nguyên',
    [Description] = N'Hỗ trợ toàn bộ viện phí phẫu thuật can thiệp tim bẩm sinh chuyên sâu, chi phí tái khám và dinh dưỡng hồi phục cho 45 bệnh nhi nghèo tại Đắk Lắk và Gia Lai.',
    [Location] = N'Tỉnh Đắk Lắk & Tỉnh Gia Lai',
    [UpdatedAt] = SYSUTCDATETIME()
WHERE [Id] = 2;

UPDATE [dbo].[Programmes] SET 
    [Title] = N'Bữa Cơm Yêu Thương & Vườn Rau Bán Trú',
    [Description] = N'Xây dựng mô hình bếp ăn bán trú hợp vệ sinh và vườn rau xanh tự cung cấp thực phẩm sạch quanh năm cho hơn 1.200 học sinh tại các xã biên giới.',
    [Location] = N'Tỉnh Điện Biên & Lai Châu',
    [UpdatedAt] = SYSUTCDATETIME()
WHERE [Id] = 3;

UPDATE [dbo].[Programmes] SET 
    [Title] = N'Giếng Khoan Mặt Trời Cho Vùng Hạn Hán 2026',
    [Description] = N'Lắp đặt hệ thống lọc và bơm nước tự động chạy bằng năng lượng mặt trời, giải quyết triệt để tình trạng thiếu nước sinh hoạt cho 3.500 hộ dân buôn làng.',
    [Location] = N'Huyện Ninh Sơn & Bác Ái, Tỉnh Ninh Thuận',
    [UpdatedAt] = SYSUTCDATETIME()
WHERE [Id] = 4;

PRINT N'[OK] Đã cập nhật 4 Chương trình thực địa sạch Mojibake!';

-- 5. CẬP NHẬT ĐỐI TÁC (Partners)
UPDATE [dbo].[Partners] SET 
    [Name] = N'Tập đoàn Viễn thông VNPT',
    [Description] = N'Bảo trợ hạ tầng mạng và đường truyền số cho các phòng học thông minh vùng sâu.'
WHERE [Id] = 1;

UPDATE [dbo].[Partners] SET 
    [Name] = N'Ngân hàng Vietcombank',
    [Description] = N'Đồng hành cùng quỹ an sinh xã hội và miễn 100% phí chuyển khoản đóng góp từ thiện.'
WHERE [Id] = 2;

UPDATE [dbo].[Partners] SET 
    [Name] = N'UNICEF Partner Alliance',
    [Description] = N'Đối tác chiến lược bảo vệ quyền trẻ em và dinh dưỡng học đường.'
WHERE [Id] = 3;

UPDATE [dbo].[Partners] SET 
    [Name] = N'Global Giving Alliance',
    [Description] = N'Mạng lưới kiểm toán độc lập và kết nối nguồn tài trợ từ các quỹ quốc tế.'
WHERE [Id] = 4;

UPDATE [dbo].[Partners] SET 
    [Name] = N'Green Future Innovation Fund',
    [Description] = N'Tài trợ thiết bị năng lượng mặt trời và hệ thống lọc nước tuần hoàn.'
WHERE [Id] = 5;

PRINT N'[OK] Đã cập nhật 5 Đối tác tài trợ sạch Mojibake!';

-- 6. CẬP NHẬT THƯ VIỆN ẢNH (Galleries)
UPDATE [dbo].[Galleries] SET 
    [Title] = N'Lớp học mới rực rỡ nắng ấm vùng cao Mèo Vạc',
    [Caption] = N'Thầy cô và các em học sinh tiểu học rạng rỡ trong ngày khánh thành điểm trường mới.'
WHERE [Id] = 1;

UPDATE [dbo].[Galleries] SET 
    [Title] = N'Kệ sách và bàn ghế chuẩn mới cho các em',
    [Caption] = N'Tủ sách mở gồm 500 đầu truyện tranh song ngữ và sách tham khảo kỹ năng.'
WHERE [Id] = 2;

UPDATE [dbo].[Galleries] SET 
    [Title] = N'Bác sĩ thăm khám tiền phẫu thuật tại Tây Nguyên',
    [Caption] = N'Đoàn bác sĩ viện Tim TP.HCM thăm khám và kiểm tra sức khỏe hồi phục cho bé Y-Khôi.'
WHERE [Id] = 3;

UPDATE [dbo].[Galleries] SET 
    [Title] = N'Bữa trưa nóng hổi đủ chất cho học sinh bán trú',
    [Caption] = N'Suất ăn trưa đầy đủ thịt nạc, canh rau củ tươi sạch giúp các em phát triển thể chất toàn diện.'
WHERE [Id] = 4;

UPDATE [dbo].[Galleries] SET 
    [Title] = N'Dòng nước ngọt đầu tiên từ giếng khoan mặt trời',
    [Caption] = N'Bà con dân bản vui mừng đón nhận dòng nước ngọt mát lành sau nhiều tháng khô hạn kéo dài.'
WHERE [Id] = 5;

UPDATE [dbo].[Galleries] SET 
    [Title] = N'Trao quyền kinh tế cho phụ nữ hợp tác xã dệt thủ công',
    [Caption] = N'Các nghệ nhân dệt thổ cẩm tự hào giới thiệu sản phẩm thủ công truyền thống chất lượng cao.'
WHERE [Id] = 6;

UPDATE [dbo].[Galleries] SET 
    [Title] = N'Trồng cây bản địa phủ xanh đồi trọc đầu nguồn',
    [Caption] = N'Tình nguyện viên và thanh niên địa phương phối hợp ươm trồng 2.000 cây sao đen và giổi xanh.'
WHERE [Id] = 7;

UPDATE [dbo].[Galleries] SET 
    [Title] = N'Buổi đọc sách ngoại khóa rộn rã tiếng cười',
    [Caption] = N'Các tình nguyện viên hướng dẫn các em học sinh kể chuyện qua tranh và học từ vựng tiếng Anh.'
WHERE [Id] = 8;

PRINT N'[OK] Đã cập nhật 8 Thư viện ảnh sạch Mojibake!';
GO

-- B. CẬP NHẬT TRÊN DonationDb (Đồng bộ Causes)
USE [DonationDb];
GO

SET NOCOUNT ON;

UPDATE [dbo].[Causes] SET [Description] = N'Xây dựng trường lớp kiên cố, khang trang và trang bị thư viện chuẩn số cho học sinh vùng cao.', [UpdatedAt] = SYSUTCDATETIME() WHERE [Id] = 1;
UPDATE [dbo].[Causes] SET [Description] = N'Cung cấp bữa ăn dinh dưỡng học đường và phát triển các vườn rau sạch tự cung tự cấp cho các điểm trường bán trú.', [UpdatedAt] = SYSUTCDATETIME() WHERE [Id] = 2;
UPDATE [dbo].[Causes] SET [Description] = N'Đào tạo nghề truyền thống, hỗ trợ vốn vi mô và sinh kế bền vững cho đồng bào dân tộc thiểu số.', [UpdatedAt] = SYSUTCDATETIME() WHERE [Id] = 3;
UPDATE [dbo].[Causes] SET [Description] = N'Khoan giếng sâu năng lượng mặt trời cung cấp nguồn nước ngọt mát lành cho các bản làng khô hạn.', [UpdatedAt] = SYSUTCDATETIME() WHERE [Id] = 4;
UPDATE [dbo].[Causes] SET [Description] = N'Xe y tế lưu động chuyên dụng mang dịch vụ siêu âm, sàng lọc tim bẩm sinh và thuốc men đến tận các thôn bản vùng sâu.', [UpdatedAt] = SYSUTCDATETIME() WHERE [Id] = 5;
UPDATE [dbo].[Causes] SET [Description] = N'Phục hồi vành đai rừng tự nhiên đầu nguồn bằng các giống cây bản địa và hỗ trợ đồng bào canh tác bền vững.', [UpdatedAt] = SYSUTCDATETIME() WHERE [Id] = 6;

PRINT N'[OK] Đã cập nhật mô tả chuẩn cho 6 Causes trên DonationDb!';
GO
