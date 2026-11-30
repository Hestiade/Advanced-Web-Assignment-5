// İrem AYRANPINAR — 2300005623
import { z } from "zod";

export const Credentials = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(8),
});

export function problem(error: string) {
  return { error, issues: [] };
}

export function validationProblem(error: z.ZodError) {
  return {
    error: "validation failed",
    issues: error.issues.map(({ path, message }) => ({ path, message })),
  };
}

export const TaskBody = z.object({
  title: z.string().trim().min(1).max(100),
  status: z.enum(["todo", "in-progress", "done"]).default("todo"),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const TaskId = z.string().regex(/^\d+$/).transform(Number).pipe(
  z.number().int().min(1),
);

export const ListQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(["todo", "in-progress", "done"]).optional(),
});
