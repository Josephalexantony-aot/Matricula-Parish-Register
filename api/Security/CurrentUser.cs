using System.Security.Claims;

namespace Cdms.Api.Security;

/// <summary>"Administrator" while the administrator pages are unlocked in this browser; otherwise null (there is no sign-in).</summary>
public class CurrentUser(IHttpContextAccessor http)
{
    public string? UserName => http.HttpContext?.User.Identity?.IsAuthenticated == true
        ? http.HttpContext.User.FindFirstValue(ClaimTypes.Name)
        : null;
}

public static class Policies
{
    public const string Admin = "Admin";
}
