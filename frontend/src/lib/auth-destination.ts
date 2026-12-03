import type { User } from "./types";

export function authDestination(user: User, next: string | null) {
  const staff = user.roles.some(({ role }) =>
    ["SUPER_ADMIN", "SELLER",].includes(role.name),
  );
  if (staff) return "/admin";
  if (next?.startsWith("/") && !next.startsWith("//") && !next.includes("\\") &&
      next !== "/admin" && !next.startsWith("/admin/")) return next;
  return "/account";
}
