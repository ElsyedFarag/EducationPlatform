using EducationPlatform.Domain.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace EducationPlatform.API.Realtime;

/// One hub for the whole app. It only ever sends "something changed" hints, so it has no client-callable methods:
/// every real read still goes through the normal, authorised REST endpoints.
[Authorize]
public class AppHub : Hub
{
    public static string RoleGroup(string role) => $"role:{role}";

    public override async Task OnConnectedAsync()
    {
        foreach (var role in new[] { Roles.Teacher, Roles.Student, Roles.Parent })
            if (Context.User?.IsInRole(role) == true)
                await Groups.AddToGroupAsync(Context.ConnectionId, RoleGroup(role));
        await base.OnConnectedAsync();
    }
}
