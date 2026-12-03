import type { User } from "./types";

export function authDestination(user: User, next: string | null) {
  const staff = user.roles.some(({ role }) =>
    ["SUPER_ADMIN", "ADMIN", "INVENTORY_MANAGER", "ORDER_MANAGER"].includes(role.name),
  );
  if (staff) return "/admin";
  if (next?.startsWith("/") && !next.startsWith("//") && !next.includes("\\") &&
      next !== "/admin" && !next.startsWith("/admin/")) return next;
  return "/account";
}
