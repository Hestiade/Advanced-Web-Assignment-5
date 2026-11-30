// İrem AYRANPINAR
// 2300005623

import { Hono } from "hono";
import type { Db } from "./db.ts";
import { eq } from "drizzle-orm";
import {
  checkPassword,
  createSession,
  type Env,
  hashPassword,
  requireAuth,
} from "./auth.ts";
import { users } from "./schema.ts";
import { Credentials, problem, validationProblem } from "./validation.ts";

/** Build the whole application around a database, so tests can give it their own. */
export function createApp(database: Db) {
  const { db } = database;
  const app = new Hono<Env>();

  // Worked example: a health check.
  app.get("/health", (c) => c.json({ ok: true }));

  app.post("/auth/register", async (c) => {
    const body = await c.req.json().catch(() => undefined);
    const parsed = Credentials.safeParse(body);
    if (!parsed.success) {
      return c.json(validationProblem(parsed.error), 400);
    }

    const { email, password } = parsed.data;
    const [existingUser] = await db.select({ id: users.id }).from(users)
      .where(eq(users.email, email));
    if (existingUser) {
      return c.json(problem("email already registered"), 409);
    }

    const passwordHash = await hashPassword(password);
    const [user] = await db.insert(users).values({ email, passwordHash })
      .onConflictDoNothing({ target: users.email })
      .returning({ id: users.id, email: users.email });

    if (!user) {
      return c.json(problem("email already registered"), 409);
    }

    return c.json(user, 201);
  });

  app.post("/auth/login", async (c) => {
    const body = await c.req.json().catch(() => undefined);
    const parsed = Credentials.safeParse(body);
    if (!parsed.success) {
      return c.json(validationProblem(parsed.error), 400);
    }

    const { email, password } = parsed.data;
    const [user] = await db.select().from(users).where(eq(users.email, email));

    if (!user || !(await checkPassword(password, user.passwordHash))) {
      return c.json(problem("invalid credentials"), 401);
    }

    const token = await createSession(database, user.id);
    return c.json({ token }, 200);
  });

  app.use("/api/*", requireAuth(database));
  // TODO R4: GET/POST /api/tasks and GET/PUT/DELETE /api/tasks/:id, only for the owner.
  // TODO R5: one error shape for every failure: { "error": "message", "issues": [...] }.

  app.notFound((c) => c.json({ error: "not found" }, 404));
  return app;
}
