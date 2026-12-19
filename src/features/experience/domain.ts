import { z } from "zod";

export const favoritePaths = ["/guide", "/identity", "/", "/daily", "/inbox", "/weekly", "/calendar", "/finance", "/reviews", "/progress", "/journal", "/skills", "/drive", "/search", "/projects", "/goals", "/tasks", "/habits", "/areas", "/settings"] as const;
export const defaultFavorites = ["/", "/daily", "/habits", "/calendar"];
export const nicknameInput = z.object({ nickname: z.string().trim().min(1).max(40).refine(value => !/[\u0000-\u001f\u007f]/u.test(value)), expectedVersion: z.coerce.number().int().positive() });
export const favoritesInput = z.object({ favorites: z.array(z.enum(favoritePaths)).min(1).max(4).refine(values => new Set(values).size === values.length), expectedVersion: z.coerce.number().int().positive() });
export function mobileFavorites(values: unknown): string[] {
  const parsed = favoritesInput.shape.favorites.safeParse(values);
  return parsed.success ? parsed.data : [...defaultFavorites];
}
export function greeting(nickname: string | null, timezone: string, now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "2-digit", hourCycle: "h23" }).format(now));
  const period = hour < 5 || hour >= 18 ? "Boa noite" : hour < 12 ? "Bom dia" : "Boa tarde";
  return nickname ? `${period}, ${nickname}.` : `${period}.`;
}
