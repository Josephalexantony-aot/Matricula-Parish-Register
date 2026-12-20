using System.Security.Claims;

namespace ParishNext.Api.Security;

/// <summary>The signed-in user for the current request (null outside requests, e.g. import or background jobs).</summary>
public class CurrentUser(IHttpContextAccessor http)
{
    public string? UserName => http.HttpContext?.User.Identity?.IsAuthenticated == true
        ? http.HttpContext.User.FindFirstValue(ClaimTypes.Name)
        : null;
}

public static class Policies
{
    public const string CanEdit = "CanEdit";
    public const string Admin = "Admin";
}
