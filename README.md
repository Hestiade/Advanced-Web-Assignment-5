# Tasks API: İrem AYRANPINAR - 2300005623

A task management API built with Deno, Hono, Zod, Drizzle and SQLite/libSQL. A
registered user can log in and manage their own tasks.

## Run it

    cp .env.example .env
    deno task dev        # API on http://localhost:8000
    deno task test       # all tests
    deno task check      # type-check

## Try it in a browser (given, not graded)

`ui/` is a small React page that calls your API (log in, add, advance and delete tasks).
Start the API first, then in a second terminal:

    deno task ui:install   # once
    deno task ui:dev       # UI on http://localhost:5173

The UI uses your routes exactly as described in the handout, so it starts to work as soon
as register, login and the task routes do.

## Design decisions (R8)

- **Tables.** `users` stores a unique e-mail address and a bcrypt password hash.
  `sessions` stores an opaque token, the corresponding user ID and an expiry
  time. `tasks` stores its owner's ID, title, status, priority, optional notes
  and creation time. For new tasks, the default status is `todo` and the default
  priority is `medium`. The database sets the creation time.
- **Authentication.** Registration returns only the user ID and e-mail. Login
  checks the password and creates an expiring session. The client sends
  `Authorization: Bearer <token>` for task requests. `requireAuth` validates the
  session and makes the authenticated user ID available to the handler.
- **Ownership.** A task's owner is taken from the session, and individual reads,
  updates and deletes match both the task ID and owner ID. A missing task and a
  task owned by someone else both return `404` so the API does not reveal
  whether the other user's task exists. Database queries use Drizzle conditions
  and bound parameters.
- **Validation and errors.** Zod validates request bodies and list parameters.
  Error responses use `{ error, issues }`. For validation errors, `issues`
  describes the invalid fields. Unexpected failures use a generic response.
- **Pagination.** Tasks are ordered by ID. The defaults are `page=1` and
  `limit=20`, with a maximum limit of 100. The optional `status` filter applies
  to both queries: one returns the current page and the other counts all
  matching tasks. `total` can therefore be greater than `items.length`.

| Method and path         | Authentication | Success                         |
| ----------------------- | -------------- | ------------------------------- |
| `GET /health`           | No             | `200`, health check             |
| `POST /auth/register`   | No             | `201`, new user's ID and e-mail |
| `POST /auth/login`      | No             | `200`, session token            |
| `GET /api/tasks`        | Bearer token   | `200`, paginated task list      |
| `POST /api/tasks`       | Bearer token   | `201`, created task             |
| `GET /api/tasks/:id`    | Bearer token   | `200`, one task                 |
| `PUT /api/tasks/:id`    | Bearer token   | `200`, updated task             |
| `DELETE /api/tasks/:id` | Bearer token   | `200`, deletion confirmed       |

## Tests

```powershell
deno task test
deno task check
deno fmt --check
deno lint
```

The suite covers registration, login, session protection, task creation and
ownership, validation, error responses and pagination. The tests use
`app.request()`, so a separate running API server is not needed.

## API with curl

Keep `deno task dev` running in the first terminal. Run the commands below in
order in the same second PowerShell terminal. They use a fresh demo account and
a task created during this run. The login response is printed with the session
token redacted; the subsequent commands use the unredacted token held only in
the PowerShell variable.

```powershell
$base = 'http://localhost:8000'
$email = "demo-$([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())@example.test"
$credentialsFile = (New-TemporaryFile).FullName
$taskFile = (New-TemporaryFile).FullName
$updateFile = (New-TemporaryFile).FullName

@{ email = $email; password = 'only-local-demo-123' } |
  ConvertTo-Json -Compress | Set-Content -LiteralPath $credentialsFile -Encoding ascii
@{ title = 'Finish Web Assignment'; priority = 'high'; notes = 'README demo' } |
  ConvertTo-Json -Compress | Set-Content -LiteralPath $taskFile -Encoding ascii
@{ title = 'Finish Web Assignment'; status = 'done'; priority = 'high'; notes = 'README demo' } |
  ConvertTo-Json -Compress | Set-Content -LiteralPath $updateFile -Encoding ascii
```

### GET /health

```powershell
curl.exe -sS -w '\nHTTP %{http_code}\n' "$base/health"
```

```text
{"ok":true}
HTTP 200
```

### POST /auth/register

```powershell
curl.exe -sS -w '\nHTTP %{http_code}\n' -X POST "$base/auth/register" -H 'Content-Type: application/json' --data-binary "@$credentialsFile"
```

```text
{"id":1,"email":"demo-1796067295329@example.test"}
HTTP 201
```

### POST /auth/login

```powershell
$login = @(curl.exe -sS -w '\nHTTP %{http_code}\n' -X POST "$base/auth/login" -H 'Content-Type: application/json' --data-binary "@$credentialsFile")
$token = ($login[0] | ConvertFrom-Json).token
if (-not $token) { throw 'Login did not return a token' }
$headers = "Authorization: Bearer $token"
$login[0].Replace($token, '[redacted]')
$login[-1]
```

```text
{"token":"[redacted]"}
HTTP 200
```

### POST /api/tasks

```powershell
$created = @(curl.exe -sS -w '\nHTTP %{http_code}\n' -X POST "$base/api/tasks" -H $headers -H 'Content-Type: application/json' --data-binary "@$taskFile")
$id = ($created[0] | ConvertFrom-Json).id
if (-not $id) { throw 'Task creation did not return an ID' }
$created
```

```text
{"id":1,"userId":1,"title":"Finish Web Assignment","status":"todo","priority":"high","createdAt":1796067650,"notes":"README demo"}
HTTP 201
```

### GET /api/tasks

```powershell
curl.exe -sS -w '\nHTTP %{http_code}\n' "$base/api/tasks?page=1&limit=2&status=todo" -H $headers
```

```text
{"items":[{"id":1,"userId":1,"title":"Finish Web Assignment","status":"todo","priority":"high","createdAt":1796067650,"notes":"README demo"}],"page":1,"limit":2,"total":1}
HTTP 200
```

### GET /api/tasks/:id

```powershell
curl.exe -sS -w '\nHTTP %{http_code}\n' "$base/api/tasks/$id" -H $headers
```

```text
{"id":1,"userId":1,"title":"Finish Web Assignment","status":"todo","priority":"high","createdAt":1796067650,"notes":"README demo"}
HTTP 200
```

### PUT /api/tasks/:id

```powershell
curl.exe -sS -w '\nHTTP %{http_code}\n' -X PUT "$base/api/tasks/$id" -H $headers -H 'Content-Type: application/json' --data-binary "@$updateFile"
```

```text
{"id":1,"userId":1,"title":"Finish Web Assignment","status":"done","priority":"high","createdAt":1796067650,"notes":"README demo"}
HTTP 200
```

### DELETE /api/tasks/:id

```powershell
curl.exe -sS -w '\nHTTP %{http_code}\n' -X DELETE "$base/api/tasks/$id" -H $headers
Remove-Item -LiteralPath $credentialsFile, $taskFile, $updateFile
```

```text
{"ok":true}
HTTP 200
```

## My own log

1. **A temporary database file was still in use on Windows.** My schema test
   reached `Deno.remove(file)`, but Windows reported `os error 32` because the
   temporary `.db` file was still in use. I changed this schema test to
   `createDb("file::memory:")` and kept `database.client.close()`. With no file
   to delete, both tests passed at that stage.
2. **A split identifier caused multiple TypeScript errors.** While editing
   `validation.ts`, I split `message` into `mess` and `age`. VS Code reported
   `No value exists in scope for the shorthand property 'mess'. Either declare one or provide an initializer.`
   I restored the complete `message` identifier in the error mapping.
3. **Moving a helper also changes how tests find it.** After I moved
   `jsonRequest` and `signIn` to `tests/helpers.ts`, their calls were marked in
   the editor. I exported both functions from `helpers.ts` and imported them in
   `tasks_test.ts`. The `Deno.test(...)` blocks stayed in the test file.
4. **I put a function call in the wrong part of a loop.** I initially wrote
   `for (await createTask(...);)` while refactoring the pagination test. I kept
   `for (const [title, status] of ...)` to provide one title and one status per
   iteration, and put `await createTask(app, token, { title, status })` inside
   the loop body.
5. **The page size and the filtered total are different.** In the pagination
   test, there were three matching `done` tasks. Page 2 with a limit of 2
   contained one item, but `total` still had to be 3. The test checks both
   values independently.

## Bonus 20: Git repository

Repository: https://github.com/Hestiade/Advanced-Web-Assignment-5