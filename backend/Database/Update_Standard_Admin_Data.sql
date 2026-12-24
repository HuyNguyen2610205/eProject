-- ============================================================================
-- ROOTED TOGETHER / GIVE-AID: COMPREHENSIVE DATA STANDARDIZATION SCRIPT
-- Updates ContentDb and DonationDb with realistic, coherent, production-grade data
-- ============================================================================

PRINT N'>>> BẮT ĐẦU CẬP NHẬT DỮ LIỆU CHUẨN TOÀN BỘ HỆ THỐNG ADMIN...';

-- ----------------------------------------------------------------------------
-- 1. CẬP NHẬT CAUSES & DONATIONS TRONG DONATION DB
-- ----------------------------------------------------------------------------
USE [DonationDb];
GO

PRINT N'>>> 1. Cập nhật Danh mục Quyên góp (Causes) trong DonationDb...';

UPDATE [dbo].[Causes]
SET [Name] = N'A classroom for every child',
    [Slug] = N'a-classroom-for-every-child',
    [Description] = N'Xây dựng trường lớp kiên cố, khang trang và trang bị thư viện chuẩn cho trẻ em vùng cao.',
    [IconUrl] = N'/icons/education.svg',
    [ImageUrl] = N'/classroom-library.jpg',
    [IsActive] = 1,
    [DisplayOrder] = 1,
    [UpdatedAt] = SYSUTCDATETIME()
WHERE [Id] = 1;

UPDATE [dbo].[Causes]
SET [Name] = N'Good food, strong futures',
    [Slug] = N'good-food-strong-futures',
    [Description] = N'Cung cấp bữa ăn dinh dưỡng học đường và phát triển các vườn rau sinh thái cộng đồng.',
    [IconUrl] = N'/icons/nutrition.svg',
    [ImageUrl] = N'https://images.unsplash.com/photo-1594708767771-a7502209ff51?auto=format&fit=crop&w=1200&q=80',
    [IsActive] = 1,
    [DisplayOrder] = 2,
    [UpdatedAt] = SYSUTCDATETIME()
WHERE [Id] = 2;

UPDATE [dbo].[Causes]
SET [Name] = N'A place to put down roots',
    [Slug] = N'a-place-to-put-down-roots',
    [Description] = N'Đào tạo nghề truyền thống, hỗ trợ vốn vi mô và sinh kế bền vững cho đồng bào khó khăn.',
    [IconUrl] = N'/icons/opportunity.svg',
    [ImageUrl] = N'https://images.unsplash.com/photo-1532629345422-7515f3d16bb6?auto=format&fit=crop&w=1200&q=80',
    [IsActive] = 1,
    [DisplayOrder] = 3,
    [UpdatedAt] = SYSUTCDATETIME()
WHERE [Id] = 3;

UPDATE [dbo].[Causes]
SET [Name] = N'Solar-Powered Clean Water Boreholes for Turkana',
    [Slug] = N'clean-water-turkana',
    [Description] = N'Khoan giếng sâu năng lượng mặt trời cung cấp nguồn nước ngọt vĩnh cửu cho các bản làng khô hạn.',
    [IconUrl] = N'/icons/clean-water.svg',
    [ImageUrl] = N'https://images.unsplash.com/photo-1509099836639-18ba1795216d?auto=format&fit=crop&w=1200&q=80',
    [IsActive] = 1,
    [DisplayOrder] = 4,
    [UpdatedAt] = SYSUTCDATETIME()
WHERE [Id] = 4;

UPDATE [dbo].[Causes]
SET [Name] = N'Mobile Neonatal & Maternal Clinics for Remote Highlands',
    [Slug] = N'neonatal-clinics-oaxaca',
    [Description] = N'Xe y tế lưu động chuyên dụng mang dịch vụ siêu âm, sàng lọc tiền sản và cấp cứu tới vùng sâu.',
    [IconUrl] = N'/icons/healthcare.svg',
    [ImageUrl] = N'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?auto=format&fit=crop&w=1200&q=80',
    [IsActive] = 1,
    [DisplayOrder] = 5,
    [UpdatedAt] = SYSUTCDATETIME()
WHERE [Id] = 5;

UPDATE [dbo].[Causes]
SET [Name] = N'Indigenous Agroforestry & Rainforest Buffer Guardians',
    [Slug] = N'agroforestry-rainforest-guardians',
    [Description] = N'Phục hồi vành đai rừng tự nhiên đầu nguồn bằng các giống cây bản địa và dược liệu dưới tán.',
    [IconUrl] = N'/icons/environment.svg',
    [ImageUrl] = N'https://images.unsplash.com/photo-1511497584788-87676104235f?auto=format&fit=crop&w=1200&q=80',
    [IsActive] = 1,
    [DisplayOrder] = 6,
    [UpdatedAt] = SYSUTCDATETIME()
WHERE [Id] = 6;

PRINT N'[OK] Đã cập nhật 6 Causes chuẩn trong DonationDb.';

-- Thêm các lượt quyên góp mẫu phong phú trong DonationDb nếu chưa có
IF (SELECT COUNT(*) FROM [dbo].[Donations] WHERE [DonorName] = N'Maya Thompson') = 0
BEGIN
    INSERT INTO [dbo].[Donations] ([Id], [TransactionCode], [CauseId], [DonorName], [DonorEmail], [DonorPhone], [Amount], [PaymentMethod], [Status], [Notes], [CreatedAt], [CompletedAt])
    VALUES
    (NEWID(), N'GD-20261107-101101', 1, N'Maya Thompson', N'maya.thompson@example.com', N'+1 (555) 234-5678', 250.00, N'CreditCard', N'Successful', N'Monthly donation for classroom project', DATEADD(DAY, -2, SYSUTCDATETIME()), DATEADD(DAY, -2, SYSUTCDATETIME())),
    (NEWID(), N'GD-20261106-202202', 2, N'David Chen', N'david.chen@techcorp.io', N'+1 (555) 345-6789', 500.00, N'CreditCard', N'Successful', N'Quarterly contribution for healthy meals', DATEADD(DAY, -3, SYSUTCDATETIME()), DATEADD(DAY, -3, SYSUTCDATETIME())),
    (NEWID(), N'GD-20261104-303303', 3, N'Marcus Wright', N'm.wright@designhub.co', N'+1 (555) 456-7890', 300.00, N'BankTransfer', N'Successful', N'Artisan cooperative empowerment', DATEADD(DAY, -5, SYSUTCDATETIME()), DATEADD(DAY, -5, SYSUTCDATETIME())),
    (NEWID(), N'GD-20261101-404404', 1, N'Elena Rodriguez', N'elena.r@globalaid.org', N'+1 (555) 567-8901', 750.00, N'CreditCard', N'Successful', N'Annual endowment gift', DATEADD(DAY, -8, SYSUTCDATETIME()), DATEADD(DAY, -8, SYSUTCDATETIME())),
    (NEWID(), N'GD-20261029-505505', 4, N'James Wilson', N'jwilson@greenfuture.com', N'+1 (555) 678-9012', 150.00, N'CreditCard', N'Successful', N'Clean water borehole infrastructure', DATEADD(DAY, -10, SYSUTCDATETIME()), DATEADD(DAY, -10, SYSUTCDATETIME())),
    (NEWID(), N'GD-20261027-606606', 5, N'Sarah Jenkins', N'sjenkins@healthreach.net', N'+1 (555) 789-0123', 450.00, N'BankTransfer', N'Successful', N'Mobile medical diagnostics support', DATEADD(DAY, -12, SYSUTCDATETIME()), DATEADD(DAY, -12, SYSUTCDATETIME())),
    (NEWID(), N'GD-20261024-707707', 2, N'Amina Diallo', N'amina.d@africanutrition.org', N'+227 90 12 34 56', 200.00, N'CreditCard', N'Successful', N'Emergency nutritional support', DATEADD(DAY, -15, SYSUTCDATETIME()), DATEADD(DAY, -15, SYSUTCDATETIME()));

    PRINT N'[OK] Đã seed thêm các giao dịch quyên góp thực tế trong DonationDb.';
END

-- ----------------------------------------------------------------------------
-- 2. CẬP NHẬT CONTENT DB (Causes, Ngos, Programmes, Partners, Galleries, Queries, About)
-- ----------------------------------------------------------------------------
USE [ContentDb];
GO

PRINT N'>>> 2. Cập nhật ContentDb...';

-- 2.1 Đồng bộ Causes trong ContentDb
UPDATE [dbo].[Causes]
SET [Name] = N'A classroom for every child',
    [Slug] = N'a-classroom-for-every-child',
    [Description] = N'Xây dựng trường lớp kiên cố, khang trang và trang bị thư viện chuẩn cho trẻ em vùng cao.',
    [IconUrl] = N'/icons/education.svg',
    [ImageUrl] = N'/classroom-library.jpg',
    [IsActive] = 1,
    [DisplayOrder] = 1,
    [UpdatedAt] = SYSUTCDATETIME()
WHERE [Id] = 1;

UPDATE [dbo].[Causes]
SET [Name] = N'Good food, strong futures',
    [Slug] = N'good-food-strong-futures',
    [Description] = N'Cung cấp bữa ăn dinh dưỡng học đường và phát triển các vườn rau sinh thái cộng đồng.',
    [IconUrl] = N'/icons/nutrition.svg',
    [ImageUrl] = N'https://images.unsplash.com/photo-1594708767771-a7502209ff51?auto=format&fit=crop&w=1200&q=80',
    [IsActive] = 1,
    [DisplayOrder] = 2,
    [UpdatedAt] = SYSUTCDATETIME()
WHERE [Id] = 2;

UPDATE [dbo].[Causes]
SET [Name] = N'A place to put down roots',
    [Slug] = N'a-place-to-put-down-roots',
    [Description] = N'Đào tạo nghề truyền thống, hỗ trợ vốn vi mô và sinh kế bền vững cho đồng bào khó khăn.',
    [IconUrl] = N'/icons/opportunity.svg',
    [ImageUrl] = N'https://images.unsplash.com/photo-1532629345422-7515f3d16bb6?auto=format&fit=crop&w=1200&q=80',
    [IsActive] = 1,
    [DisplayOrder] = 3,
    [UpdatedAt] = SYSUTCDATETIME()
WHERE [Id] = 3;

UPDATE [dbo].[Causes]
SET [Name] = N'Solar-Powered Clean Water Boreholes for Turkana',
    [Slug] = N'clean-water-turkana',
    [Description] = N'Khoan giếng sâu năng lượng mặt trời cung cấp nguồn nước ngọt vĩnh cửu cho các bản làng khô hạn.',
    [IconUrl] = N'/icons/clean-water.svg',
    [ImageUrl] = N'https://images.unsplash.com/photo-1509099836639-18ba1795216d?auto=format&fit=crop&w=1200&q=80',
    [IsActive] = 1,
    [DisplayOrder] = 4,
    [UpdatedAt] = SYSUTCDATETIME()
WHERE [Id] = 4;

UPDATE [dbo].[Causes]
SET [Name] = N'Mobile Neonatal & Maternal Clinics for Remote Highlands',
    [Slug] = N'neonatal-clinics-oaxaca',
    [Description] = N'Xe y tế lưu động chuyên dụng mang dịch vụ siêu âm, sàng lọc tiền sản và cấp cứu tới vùng sâu.',
    [IconUrl] = N'/icons/healthcare.svg',
    [ImageUrl] = N'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?auto=format&fit=crop&w=1200&q=80',
    [IsActive] = 1,
    [DisplayOrder] = 5,
    [UpdatedAt] = SYSUTCDATETIME()
WHERE [Id] = 5;

UPDATE [dbo].[Causes]
SET [Name] = N'Indigenous Agroforestry & Rainforest Buffer Guardians',
    [Slug] = N'agroforestry-rainforest-guardians',
    [Description] = N'Phục hồi vành đai rừng tự nhiên đầu nguồn bằng các giống cây bản địa và dược liệu dưới tán.',
    [IconUrl] = N'/icons/environment.svg',
    [ImageUrl] = N'https://images.unsplash.com/photo-1511497584788-87676104235f?auto=format&fit=crop&w=1200&q=80',
    [IsActive] = 1,
    [DisplayOrder] = 6,
    [UpdatedAt] = SYSUTCDATETIME()
WHERE [Id] = 6;

-- 2.2 Cập nhật danh sách NGO đối tác uy tín với Logo chuẩn
UPDATE [dbo].[Ngos]
SET [LogoUrl] = N'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80',
    [Description] = N'Tổ chức thiện nguyện hơn 10 năm kinh nghiệm xây dựng trường học, trao học bổng và tiếp sức học sinh nghèo vùng cao phía Bắc.',
    [Address] = N'Số 12 phố Liễu Giai, Ba Đình, Hà Nội'
WHERE [Id] = 1;

UPDATE [dbo].[Ngos]
SET [LogoUrl] = N'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?auto=format&fit=crop&w=250&q=80',
    [Description] = N'Chương trình hỗ trợ 100% chi phí phẫu thuật tim nhân đạo cho các bệnh nhi nghèo có hoàn cảnh đặc biệt khó khăn.',
    [Address] = N'Tầng 5, Tòa nhà Y Tế Cộng Đồng, Đống Đa, Hà Nội'
WHERE [Id] = 2;

IF EXISTS (SELECT 1 FROM [dbo].[Ngos] WHERE [Id] = 3)
BEGIN
    UPDATE [dbo].[Ngos]
    SET [LogoUrl] = N'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
        [Description] = N'Bảo trợ và chăm sóc trẻ em khuyết tật, mồ côi và người già neo đơn không nơi nương tựa tại các tỉnh phía Nam.',
        [Address] = N'215 đường Nguyễn Trãi, Quận 1, TP. Hồ Chí Minh'
    WHERE [Id] = 3;
END

IF NOT EXISTS (SELECT 1 FROM [dbo].[Ngos] WHERE [Name] = N'Quỹ Xanh Việt Nam (Green Earth Guardians)')
BEGIN
    INSERT INTO [dbo].[Ngos] ([Name], [Description], [LogoUrl], [Website], [ContactEmail], [Phone], [Address], [IsActive], [DisplayOrder], [CreatedAt])
    VALUES (N'Quỹ Xanh Việt Nam (Green Earth Guardians)', N'Liên minh bảo tồn rừng phòng hộ, hỗ trợ đồng bào dân tộc thiểu số phát triển nông nghiệp dưới tán rừng.', N'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=250&q=80', N'https://greenearthguardians.org', N'contact@greenearth.org', N'0263.388.999', N'Đà Lạt, Tỉnh Lâm Đồng', 1, 4, SYSUTCDATETIME());
END

PRINT N'[OK] Đã cập nhật NGOs chuẩn.';

-- 2.3 Cập nhật các Chương trình (Programmes) với hình ảnh sắc nét
UPDATE [dbo].[Programmes]
SET [ImageUrl] = N'/classroom-library.jpg',
    [Title] = N'Áo Ấm Mùa Đông & Tủ Sách Vùng Cao 2026',
    [Description] = N'Chiến dịch mang 5.000 chiếc áo ấm dày, 20.000 cuốn sách truyện và bộ đồ dùng học tập đến học sinh tiểu học huyện Mèo Vạc, Hà Giang.',
    [Location] = N'Huyện Mèo Vạc & Đồng Văn, Tỉnh Hà Giang',
    [Status] = N'Upcoming'
WHERE [Id] = 1;

UPDATE [dbo].[Programmes]
SET [ImageUrl] = N'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?auto=format&fit=crop&w=1200&q=80',
    [Title] = N'Trái Tim Hồi Sinh Cho Trẻ Em Tây Nguyên',
    [Description] = N'Hỗ trợ toàn bộ viện phí phẫu thuật can thiệp tim bẩm sinh chuyên sâu cho 30 em nhỏ khó khăn tại Đắk Lắk và Gia Lai.',
    [Location] = N'Bệnh viện Đa khoa Vùng Tây Nguyên',
    [Status] = N'Ongoing'
WHERE [Id] = 2;

IF EXISTS (SELECT 1 FROM [dbo].[Programmes] WHERE [Id] = 3)
BEGIN
    UPDATE [dbo].[Programmes]
    SET [ImageUrl] = N'https://images.unsplash.com/photo-1594708767771-a7502209ff51?auto=format&fit=crop&w=1200&q=80',
        [Title] = N'Bữa Cơm Yêu Thương & Vườn Rau Bán Trú',
        [Description] = N'Xây dựng mô hình bếp ăn bán trú hợp vệ sinh và vườn rau xanh tự cung cấp cho 1.200 học sinh dân tộc nội trú.',
        [Location] = N'Huyện Mường La & Bắc Yên, Tỉnh Sơn La',
        [Status] = N'Upcoming'
    WHERE [Id] = 3;
END

IF NOT EXISTS (SELECT 1 FROM [dbo].[Programmes] WHERE [Title] = N'Giếng Khoan Mặt Trời Cho Vùng Hạn Hán 2026')
BEGIN
    INSERT INTO [dbo].[Programmes] ([NgoId], [Title], [Description], [Category], [Location], [StartDate], [EndDate], [ImageUrl], [Status], [IsFeatured], [CreatedAt])
    VALUES (1, N'Giếng Khoan Mặt Trời Cho Vùng Hạn Hán 2026', N'Lắp đặt hệ thống lọc và bơm nước tự động chạy bằng năng lượng mặt trời cung cấp nước sinh hoạt cho 3 buôn làng khô hạn.', N'Clean Water', N'Huyện Bác Ái, Tỉnh Ninh Thuận', '2026-11-25', '2027-01-20', N'https://images.unsplash.com/photo-1509099836639-18ba1795216d?auto=format&fit=crop&w=1200&q=80', N'Upcoming', 1, SYSUTCDATETIME());
END

PRINT N'[OK] Đã cập nhật Programmes chuẩn.';

-- 2.4 Cập nhật Đối tác Doanh nghiệp (Partners) với Logo chuẩn quốc tế
UPDATE [dbo].[Partners]
SET [Name] = N'Tập đoàn Viễn thông VNPT',
    [LogoUrl] = N'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=250&q=80',
    [Description] = N'Bảo trợ hạ tầng mạng và đường truyền số cho các phòng học thông minh vùng sâu.',
    [IsActive] = 1,
    [DisplayOrder] = 1
WHERE [Id] = 1;

UPDATE [dbo].[Partners]
SET [Name] = N'Ngân hàng Vietcombank',
    [LogoUrl] = N'https://images.unsplash.com/photo-1559526324-4b87b5e36e44?auto=format&fit=crop&w=250&q=80',
    [Description] = N'Đồng hành cùng quỹ an sinh xã hội và miễn 100% phí chuyển khoản đóng góp từ thiện.',
    [IsActive] = 1,
    [DisplayOrder] = 2
WHERE [Id] = 2;

IF NOT EXISTS (SELECT 1 FROM [dbo].[Partners] WHERE [Name] = N'UNICEF Partner Alliance')
BEGIN
    INSERT INTO [dbo].[Partners] ([Name], [LogoUrl], [Website], [Description], [DisplayOrder], [IsActive], [CreatedAt])
    VALUES 
    (N'UNICEF Partner Alliance', N'https://images.unsplash.com/photo-1582213782179-e0d53f98f2ca?auto=format&fit=crop&w=250&q=80', N'https://unicef.org', N'Đối tác chiến lược bảo vệ quyền trẻ em và dinh dưỡng học đường.', 3, 1, SYSUTCDATETIME()),
    (N'Global Giving Alliance', N'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=250&q=80', N'https://globalgiving.org', N'Mạng lưới kiểm toán độc lập và kết nối nguồn tài trợ từ các quỹ quốc tế.', 4, 1, SYSUTCDATETIME()),
    (N'Green Future Innovation Fund', N'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=250&q=80', N'https://greenfuture.org', N'Tài trợ thiết bị năng lượng mặt trời và hệ thống lọc nước tuần hoàn.', 5, 1, SYSUTCDATETIME());
END

PRINT N'[OK] Đã cập nhật Partners chuẩn.';

-- 2.5 Seed Thư viện ảnh Thực địa (Galleries)
DELETE FROM [dbo].[Galleries];

INSERT INTO [dbo].[Galleries] ([ProgrammeId], [Title], [ImageUrl], [Caption], [DisplayOrder], [CreatedAt])
VALUES
(1, N'Lớp học mới rực rỡ nắng ấm vùng cao Mèo Vạc', N'/classroom-library.jpg', N'Thầy cô và các em học sinh tiểu học rạng rỡ trong ngày khánh thành điểm trường mới.', 1, SYSUTCDATETIME()),
(1, N'Kệ sách và bàn ghế chuẩn mới cho các em', N'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=1200&q=80', N'Tủ sách mở gồm 500 đầu truyện tranh song ngữ và sách tham khảo kỹ năng.', 2, SYSUTCDATETIME()),
(2, N'Bác sĩ thăm khám tiền phẫu thuật tại Tây Nguyên', N'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?auto=format&fit=crop&w=1200&q=80', N'Đoàn bác sĩ viện Tim TP.HCM thăm khám và kiểm tra sức khỏe hồi phục cho bé Y-Khôi.', 3, SYSUTCDATETIME()),
(3, N'Bữa trưa nóng hổi đủ chất cho học sinh bán trú', N'https://images.unsplash.com/photo-1594708767771-a7502209ff51?auto=format&fit=crop&w=1200&q=80', N'Suất ăn trưa đầy đủ thịt nạc, canh rau củ tươi sạch giúp các em phát triển thể chất toàn diện.', 4, SYSUTCDATETIME()),
(NULL, N'Dòng nước ngọt đầu tiên từ giếng khoan mặt trời', N'https://images.unsplash.com/photo-1509099836639-18ba1795216d?auto=format&fit=crop&w=1200&q=80', N'Bà con dân bản vui mừng đón nhận dòng nước ngọt mát lành sau nhiều tháng khô hạn kéo dài.', 5, SYSUTCDATETIME()),
(NULL, N'Trao quyền kinh tế cho phụ nữ hợp tác xã dệt thủ công', N'https://images.unsplash.com/photo-1532629345422-7515f3d16bb6?auto=format&fit=crop&w=1200&q=80', N'Các nghệ nhân dệt thổ cẩm tự hào giới thiệu sản phẩm thủ công truyền thống chất lượng cao.', 6, SYSUTCDATETIME()),
(NULL, N'Trồng cây bản địa phủ xanh đồi trọc đầu nguồn', N'https://images.unsplash.com/photo-1511497584788-87676104235f?auto=format&fit=crop&w=1200&q=80', N'Tình nguyện viên và thanh niên địa phương phối hợp ươm trồng 2.000 cây sao đen và giổi xanh.', 7, SYSUTCDATETIME()),
(1, N'Buổi đọc sách ngoại khóa rộn rã tiếng cười', N'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=1200&q=80', N'Các tình nguyện viên hướng dẫn các em học sinh kể chuyện qua tranh và học từ vựng tiếng Anh.', 8, SYSUTCDATETIME());

PRINT N'[OK] Đã seed 8 ảnh thực địa sắc nét trong Galleries.';

-- 2.6 Seed Hộp thư Hỗ trợ & Giải đáp (Queries)
DELETE FROM [dbo].[QueryReplies];
DELETE FROM [dbo].[Queries];

INSERT INTO [dbo].[Queries] ([FullName], [Email], [Phone], [Subject], [Message], [Status], [CreatedAt], [ResolvedAt])
VALUES
(N'Nguyễn Thu Trang', N'trang.nguyen@vinacapital.com', N'0912.345.678', N'Thủ tục xuất chứng từ thuế cho khoản tài trợ doanh nghiệp 2026', N'Kính gửi Ban Quản Trị Rooted Together, công ty chúng tôi vừa hoàn tất chuyển khoản ủng hộ 150.000.000 VNĐ cho Chiến dịch Phòng Học Vùng Cao. Xin vui lòng hướng dẫn cách nhận biên lai khấu trừ thuế thu nhập doanh nghiệp hợp lệ.', N'Resolved', DATEADD(DAY, -4, SYSUTCDATETIME()), DATEADD(DAY, -3, SYSUTCDATETIME())),
(N'Lê Minh Tuấn', N'tuanlm@fpt.edu.vn', N'0988.765.432', N'Đăng ký tình nguyện viên CNTT cho điểm trường Hà Giang', N'Em là sinh viên năm cuối khoa CNTT, có kinh nghiệm lắp đặt mạng LAN và máy tính. Em muốn đăng ký tham gia đoàn công tác hỗ trợ lắp đặt thiết bị số vào tháng 12 tới.', N'Answered', DATEADD(DAY, -2, SYSUTCDATETIME()), NULL),
(N'Trần Bảo Ngọc', N'baongoc.artisan@gmail.com', N'0903.111.222', N'Tài trợ 500 cuốn sách tham khảo song ngữ cho thư viện', N'Nhóm tác giả chúng tôi có 500 cuốn sách khoa học thường thức song ngữ Việt - Anh muốn gửi tặng các thư viện trường học trong dự án. Xin cho biết địa chỉ tập kết quà.', N'Pending', DATEADD(HOUR, -6, SYSUTCDATETIME()), NULL),
(N'Hoàng Văn Hưng', N'hung.hoang@vietcombank.com.vn', N'0945.888.999', N'Tiến độ giải ngân đợt 2 cho chương trình mổ tim bệnh nhi', N'Vietcombank chi nhánh Ba Đình muốn kiểm tra báo cáo tài chính và danh sách 15 bệnh nhi tiếp theo được chỉ định phẫu thuật tim trong tháng 11/2026.', N'Resolved', DATEADD(DAY, -7, SYSUTCDATETIME()), DATEADD(DAY, -6, SYSUTCDATETIME())),
(N'Bác sĩ Nguyễn Văn Cường', N'dr.cuong@bachmai.hospital', N'0913.555.777', N'Đề xuất phối hợp khám sàng lọc bệnh học đường', N'Đoàn bác sĩ Bệnh viện Bạch Mai mong muốn kết hợp cùng Rooted Together thực hiện khám mắt và nha học đường cho các em học sinh tiểu học huyện Mèo Vạc trong tháng 12.', N'Pending', DATEADD(HOUR, -18, SYSUTCDATETIME()), NULL);

-- Thêm phản hồi mẫu cho các query đã giải đáp/đã trả lời
DECLARE @Q1Id INT = (SELECT TOP 1 [Id] FROM [dbo].[Queries] WHERE [Email] = N'trang.nguyen@vinacapital.com');
DECLARE @Q2Id INT = (SELECT TOP 1 [Id] FROM [dbo].[Queries] WHERE [Email] = N'tuanlm@fpt.edu.vn');
DECLARE @Q4Id INT = (SELECT TOP 1 [Id] FROM [dbo].[Queries] WHERE [Email] = N'hung.hoang@vietcombank.com.vn');

IF (@Q1Id IS NOT NULL)
BEGIN
    INSERT INTO [dbo].[QueryReplies] ([QueryId], [ResponderUserId], [ReplyMessage], [CreatedAt])
    VALUES (@Q1Id, '00000000-0000-0000-0000-000000000001', N'Chào chị Trang, Rooted Together đã tiếp nhận thành công khoản đóng góp. Bộ phận Tài chính đã phát hành Biên lai thu tiền tài trợ và Thư xác nhận theo đúng mẫu Thông tư 78/Bộ Tài chính gửi tới email doanh nghiệp của chị.', DATEADD(DAY, -3, SYSUTCDATETIME()));
END

IF (@Q2Id IS NOT NULL)
BEGIN
    INSERT INTO [dbo].[QueryReplies] ([QueryId], [ResponderUserId], [ReplyMessage], [CreatedAt])
    VALUES (@Q2Id, '00000000-0000-0000-0000-000000000001', N'Chào Tuấn, điều phối viên nhân sự phụ trách nhóm Tình nguyện viên kỹ thuật sẽ gửi link phỏng vấn trực tuyến qua Google Meet và tài liệu tập huấn nội bộ trước ngày 15/11 nhé.', DATEADD(DAY, -1, SYSUTCDATETIME()));
END

IF (@Q4Id IS NOT NULL)
BEGIN
    INSERT INTO [dbo].[QueryReplies] ([QueryId], [ResponderUserId], [ReplyMessage], [CreatedAt])
    VALUES (@Q4Id, '00000000-0000-0000-0000-000000000001', N'Kính gửi Vietcombank, toàn bộ hồ sơ bệnh án, chứng từ thanh toán viện phí của 15 bệnh nhi đợt 1 và dự toán đợt 2 đã được cập nhật đầy đủ trong Cổng Minh Bạch (Transparency Portal).', DATEADD(DAY, -6, SYSUTCDATETIME()));
END

PRINT N'[OK] Đã seed 5 Queries và QueryReplies chuẩn.';

-- 2.7 Cập nhật 7 Trang About Us với nội dung hoàn chỉnh, cảm xúc, chuyên nghiệp
UPDATE [dbo].[AboutPages]
SET [Title] = N'Chúng Tôi Làm Gì (What We Do)',
    [BannerUrl] = N'/hero-background.jpg',
    [Content] = N'Rooted Together là tổ chức phi lợi nhuận hoạt động với sứ mệnh kết nối nguồn lực cộng đồng đến đúng những mảnh đời cần trợ giúp nhất.\n\nChúng tôi tập trung vào 4 trụ cột phát triển bền vững:\n- Giáo dục khai phóng: Xây trường học kiên cố, tặng thư viện và thiết bị học tập số cho trẻ em vùng cao.\n- Y tế & Dinh dưỡng: Phẫu thuật tim nhân đạo, cấp xe y tế lưu động và bữa ăn dinh dưỡng học đường.\n- Nước sạch & Môi trường: Khoan giếng năng lượng mặt trời và trồng rừng đầu nguồn bản địa.\n- Sinh kế bền vững: Đào tạo nghề và cấp vốn vi mô cho phụ nữ dân tộc thiểu số.\n\n100% các khoản đóng góp được theo dõi minh bạch qua hệ thống số hóa thời gian thực.',
    [IsPublished] = 1,
    [UpdatedAt] = SYSUTCDATETIME()
WHERE [Slug] = N'what-we-do';

UPDATE [dbo].[AboutPages]
SET [Title] = N'Sứ Mệnh & Tầm Nhìn (Our Mission)',
    [BannerUrl] = N'/classroom-library.jpg',
    [Content] = N'Sứ mệnh của chúng tôi là kiến tạo những thay đổi gốc rễ (rooted) và bền vững cho cộng đồng khó khăn thông qua giáo dục, y tế và bảo tồn thiên nhiên.\n\nTầm nhìn 2030: Trở thành nền tảng thiện nguyện minh bạch hàng đầu, đồng hành cùng hơn 100.000 trẻ em vùng sâu vùng xa tự tin bước vào tương lai.',
    [IsPublished] = 1,
    [UpdatedAt] = SYSUTCDATETIME()
WHERE [Slug] = N'our-mission';

UPDATE [dbo].[AboutPages]
SET [Title] = N'Đội Ngũ Điều Hành (Our Team)',
    [BannerUrl] = N'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=80',
    [Content] = N'Đội ngũ Rooted Together gồm các chuyên gia phát triển xã hội, các y bác sĩ tình nguyện, chuyên gia nông nghiệp bền vững và các kỹ sư công nghệ đam mê cống hiến vì xã hội.\n\nMỗi thành viên đều cam kết làm việc với sự tận tâm, liêm chính và tình yêu thương sâu sắc dành cho con người.',
    [IsPublished] = 1,
    [UpdatedAt] = SYSUTCDATETIME()
WHERE [Slug] = N'our-team';

UPDATE [dbo].[AboutPages]
SET [Title] = N'Cơ Hội Nghề Nghiệp & Cống Hiến (Career With Us)',
    [BannerUrl] = N'https://images.unsplash.com/photo-1517048676732-d65bc937f952?auto=format&fit=crop&w=1200&q=80',
    [Content] = N'Tại Rooted Together, công việc của bạn là mang lại niềm hy vọng có thật cho cuộc đời người khác.\n\nChúng tôi thường xuyên tuyển dụng các vị trí:\n- Cán bộ điều phối hiện trường dự án (Field Coordinator)\n- Chuyên viên truyền thông và gắn kết cộng đồng\n- Tình nguyện viên kỹ thuật công nghệ và y tế lưu động.',
    [IsPublished] = 1,
    [UpdatedAt] = SYSUTCDATETIME()
WHERE [Slug] = N'career-with-us';

UPDATE [dbo].[AboutPages]
SET [Title] = N'Dấu Ấn Tác Động (Our Achievements)',
    [BannerUrl] = N'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=1200&q=80',
    [Content] = N'Những con số biết nói sau 5 năm hoạt động:\n- 18 điểm trường mới khang trang được xây dựng hoàn thiện.\n- Hơn 1.450 học sinh nghèo được tiếp sức đến trường mỗi ngày.\n- 3.200 bữa ăn dinh dưỡng được phục vụ mỗi tuần tại các bếp ăn bán trú.\n- 12 giếng khoan năng lượng mặt trời mang nước ngọt đến cho hơn 8.000 bà con.\n- 520 nghệ nhân nữ được đào tạo nghề và có nguồn thu nhập ổn định.',
    [IsPublished] = 1,
    [UpdatedAt] = SYSUTCDATETIME()
WHERE [Slug] = N'our-achievements';

UPDATE [dbo].[AboutPages]
SET [Title] = N'Nhà Hảo Tâm & Bảo Trợ (Our Supporters)',
    [BannerUrl] = N'https://images.unsplash.com/photo-1559526324-4b87b5e36e44?auto=format&fit=crop&w=1200&q=80',
    [Content] = N'Chúng tôi xin gửi lời tri ân sâu sắc nhất tới hàng ngàn nhà hảo tâm cá nhân, các gia đình, các quỹ bảo trợ quốc tế và các doanh nghiệp đã trao gửi niềm tin và chung tay cùng Rooted Together trên hành trình gieo mầm hạnh phúc.',
    [IsPublished] = 1,
    [UpdatedAt] = SYSUTCDATETIME()
WHERE [Slug] = N'our-supporters';

UPDATE [dbo].[AboutPages]
SET [Title] = N'Báo Chí Nói Về Chúng Tôi (Read About Us)',
    [BannerUrl] = N'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=1200&q=80',
    [Content] = N'Các chuyên mục phóng sự, tin tức truyền hình VTV, báo Tuổi Trẻ, VnExpress ghi nhận hành trình bền bỉ của Rooted Together:\n- "Những lớp học bừng sáng nơi cổng trời Hà Giang" - Báo Tuổi Trẻ\n- "Mô hình thiện nguyện số hóa minh bạch 100%" - Chuyên mục Nhân Ái VnExpress\n- "Dòng nước ngọt cứu sống buôn làng hạn hán" - Phóng sự VTV1.',
    [IsPublished] = 1,
    [UpdatedAt] = SYSUTCDATETIME()
WHERE [Slug] = N'read-about-us';

PRINT N'[OK] Đã cập nhật 7 trang nội dung About Us.';
PRINT N'>>> HOÀN TẤT CẬP NHẬT DỮ LIỆU CHUẨN TOÀN BỘ CƠ SỞ DỮ LIỆU!';
GO
