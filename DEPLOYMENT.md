# Free deployment (Render + Neon PostgreSQL)

This project keeps its existing PostgreSQL database and SQL migrations. It does not use TiDB or MySQL.

## Architecture

- **Application:** Render Free Web Service.
- **Database:** Neon Free PostgreSQL.
- **Schema:** Existing SQL files in `database/migrations/`, executed by `npm run db:migrate` before the web process starts.
- **Health check:** `GET /health`.

## 1. Create the PostgreSQL database

1. Create a project in [Neon](https://neon.com/).
2. Select a region close to the Render service region where practical.
3. Copy the pooled connection string from Neon (the connection string should include SSL settings such as `sslmode=require`).
4. Keep the connection string private. Do not add it to Git or commit it in an `.env` file.

Neon's free plan has usage and storage limits. Check the current limits in the Neon dashboard before relying on it for production data.

## 2. Deploy the web service

1. Push this branch to GitHub and open the repository in Render.
2. Choose **New + → Blueprint** and select this repository.
3. Render detects `render.yaml` and creates the `alumni-network` web service.
4. Set the `DATABASE_URL` environment variable to the Neon PostgreSQL connection string.
5. Set `ADMIN_EMAIL` to the email address of the account that should become the administrator.
6. Set `CORS_ORIGIN` to the exact origin of the frontend that calls this API. If the frontend is served by this same app, use the Render service URL.
7. Deploy. The start command runs database migrations and then starts the Express app.

Render generates `JWT_SECRET` and `SESSION_SECRET` through the Blueprint configuration. Do not replace them with public or predictable values.

## 3. Verify deployment

- Open `https://YOUR-SERVICE.onrender.com/health`; it should return JSON with `status: "ok"`.
- Open `https://YOUR-SERVICE.onrender.com/api/health` for the API health response.
- Check the Render deploy logs for successful migration output.
- Register an account using the app, then promote the intended administrator using the existing `scripts/promote-admin.js` command in an environment that has database access.

## 4. Local Docker development

Copy `.env.example` to `.env`, adjust local credentials if needed, then run:

```bash
docker compose up --build
```

The app is available at `http://localhost:5001`. PostgreSQL data is stored in the named `postgres_data` volume.

Stop the stack with:

```bash
docker compose down
```

To remove the local database volume as well (destructive):

```bash
docker compose down -v
```

## Free-tier considerations

- Render Free web services spin down after 15 minutes without inbound traffic; the next request can take about a minute to respond.
- Render's free PostgreSQL databases expire after 30 days, so this setup uses Neon for the database instead.
- Neon Free has compute and storage quotas; monitor usage in its dashboard.
- Render's free service filesystem is ephemeral. User-uploaded files must be stored in external object storage before enabling persistent uploads.
- Render Free web services cannot send outbound SMTP traffic on ports 25, 465, or 587. Use an email provider's HTTPS API or another supported delivery method if production email is required.

This free configuration is suitable for learning, demos, and low-traffic projects. Review provider limits and backup requirements before storing important production data.
