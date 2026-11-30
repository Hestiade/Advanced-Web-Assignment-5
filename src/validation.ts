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
