using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using GiveAid.Shared;
using Identity.Api.Data;
using Identity.Api.Data.Entities;
using Identity.Api.DTOs.Requests;
using Identity.Api.DTOs.Responses;
using Identity.Api.Services.Interfaces;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;

namespace Identity.Api.Services.Implementations;

public class AuthService : IAuthService
{
    private const string GenericResendVerificationMessage =
        "Nếu email tồn tại và chưa được xác thực, liên kết xác thực mới sẽ được gửi đến hộp thư của bạn.";
    private const string GenericForgotPasswordMessage =
        "Nếu email này tồn tại trong hệ thống, hướng dẫn đặt lại mật khẩu đã được gửi đến hộp thư của bạn.";

    private static readonly object RateLimitLock = new();

    private readonly UserManager<ApplicationUser> _userManager;
    private readonly SignInManager<ApplicationUser> _signInManager;
    private readonly RoleManager<ApplicationRole> _roleManager;
    private readonly ITokenService _tokenService;
    private readonly AppIdentityDbContext _dbContext;
    private readonly INotificationClient _notificationClient;
    private readonly ILogger<AuthService> _logger;
    private readonly IWebHostEnvironment _environment;
    private readonly IMemoryCache _memoryCache;
    private readonly IConfiguration _configuration;
    private readonly string _frontendBaseUrl;

    public AuthService(
        UserManager<ApplicationUser> userManager,
        SignInManager<ApplicationUser> signInManager,
        RoleManager<ApplicationRole> roleManager,
        ITokenService _tokenService,
        AppIdentityDbContext dbContext,
        INotificationClient notificationClient,
        IWebHostEnvironment environment,
        IMemoryCache memoryCache,
        IOptions<AppOptions> appOptions,
        IConfiguration configuration,
        ILogger<AuthService> logger)
    {
        _userManager = userManager;
        _signInManager = signInManager;
        _roleManager = roleManager;
        this._tokenService = _tokenService;
        _dbContext = dbContext;
        _notificationClient = notificationClient;
        _environment = environment;
        _memoryCache = memoryCache;
        _configuration = configuration;
        _logger = logger;
        _frontendBaseUrl = AppOptions.ResolveFrontendBaseUrl(
            appOptions.Value.FrontendBaseUrl,
            configuration["FRONTEND_BASE_URL"],
            environment.IsDevelopment());
    }

    public async Task<ApiResponse<RegisterResponse>> RegisterAsync(RegisterRequest request)
    {
        var cleanEmail = request.Email.Trim();
        var cleanFullName = request.FullName.Trim();

        // 1. Kiểm tra email đã tồn tại hay chưa
        var existingUser = await _userManager.FindByEmailAsync(cleanEmail);
        if (existingUser != null)
        {
            _logger.LogWarning("Đăng ký thất bại: Email đã tồn tại trong hệ thống.");
            return ApiResponse<RegisterResponse>.Fail("Email này đã được sử dụng.");
        }

        // 2. Tạo tài khoản người dùng mới ở trạng thái chưa xác thực và đồng bộ Outbox trong cùng transaction
        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = cleanEmail,
            Email = cleanEmail,
            FullName = cleanFullName,
            Occupation = request.Occupation?.Trim(),
            EmailConfirmed = false,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };

        await using var transaction = _dbContext.Database.IsRelational()
            ? await _dbContext.Database.BeginTransactionAsync()
            : null;

        try
        {
            var result = await _userManager.CreateAsync(user, request.Password);
            if (!result.Succeeded)
            {
                var errors = result.Errors.Select(e => e.Description).ToList();
                _logger.LogWarning("Đăng ký tài khoản thất bại với {ErrorCount} lỗi kiểm tra.", errors.Count);
                return ApiResponse<RegisterResponse>.Fail("Đăng ký tài khoản thất bại.", errors);
            }

            // 3. Đảm bảo role "User" tồn tại và gán cho tài khoản mới
            const string defaultRole = "User";
            if (!await _roleManager.RoleExistsAsync(defaultRole))
            {
                await _roleManager.CreateAsync(new ApplicationRole(defaultRole, "Người dùng thông thường"));
            }
            var roleResult = await _userManager.AddToRoleAsync(user, defaultRole);
            if (!roleResult.Succeeded)
            {
                var errors = roleResult.Errors.Select(e => e.Description).ToList();
                return ApiResponse<RegisterResponse>.Fail("Không thể gán vai trò mặc định cho tài khoản.", errors);
            }

            // 4. Tạo token xác thực và đẩy sự kiện vào Outbox trong cùng transaction (không cấp JWT khi chưa xác thực)
            var verificationToken = await _userManager.GenerateEmailConfirmationTokenAsync(user);
            var confirmationLink = AppOptions.BuildVerifyEmailUrl(_frontendBaseUrl, user.Id, verificationToken);

            await _notificationClient.SendVerificationEmailAsync(
                user.Id,
                user.Email!,
                user.FullName,
                verificationToken,
                confirmationLink,
                saveChanges: false);

            await _dbContext.SaveChangesAsync();

            if (transaction != null)
            {
                await transaction.CommitAsync();
            }
        }
        catch (Exception ex)
        {
            if (transaction != null)
            {
                await transaction.RollbackAsync();
            }

            _logger.LogError(ex, "Đăng ký tài khoản hoặc ghi sự kiện xác thực email thất bại cho UserId {UserId}.", user.Id);
            return ApiResponse<RegisterResponse>.Fail("Không thể hoàn tất đăng ký và khởi tạo xác thực email. Vui lòng thử lại sau.");
        }

        _logger.LogInformation("Người dùng (UserId: {UserId}) đã đăng ký tài khoản ở trạng thái chờ xác thực email.", user.Id);

        var response = new RegisterResponse
        {
            UserId = user.Id,
            Email = user.Email ?? cleanEmail,
            FullName = user.FullName ?? cleanFullName,
            EmailConfirmed = false,
            RequiresEmailVerification = true
        };

        return ApiResponse<RegisterResponse>.Ok(
            response,
            "Đăng ký tài khoản thành công! Vui lòng kiểm tra hộp thư để xác thực email trước khi đăng nhập.");
    }

    public async Task<ApiResponse<AuthResponse>> LoginAsync(LoginRequest request, string? ipAddress = null)
    {
        // 1. Tìm tài khoản theo Email
        var user = await _userManager.FindByEmailAsync(request.Email.Trim());
        if (user == null)
        {
            _logger.LogWarning("Đăng nhập thất bại: Tài khoản không tồn tại. IP: {IpAddress}", ipAddress);
            return ApiResponse<AuthResponse>.Fail("Email hoặc mật khẩu không chính xác.");
        }

        // 2. Kiểm tra tài khoản có bị vô hiệu hóa không
        if (!user.IsActive)
        {
            _logger.LogWarning("Đăng nhập thất bại: Tài khoản (UserId: {UserId}) đã bị vô hiệu hóa. IP: {IpAddress}", user.Id, ipAddress);
            return ApiResponse<AuthResponse>.Fail("Tài khoản của bạn đã bị vô hiệu hóa.");
        }

        // 3. Kiểm tra mật khẩu kèm ghi nhận đăng nhập thất bại / Lockout theo ASP.NET Core Identity
        var signInResult = await _signInManager.CheckPasswordSignInAsync(user, request.Password, lockoutOnFailure: true);
        if (signInResult.IsLockedOut)
        {
            _logger.LogWarning("Đăng nhập bị chặn: Tài khoản (UserId: {UserId}) đang bị khóa tạm thời (Lockout). IP: {IpAddress}", user.Id, ipAddress);
            return ApiResponse<AuthResponse>.Fail(
                "Tài khoản của bạn đã bị tạm khóa do đăng nhập sai quá số lần quy định. Vui lòng thử lại sau ít phút.",
                new List<string> { "ACCOUNT_LOCKED" });
        }

        if (!signInResult.Succeeded)
        {
            _logger.LogWarning("Đăng nhập thất bại: Mật khẩu không chính xác cho UserId {UserId}. IP: {IpAddress}", user.Id, ipAddress);
            return ApiResponse<AuthResponse>.Fail("Email hoặc mật khẩu không chính xác.");
        }

        // 4. Bắt buộc xác thực email trước khi cấp JWT / Refresh Token
        if (!user.EmailConfirmed)
        {
            _logger.LogWarning("Đăng nhập bị từ chối: Tài khoản (UserId: {UserId}) chưa xác thực email. IP: {IpAddress}", user.Id, ipAddress);
            return ApiResponse<AuthResponse>.Fail(
                "Email của bạn chưa được xác thực. Vui lòng kiểm tra hộp thư hoặc yêu cầu gửi lại email xác thực.",
                new List<string> { "EMAIL_NOT_CONFIRMED" });
        }

        // 5. Lấy danh sách Roles và Permissions hiệu lực
        var roles = await _userManager.GetRolesAsync(user);
        var permissions = await GetUserPermissionsAsync(user);

        // 6. Sinh JWT Access Token & Refresh Token
        var (accessToken, accessExpiresAt, jti) = await _tokenService.GenerateAccessTokenAsync(user, roles, permissions);
        var refreshToken = _tokenService.GenerateRefreshToken(user.Id, jti, ipAddress);

        _dbContext.RefreshTokens.Add(refreshToken);
        await _dbContext.SaveChangesAsync();

        _logger.LogInformation("Người dùng (UserId: {UserId}) đã đăng nhập thành công từ IP {IpAddress}.", user.Id, ipAddress);

        var response = new AuthResponse
        {
            UserId = user.Id,
            Email = user.Email ?? string.Empty,
            FullName = user.FullName ?? string.Empty,
            Roles = roles.ToList(),
            Permissions = permissions,
            AccessToken = accessToken,
            RefreshToken = refreshToken.Token,
            AccessTokenExpiresAt = accessExpiresAt,
            RefreshTokenExpiresAt = refreshToken.ExpiryDate
        };

        return ApiResponse<AuthResponse>.Ok(response, "Đăng nhập thành công.");
    }

    public async Task<ApiResponse<AuthResponse>> RefreshTokenAsync(string refreshToken, string? accessToken = null, string? ipAddress = null)
    {
        if (string.IsNullOrWhiteSpace(refreshToken))
        {
            return ApiResponse<AuthResponse>.Fail("RefreshToken không tồn tại hoặc bị thiếu.");
        }

        // 1. Tìm Refresh Token trong Database
        var savedRefreshToken = await _dbContext.RefreshTokens
            .Include(r => r.User)
            .FirstOrDefaultAsync(r => r.Token == refreshToken);

        if (savedRefreshToken == null)
        {
            return ApiResponse<AuthResponse>.Fail("RefreshToken không tồn tại.");
        }

        // 2. Phát hiện tái sử dụng Token (Token Reuse): thu hồi toàn bộ phiên của user
        if (savedRefreshToken.IsUsed)
        {
            _logger.LogWarning("Cảnh báo bảo mật: Phát hiện tái sử dụng RefreshToken cho UserId {UserId} từ IP {IpAddress}. Đang thu hồi toàn bộ phiên.",
                savedRefreshToken.UserId, ipAddress);
            await RevokeAllTokensAsync(savedRefreshToken.UserId, ipAddress);
            return ApiResponse<AuthResponse>.Fail(
                "Phát hiện tái sử dụng RefreshToken. Toàn bộ phiên đăng nhập đã bị thu hồi vì lý do bảo mật.",
                new List<string> { "TOKEN_REUSE_DETECTED" });
        }

        if (savedRefreshToken.IsRevoked)
        {
            return ApiResponse<AuthResponse>.Fail("RefreshToken đã bị thu hồi.");
        }

        if (savedRefreshToken.ExpiryDate < DateTime.UtcNow)
        {
            return ApiResponse<AuthResponse>.Fail("RefreshToken đã hết hạn.");
        }

        // 3. Nếu client gửi kèm expired AccessToken, đối chiếu chặt UserId và Jti
        if (!string.IsNullOrWhiteSpace(accessToken))
        {
            var principal = _tokenService.GetPrincipalFromExpiredToken(accessToken);
            if (principal == null)
            {
                return ApiResponse<AuthResponse>.Fail("AccessToken không hợp lệ.");
            }

            var userIdClaim = principal.FindFirst(JwtRegisteredClaimNames.Sub) ?? principal.FindFirst(ClaimTypes.NameIdentifier);
            var jtiClaim = principal.FindFirst(JwtRegisteredClaimNames.Jti);

            if (userIdClaim == null || !Guid.TryParse(userIdClaim.Value, out var tokenUserId) || jtiClaim == null ||
                tokenUserId != savedRefreshToken.UserId || savedRefreshToken.JwtId != jtiClaim.Value)
            {
                return ApiResponse<AuthResponse>.Fail("RefreshToken không khớp với AccessToken hiện tại.");
            }
        }

        var user = savedRefreshToken.User;
        if (user == null || !user.IsActive)
        {
            return ApiResponse<AuthResponse>.Fail("Người dùng không hợp lệ hoặc đã bị khóa.");
        }

        if (!user.EmailConfirmed)
        {
            return ApiResponse<AuthResponse>.Fail("Tài khoản chưa xác thực email.");
        }

        // 4. Đánh dấu Refresh Token cũ đã sử dụng (Token Rotation)
        savedRefreshToken.IsUsed = true;

        // 5. Sinh cặp Token mới
        var roles = await _userManager.GetRolesAsync(user);
        var permissions = await GetUserPermissionsAsync(user);
        var (newAccessToken, accessExpiresAt, newJti) = await _tokenService.GenerateAccessTokenAsync(user, roles, permissions);
        var newRefreshToken = _tokenService.GenerateRefreshToken(user.Id, newJti, ipAddress);

        savedRefreshToken.ReplacedByToken = newRefreshToken.Token;
        _dbContext.RefreshTokens.Add(newRefreshToken);

        await _dbContext.SaveChangesAsync();

        var response = new AuthResponse
        {
            UserId = user.Id,
            Email = user.Email ?? string.Empty,
            FullName = user.FullName ?? string.Empty,
            Roles = roles.ToList(),
            Permissions = permissions,
            AccessToken = newAccessToken,
            RefreshToken = newRefreshToken.Token,
            AccessTokenExpiresAt = accessExpiresAt,
            RefreshTokenExpiresAt = newRefreshToken.ExpiryDate
        };

        return ApiResponse<AuthResponse>.Ok(response, "Làm mới Token thành công.");
    }

    public async Task<ApiResponse<bool>> RevokeTokenAsync(string refreshToken, string? ipAddress = null)
    {
        var token = await _dbContext.RefreshTokens.FirstOrDefaultAsync(r => r.Token == refreshToken);
        if (token == null)
        {
            _logger.LogWarning("Thu hồi token thất bại: RefreshToken không tồn tại. IP: {IpAddress}", ipAddress);
            return ApiResponse<bool>.Fail("RefreshToken không tồn tại.");
        }

        if (!token.IsActive)
        {
            _logger.LogWarning("Thu hồi token thất bại: RefreshToken của UserId {UserId} đã hết hạn hoặc bị thu hồi trước đó. IP: {IpAddress}", token.UserId, ipAddress);
            return ApiResponse<bool>.Fail("RefreshToken không còn hoạt động hoặc đã bị thu hồi.");
        }

        token.IsRevoked = true;
        token.RevokedAt = DateTime.UtcNow;

        await _dbContext.SaveChangesAsync();

        _logger.LogInformation("Người dùng (UserId: {UserId}) đã đăng xuất/thu hồi RefreshToken thành công từ IP {IpAddress}.", token.UserId, ipAddress);

        return ApiResponse<bool>.Ok(true, "Thu hồi Token thành công.");
    }

    public async Task<ApiResponse<bool>> RevokeAllTokensAsync(Guid userId, string? ipAddress = null)
    {
        var activeTokens = await _dbContext.RefreshTokens
            .Where(r => r.UserId == userId && !r.IsRevoked && !r.IsUsed && r.ExpiryDate > DateTime.UtcNow)
            .ToListAsync();

        if (activeTokens.Count == 0)
        {
            _logger.LogInformation("Yêu cầu Logout-all của UserId {UserId} hoàn tất: Không có phiên làm việc nào đang hoạt động.", userId);
            return ApiResponse<bool>.Ok(true, "Không có phiên đăng nhập nào đang hoạt động.");
        }

        var utcNow = DateTime.UtcNow;
        foreach (var token in activeTokens)
        {
            token.IsRevoked = true;
            token.RevokedAt = utcNow;
        }

        await _dbContext.SaveChangesAsync();

        _logger.LogInformation("Người dùng (UserId: {UserId}) đã đăng xuất khỏi toàn bộ {Count} thiết bị từ IP {IpAddress}.", userId, activeTokens.Count, ipAddress);

        return ApiResponse<bool>.Ok(true, $"Đã đăng xuất thành công khỏi tất cả {activeTokens.Count} thiết bị.");
    }

    private async Task<List<string>> GetUserPermissionsAsync(ApplicationUser user)
    {
        // 1. Lấy danh sách Roles của user
        var userRoles = await _userManager.GetRolesAsync(user);
        var roleIds = await _roleManager.Roles
            .Where(r => userRoles.Contains(r.Name!))
            .Select(r => r.Id)
            .ToListAsync();

        // 2. Lấy permissions từ roles
        var rolePermissions = await _dbContext.RolePermissions
            .Where(rp => roleIds.Contains(rp.RoleId))
            .Select(rp => rp.Permission.Code)
            .Distinct()
            .ToListAsync();

        // 3. Lấy user permissions (override)
        var userPermissions = await _dbContext.UserPermissions
            .Include(up => up.Permission)
            .Where(up => up.UserId == user.Id)
            .ToListAsync();

        var grantedUserPerms = userPermissions.Where(up => up.IsGranted).Select(up => up.Permission.Code);
        var revokedUserPerms = userPermissions.Where(up => !up.IsGranted).Select(up => up.Permission.Code).ToHashSet();

        // 4. Tổng hợp quyền hiệu lực: (Role Perms + Granted Perms) - Revoked Perms
        var finalPermissions = rolePermissions
            .Union(grantedUserPerms)
            .Where(p => !revokedUserPerms.Contains(p))
            .Distinct()
            .ToList();

        return finalPermissions;
    }

    public async Task<ApiResponse<UserProfileResponse>> GetProfileAsync(Guid userId)
    {
        var user = await _userManager.FindByIdAsync(userId.ToString());
        if (user == null)
        {
            return ApiResponse<UserProfileResponse>.Fail("Không tìm thấy thông tin người dùng.");
        }

        var roles = await _userManager.GetRolesAsync(user);
        var permissions = await GetUserPermissionsAsync(user);

        var response = new UserProfileResponse
        {
            UserId = user.Id,
            Email = user.Email ?? string.Empty,
            EmailConfirmed = user.EmailConfirmed,
            FullName = user.FullName ?? string.Empty,
            PhoneNumber = user.PhoneNumber,
            AvatarUrl = user.AvatarUrl,
            Occupation = user.Occupation,
            Roles = roles.ToList(),
            Permissions = permissions,
            CreatedAt = DateTime.SpecifyKind(user.CreatedAt, DateTimeKind.Utc),
            UpdatedAt = user.UpdatedAt
        };

        return ApiResponse<UserProfileResponse>.Ok(response, "Lấy thông tin cá nhân thành công.");
    }

    public async Task<ApiResponse<UserProfileResponse>> UpdateProfileAsync(Guid userId, UpdateProfileRequest request)
    {
        var user = await _userManager.FindByIdAsync(userId.ToString());
        if (user == null)
        {
            return ApiResponse<UserProfileResponse>.Fail("Không tìm thấy thông tin người dùng.");
        }

        if (!user.IsActive)
        {
            return ApiResponse<UserProfileResponse>.Fail("Tài khoản của bạn đã bị vô hiệu hóa.");
        }

        user.FullName = request.FullName.Trim();
        user.PhoneNumber = string.IsNullOrWhiteSpace(request.PhoneNumber) ? null : request.PhoneNumber.Trim();
        if (request.AvatarUrlProvided)
            user.AvatarUrl = string.IsNullOrWhiteSpace(request.AvatarUrl) ? null : request.AvatarUrl.Trim();
        user.Occupation = string.IsNullOrWhiteSpace(request.Occupation) ? null : request.Occupation.Trim();
        user.UpdatedAt = DateTime.UtcNow;

        var result = await _userManager.UpdateAsync(user);
        if (!result.Succeeded)
        {
            var errors = result.Errors.Select(e => e.Description).ToList();
            _logger.LogWarning("Cập nhật profile cho UserId {UserId} thất bại: {Errors}", userId, string.Join("; ", errors));
            return ApiResponse<UserProfileResponse>.Fail("Cập nhật thông tin cá nhân thất bại.", errors);
        }

        _logger.LogInformation("Người dùng {Email} (UserId: {UserId}) đã cập nhật thông tin cá nhân thành công.", user.Email, user.Id);

        var roles = await _userManager.GetRolesAsync(user);
        var permissions = await GetUserPermissionsAsync(user);

        var response = new UserProfileResponse
        {
            UserId = user.Id,
            Email = user.Email ?? string.Empty,
            EmailConfirmed = user.EmailConfirmed,
            FullName = user.FullName ?? string.Empty,
            PhoneNumber = user.PhoneNumber,
            AvatarUrl = user.AvatarUrl,
            Occupation = user.Occupation,
            Roles = roles.ToList(),
            Permissions = permissions,
            CreatedAt = DateTime.SpecifyKind(user.CreatedAt, DateTimeKind.Utc),
            UpdatedAt = user.UpdatedAt
        };

        return ApiResponse<UserProfileResponse>.Ok(response, "Cập nhật thông tin cá nhân thành công.");
    }

    public async Task<ApiResponse<bool>> ChangePasswordAsync(Guid userId, ChangePasswordRequest request)
    {
        var user = await _userManager.FindByIdAsync(userId.ToString());
        if (user == null)
        {
            return ApiResponse<bool>.Fail("Không tìm thấy thông tin người dùng.");
        }

        if (!user.IsActive)
        {
            return ApiResponse<bool>.Fail("Tài khoản của bạn đã bị vô hiệu hóa.");
        }

        var result = await _userManager.ChangePasswordAsync(user, request.CurrentPassword, request.NewPassword);
        if (!result.Succeeded)
        {
            var errors = result.Errors.Select(e => e.Description).ToList();
            _logger.LogWarning("Đổi mật khẩu cho UserId {UserId} thất bại: {Errors}", userId, string.Join("; ", errors));
            return ApiResponse<bool>.Fail("Đổi mật khẩu thất bại. Vui lòng kiểm tra lại mật khẩu hiện tại.", errors);
        }

        user.UpdatedAt = DateTime.UtcNow;
        await _userManager.UpdateAsync(user);

        // BIZ-21: Thu hồi toàn bộ Refresh Token của mọi phiên/thiết bị sau khi đổi mật khẩu thành công
        await RevokeAllTokensAsync(user.Id);

        _logger.LogInformation("Người dùng (UserId: {UserId}) đã đổi mật khẩu thành công và thu hồi toàn bộ phiên.", user.Id);

        return ApiResponse<bool>.Ok(true, "Đổi mật khẩu thành công. Vui lòng đăng nhập lại.");
    }

    public async Task<ApiResponse<object>> ForgotPasswordAsync(ForgotPasswordRequest request)
    {
        var cleanEmail = request.Email.Trim();
        var normalizedEmail = cleanEmail.ToUpperInvariant();

        if (IsEmailActionRateLimited("forgot-password", normalizedEmail))
        {
            return ApiResponse<object>.Fail(
                "Bạn đã yêu cầu đặt lại mật khẩu quá nhiều lần. Vui lòng thử lại sau ít phút.",
                new List<string> { "RATE_LIMITED" });
        }

        var user = await _userManager.FindByEmailAsync(cleanEmail);

        // Tuân thủ bảo mật OWASP: Chống Account Enumeration (không tiết lộ email có tồn tại hay không)
        if (user == null || !user.IsActive)
        {
            _logger.LogInformation("ForgotPassword: Yêu cầu đặt lại mật khẩu cho tài khoản không tồn tại hoặc đã bị vô hiệu hóa.");
            return ApiResponse<object>.Ok(
                new { message = GenericForgotPasswordMessage },
                GenericForgotPasswordMessage);
        }

        // Sinh Reset Password Token an toàn từ ASP.NET Core Identity Data Protection Provider
        var token = await _userManager.GeneratePasswordResetTokenAsync(user);
        var resetLink = AppOptions.BuildResetPasswordUrl(_frontendBaseUrl, user.Email!, token);

        _logger.LogInformation("Đã khởi tạo yêu cầu đặt lại mật khẩu cho UserId {UserId}.", user.Id);

        // Đưa sự kiện đặt lại mật khẩu vào Transactional Outbox
        try
        {
            await _notificationClient.SendPasswordResetEmailAsync(user.Email!, user.FullName, token, resetLink);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Không thể ghi sự kiện đặt lại mật khẩu vào Outbox cho UserId {UserId}.", user.Id);
            return ApiResponse<object>.Fail("Không thể xử lý yêu cầu đặt lại mật khẩu lúc này. Vui lòng thử lại sau.");
        }

        return ApiResponse<object>.Ok(
            new { message = GenericForgotPasswordMessage },
            GenericForgotPasswordMessage);
    }

    public async Task<ApiResponse<bool>> ResetPasswordAsync(ResetPasswordRequest request)
    {
        var cleanEmail = request.Email.Trim();
        var user = await _userManager.FindByEmailAsync(cleanEmail);

        if (user == null || !user.IsActive)
        {
            return ApiResponse<bool>.Fail("Liên kết hoặc mã đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.");
        }

        var result = await _userManager.ResetPasswordAsync(user, request.Token, request.NewPassword);
        if (!result.Succeeded)
        {
            var errors = result.Errors.Select(e => e.Description).ToList();
            _logger.LogWarning("Đặt lại mật khẩu cho UserId {UserId} thất bại.", user.Id);
            return ApiResponse<bool>.Fail("Đặt lại mật khẩu thất bại. Mã xác thực có thể không hợp lệ hoặc đã hết hạn.", errors);
        }

        user.UpdatedAt = DateTime.UtcNow;
        await _userManager.UpdateAsync(user);

        // Thu hồi toàn bộ Refresh Token của user để buộc đăng nhập lại
        await RevokeAllTokensAsync(user.Id);

        _logger.LogInformation("Người dùng (UserId: {UserId}) đã đặt lại mật khẩu thành công. Đã thu hồi toàn bộ phiên đăng nhập cũ.", user.Id);

        return ApiResponse<bool>.Ok(true, "Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại bằng mật khẩu mới.");
    }

    public async Task<ApiResponse<bool>> VerifyEmailAsync(VerifyEmailRequest request)
    {
        if (request.UserId == Guid.Empty || string.IsNullOrWhiteSpace(request.Token))
        {
            return ApiResponse<bool>.Fail("Liên kết xác thực không hợp lệ hoặc thiếu thông tin.");
        }

        var user = await _userManager.FindByIdAsync(request.UserId.ToString());
        if (user == null || !user.IsActive)
        {
            return ApiResponse<bool>.Fail("Liên kết xác thực không hợp lệ hoặc đã hết hạn.");
        }

        if (user.EmailConfirmed)
        {
            return ApiResponse<bool>.Fail(
                "Email này đã được xác thực trước đó hoặc liên kết không còn hiệu lực.",
                new List<string> { "EMAIL_ALREADY_CONFIRMED" });
        }

        var result = await _userManager.ConfirmEmailAsync(user, request.Token.Trim());
        if (!result.Succeeded)
        {
            var errors = result.Errors.Select(e => e.Description).ToList();
            _logger.LogWarning("Xác thực email cho UserId {UserId} thất bại.", user.Id);
            return ApiResponse<bool>.Fail("Xác thực email thất bại. Liên kết không hợp lệ hoặc đã hết hạn.", errors);
        }

        user.UpdatedAt = DateTime.UtcNow;
        await _userManager.UpdateAsync(user);
        await _userManager.UpdateSecurityStampAsync(user);

        _logger.LogInformation("Người dùng (UserId: {UserId}) đã xác thực email thành công.", user.Id);

        return ApiResponse<bool>.Ok(true, "Xác thực email thành công. Bạn có thể đăng nhập ngay bây giờ.");
    }

    public async Task<ApiResponse<object>> ResendVerificationEmailAsync(ResendVerificationEmailRequest request)
    {
        var cleanEmail = request.Email.Trim();
        var normalizedEmail = cleanEmail.ToUpperInvariant();

        // Kiểm tra giới hạn tần suất theo email trước khi kiểm tra sự tồn tại để tránh Account Enumeration
        if (IsEmailActionRateLimited("resend-verification", normalizedEmail))
        {
            return ApiResponse<object>.Fail(
                "Bạn đã yêu cầu gửi lại email xác thực quá nhiều lần. Vui lòng thử lại sau ít phút.",
                new List<string> { "RATE_LIMITED" });
        }

        var user = await _userManager.FindByEmailAsync(cleanEmail);

        // Tuân thủ bảo mật OWASP: Response giống hệt nhau dù email tồn tại, bị khóa hay đã xác thực
        if (user == null || !user.IsActive || user.EmailConfirmed)
        {
            _logger.LogInformation("ResendVerificationEmail: Yêu cầu gửi lại không phát sinh email (không tồn tại, bị khóa hoặc đã xác thực).");
            return ApiResponse<object>.Ok(
                new { message = GenericResendVerificationMessage },
                GenericResendVerificationMessage);
        }

        var token = await _userManager.GenerateEmailConfirmationTokenAsync(user);
        var confirmationLink = AppOptions.BuildVerifyEmailUrl(_frontendBaseUrl, user.Id, token);

        _logger.LogInformation("Đã khởi tạo lại yêu cầu xác thực email cho UserId {UserId}.", user.Id);

        // Đưa sự kiện xác thực vào Transactional Outbox
        try
        {
            await _notificationClient.SendVerificationEmailAsync(
                user.Id,
                user.Email!,
                user.FullName,
                token,
                confirmationLink);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Không thể ghi sự kiện gửi lại xác thực email vào Outbox cho UserId {UserId}.", user.Id);
            return ApiResponse<object>.Fail("Không thể gửi lại email xác thực lúc này. Vui lòng thử lại sau.");
        }

        return ApiResponse<object>.Ok(
            new { message = GenericResendVerificationMessage },
            GenericResendVerificationMessage);
    }

    private bool IsEmailActionRateLimited(string actionKey, string normalizedEmail)
    {
        var permitLimit = _configuration.GetValue<int?>("RateLimiting:EmailActionPermitLimit") ?? 3;
        var windowMinutes = _configuration.GetValue<int?>("RateLimiting:EmailActionWindowMinutes") ?? 5;
        if (permitLimit <= 0 || windowMinutes <= 0)
        {
            return false;
        }

        var hashBytes = SHA256.HashData(Encoding.UTF8.GetBytes(normalizedEmail));
        var cacheKey = $"email-rl:{actionKey}:{Convert.ToHexString(hashBytes)}";
        var now = DateTimeOffset.UtcNow;

        lock (RateLimitLock)
        {
            var timestamps = _memoryCache.Get<List<DateTimeOffset>>(cacheKey) ?? new List<DateTimeOffset>();
            var cutoff = now.AddMinutes(-windowMinutes);
            timestamps = timestamps.Where(t => t > cutoff).ToList();

            if (timestamps.Count >= permitLimit)
            {
                _memoryCache.Set(cacheKey, timestamps, TimeSpan.FromMinutes(windowMinutes));
                return true;
            }

            timestamps.Add(now);
            _memoryCache.Set(cacheKey, timestamps, TimeSpan.FromMinutes(windowMinutes));
            return false;
        }
    }
}
