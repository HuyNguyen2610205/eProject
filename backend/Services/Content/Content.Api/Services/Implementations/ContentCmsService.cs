using Content.Api.Data;
using Content.Api.Data.Entities;
using Content.Api.DTOs;
using Content.Api.Services.Interfaces;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace Content.Api.Services.Implementations;

public class ContentCmsService : IContentCmsService
{
    private readonly ContentDbContext _dbContext;
    private readonly ILogger<ContentCmsService> _logger;

    public ContentCmsService(
        ContentDbContext dbContext,
        ILogger<ContentCmsService> logger)
    {
        _dbContext = dbContext;
        _logger = logger;
    }

    #region About Pages
    public async Task<ApiResponse<List<AboutPageResponse>>> GetAllAboutPagesAsync(bool includeUnpublished = false)
    {
        var pages = await _dbContext.AboutPages
            .AsNoTracking()
            .Where(a => includeUnpublished || a.IsPublished)
            .OrderBy(a => a.Id)
            .Select(a => new AboutPageResponse
            {
                Id = a.Id,
                Slug = a.Slug,
                Title = a.Title,
                Content = a.Content,
                BannerUrl = a.BannerUrl,
                IsPublished = a.IsPublished,
                UpdatedAt = a.UpdatedAt
            })
            .ToListAsync();

        return ApiResponse<List<AboutPageResponse>>.Ok(pages);
    }

    public async Task<ApiResponse<AboutPageResponse>> GetAboutPageBySlugAsync(string slug)
    {
        var page = await _dbContext.AboutPages
            .AsNoTracking()
            .Where(a => a.Slug == slug.ToLower().Trim() && a.IsPublished)
            .Select(a => new AboutPageResponse
            {
                Id = a.Id,
                Slug = a.Slug,
                Title = a.Title,
                Content = a.Content,
                BannerUrl = a.BannerUrl,
                IsPublished = a.IsPublished,
                UpdatedAt = a.UpdatedAt
            })
            .FirstOrDefaultAsync();

        if (page == null)
        {
            return ApiResponse<AboutPageResponse>.Fail("Không tìm thấy nội dung trang giới thiệu.");
        }

        return ApiResponse<AboutPageResponse>.Ok(page);
    }

    public async Task<ApiResponse<AboutPageResponse>> UpdateAboutPageAsync(string slug, UpdateAboutPageRequest request, Guid? updatedBy = null)
    {
        var page = await _dbContext.AboutPages
            .FirstOrDefaultAsync(a => a.Slug == slug.ToLower().Trim());

        if (page == null)
        {
            return ApiResponse<AboutPageResponse>.Fail("Không tìm thấy trang cần cập nhật.");
        }

        page.Title = request.Title.Trim();
        page.Content = request.Content;
        page.BannerUrl = request.BannerUrl?.Trim();
        page.IsPublished = request.IsPublished;
        page.UpdatedAt = DateTime.UtcNow;
        page.UpdatedBy = updatedBy;

        await _dbContext.SaveChangesAsync();

        _logger.LogInformation("Đã cập nhật nội dung trang About Us: {Slug}", page.Slug);

        var response = new AboutPageResponse
        {
            Id = page.Id,
            Slug = page.Slug,
            Title = page.Title,
            Content = page.Content,
            BannerUrl = page.BannerUrl,
            IsPublished = page.IsPublished,
            UpdatedAt = page.UpdatedAt
        };

        return ApiResponse<AboutPageResponse>.Ok(response, "Cập nhật nội dung trang thành công.");
    }
    #endregion

    #region Partners
    public async Task<ApiResponse<List<PartnerResponse>>> GetAllPartnersAsync(bool includeInactive = false)
    {
        var query = _dbContext.Partners.AsNoTracking();
        if (!includeInactive)
        {
            query = query.Where(p => p.IsActive);
        }

        var partners = await query
            .OrderBy(p => p.DisplayOrder)
            .ThenBy(p => p.Name)
            .Select(p => new PartnerResponse
            {
                Id = p.Id,
                Name = p.Name,
                LogoUrl = p.LogoUrl,
                Website = p.Website,
                Description = p.Description,
                DisplayOrder = p.DisplayOrder,
                IsActive = p.IsActive,
                CreatedAt = p.CreatedAt
            })
            .ToListAsync();

        return ApiResponse<List<PartnerResponse>>.Ok(partners);
    }

    public async Task<ApiResponse<PartnerResponse>> CreatePartnerAsync(CreatePartnerRequest request)
    {
        var partner = new Partner
        {
            Name = request.Name.Trim(),
            LogoUrl = request.LogoUrl.Trim(),
            Website = request.Website?.Trim(),
            Description = request.Description?.Trim(),
            DisplayOrder = request.DisplayOrder,
            IsActive = request.IsActive,
            CreatedAt = DateTime.UtcNow
        };

        _dbContext.Partners.Add(partner);
        await _dbContext.SaveChangesAsync();

        var response = new PartnerResponse
        {
            Id = partner.Id,
            Name = partner.Name,
            LogoUrl = partner.LogoUrl,
            Website = partner.Website,
            Description = partner.Description,
            DisplayOrder = partner.DisplayOrder,
            IsActive = partner.IsActive,
            CreatedAt = partner.CreatedAt
        };

        return ApiResponse<PartnerResponse>.Ok(response, "Thêm đối tác thành công.");
    }

    public async Task<ApiResponse<PartnerResponse>> UpdatePartnerAsync(int id, UpdatePartnerRequest request)
    {
        var partner = await _dbContext.Partners.FindAsync(id);
        if (partner == null)
        {
            return ApiResponse<PartnerResponse>.Fail("Không tìm thấy đối tác.");
        }

        partner.Name = request.Name.Trim();
        partner.LogoUrl = request.LogoUrl.Trim();
        partner.Website = request.Website?.Trim();
        partner.Description = request.Description?.Trim();
        partner.DisplayOrder = request.DisplayOrder;
        partner.IsActive = request.IsActive;

        await _dbContext.SaveChangesAsync();

        var response = new PartnerResponse
        {
            Id = partner.Id,
            Name = partner.Name,
            LogoUrl = partner.LogoUrl,
            Website = partner.Website,
            Description = partner.Description,
            DisplayOrder = partner.DisplayOrder,
            IsActive = partner.IsActive,
            CreatedAt = partner.CreatedAt
        };

        return ApiResponse<PartnerResponse>.Ok(response, "Cập nhật đối tác thành công.");
    }

    public async Task<ApiResponse<bool>> DeletePartnerAsync(int id)
    {
        var partner = await _dbContext.Partners.FindAsync(id);
        if (partner == null)
        {
            return ApiResponse<bool>.Fail("Không tìm thấy đối tác.");
        }

        _dbContext.Partners.Remove(partner);
        await _dbContext.SaveChangesAsync();

        return ApiResponse<bool>.Ok(true, "Xóa đối tác thành công.");
    }
    #endregion

    #region Gallery
    public async Task<ApiResponse<List<GalleryResponse>>> GetAllGalleriesAsync(int? programmeId = null)
    {
        var query = _dbContext.Galleries
            .AsNoTracking()
            .Include(g => g.Programme)
            .AsQueryable();

        if (programmeId.HasValue && programmeId.Value > 0)
        {
            query = query.Where(g => g.ProgrammeId == programmeId.Value);
        }

        var galleries = await query
            .OrderBy(g => g.DisplayOrder)
            .ThenByDescending(g => g.CreatedAt)
            .Select(g => new GalleryResponse
            {
                Id = g.Id,
                ProgrammeId = g.ProgrammeId,
                ProgrammeTitle = g.Programme != null ? g.Programme.Title : null,
                Title = g.Title,
                ImageUrl = g.ImageUrl,
                Caption = g.Caption,
                DisplayOrder = g.DisplayOrder,
                CreatedAt = g.CreatedAt
            })
            .ToListAsync();

        return ApiResponse<List<GalleryResponse>>.Ok(galleries);
    }

    public async Task<ApiResponse<GalleryResponse>> CreateGalleryItemAsync(CreateGalleryRequest request)
    {
        const string missingProgramme = "Chương trình đã chọn không còn tồn tại. Vui lòng chọn lại chương trình.";
        string? programmeTitle = null;
        if (request.ProgrammeId is int programmeId)
        {
            programmeTitle = await _dbContext.Programmes
                .Where(p => p.Id == programmeId)
                .Select(p => p.Title)
                .FirstOrDefaultAsync();
            if (programmeTitle == null)
                return ApiResponse<GalleryResponse>.Fail(missingProgramme);
        }

        var gallery = new Gallery
        {
            ProgrammeId = request.ProgrammeId,
            Title = request.Title.Trim(),
            ImageUrl = request.ImageUrl.Trim(),
            Caption = request.Caption?.Trim(),
            DisplayOrder = request.DisplayOrder,
            CreatedAt = DateTime.UtcNow
        };

        _dbContext.Galleries.Add(gallery);
        try
        {
            await _dbContext.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when (ex.InnerException is SqlException { Number: 547 } sql &&
            sql.Message.Contains("FK_Galleries_Programmes_ProgrammeId", StringComparison.OrdinalIgnoreCase))
        {
            // The programme was deleted between the lookup and the insert.
            _dbContext.Entry(gallery).State = EntityState.Detached;
            return ApiResponse<GalleryResponse>.Fail(missingProgramme);
        }

        var response = new GalleryResponse
        {
            Id = gallery.Id,
            ProgrammeId = gallery.ProgrammeId,
            ProgrammeTitle = programmeTitle,
            Title = gallery.Title,
            ImageUrl = gallery.ImageUrl,
            Caption = gallery.Caption,
            DisplayOrder = gallery.DisplayOrder,
            CreatedAt = gallery.CreatedAt
        };

        return ApiResponse<GalleryResponse>.Ok(response, "Thêm hình ảnh vào thư viện thành công.");
    }

    public async Task<ApiResponse<bool>> DeleteGalleryItemAsync(int id)
    {
        var gallery = await _dbContext.Galleries.FindAsync(id);
        if (gallery == null)
        {
            return ApiResponse<bool>.Fail("Không tìm thấy hình ảnh.");
        }

        _dbContext.Galleries.Remove(gallery);
        await _dbContext.SaveChangesAsync();

        return ApiResponse<bool>.Ok(true, "Xóa hình ảnh thành công.");
    }
    #endregion
}
