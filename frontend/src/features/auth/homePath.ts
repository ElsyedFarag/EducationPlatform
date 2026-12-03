export function homePath(roles: string[]): string {
  if (roles.includes("Teacher")) return "/admin";
  if (roles.includes("Student")) return "/student";
  if (roles.includes("Parent")) return "/parent";
  return "/login";
}
