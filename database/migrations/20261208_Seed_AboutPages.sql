USE [ContentDb];
GO

-- Add missing standard pages without changing existing editorial content or publication status.
INSERT INTO [dbo].[AboutPages] ([Slug], [Title], [Content], [IsPublished], [UpdatedAt])
SELECT seed.[Slug], seed.[Title], seed.[Content], 1, SYSUTCDATETIME()
FROM (VALUES
    (N'what-we-do', N'Chúng tôi làm gì', N'Give-AID kết nối người quyên góp, tổ chức triển khai và tình nguyện viên trong các chương trình cộng đồng.'),
    (N'our-mission', N'Sứ mệnh và tầm nhìn', N'Give-AID hỗ trợ các hoạt động thiện nguyện và giúp cộng đồng theo dõi việc đóng góp.'),
    (N'our-team', N'Đội ngũ của chúng tôi', N'Đội ngũ điều phối làm việc với đối tác và tình nguyện viên để hỗ trợ các chương trình.'),
    (N'career-with-us', N'Cơ hội đồng hành', N'Xem các chương trình đang mở để tìm cơ hội tình nguyện hoặc liên hệ với đội ngũ điều phối.'),
    (N'our-achievements', N'Kết quả hoạt động', N'Xem các chiến dịch và chương trình công khai để theo dõi tiến độ của từng hoạt động.'),
    (N'our-supporters', N'Những người đồng hành', N'Trang Đối tác giới thiệu các nhà tài trợ và tổ chức phi chính phủ đồng hành cùng Give-AID.'),
    (N'read-about-us', N'Tìm hiểu về chúng tôi', N'Trang Giới thiệu tập hợp thông tin về Give-AID, các chương trình và cách tham gia.')
) AS seed ([Slug], [Title], [Content])
WHERE NOT EXISTS (
    SELECT 1 FROM [dbo].[AboutPages] AS page WITH (UPDLOCK, HOLDLOCK)
    WHERE page.[Slug] = seed.[Slug]
);
GO
