# Ether — project & task workspace

Web app for projects, team roles (Admin / Member), tasks, assignments, and a dashboard (status and overdue). Backend: **Express**, **Prisma**, **SQLite**. Frontend: **React**, **Vite**, **TypeScript**.

## Run locally

**1. API**

```bash
cd server
cp .env.example .env
npm install
npx prisma db push
npm run dev
```

API defaults to `http://localhost:4000`. Set `CLIENT_ORIGIN` if the UI is not on `http://localhost:5173`.

**2. UI**

```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173`. Register two users to try invites: create a project as user A, add user B by email as Member or Admin.

## Production notes

- Set a strong `JWT_SECRET` and use PostgreSQL by changing `DATABASE_URL` and `provider` in `server/prisma/schema.prisma`.
- Point the client at the API with `VITE_API_BASE` (for example `https://api.example.com`) or serve the built UI from the same origin as the API.
