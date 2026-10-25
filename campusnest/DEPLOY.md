# Deploying CampusNest

Three pieces: **Postgres** (Neon) + **API** (Render, from `backend/`) + **website** (Vercel, from `frontend/`).
Everything below has a free tier. Do the steps in this order, because each one needs a value from the last.

## 0. Check it builds on your machine first
```bash
cd backend && ./mvnw test        # or: mvn test
cd ../frontend && npm install && npm run build
```
(The Java backend could not be compiled in the environment this was prepared in, so this is the first real
compile. If `mvn` prints an error, send it to me.)

## 1. Database (Neon)
1. Create a project at neon.tech. Copy the connection details.
2. Build the JDBC URL from them:
   `jdbc:postgresql://<host>/<dbname>?sslmode=require`
   Keep the username and password separate. Do not put them in the URL.

## 2. API (Render)
1. Push this repo to GitHub.
2. Render > New > Blueprint > pick the repo. It reads `render.yaml`.
3. Fill in `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`. Leave `CORS_ORIGINS` as a placeholder for now.
4. After the first deploy, open `https://<your-service>.onrender.com/api/health`. You should see `{"status":"UP"}`.
5. Render > Environment > copy the generated `ADMIN_KEY`. You type it into the Verification Hub to approve listings.

Free Render services sleep after ~15 minutes idle, so the first request after a break takes ~30-60 s.
The site shows a "waking up" message for that case.

## 3. Website (Vercel)
1. Vercel > Add New Project > pick the repo, set **Root Directory** to `frontend`. Framework preset: Vite.
2. Add the environment variable `VITE_API_URL` = your Render URL (no trailing slash).
3. Deploy, then copy the Vercel URL.

## 4. Close the loop
Back in Render, set `CORS_ORIGINS` to your Vercel URL, for example `https://campusnest.vercel.app`.
To also allow Vercel preview deployments use `https://campusnest.vercel.app,https://*.vercel.app`.
Render redeploys automatically. Without this step the browser blocks every API call.

## 5. Photo upload (Cloudinary)
Photos go from the visitor's browser straight to Cloudinary, and the backend only stores the resulting links.
Until you do this, the form shows a plain "photo link" box instead.
1. Create a free account at cloudinary.com. On the dashboard, copy your **Cloud name**.
2. Settings > Upload > **Upload presets** > Add upload preset:
   - **Signing mode: Unsigned** (required, because the browser has no secret key)
   - Folder: `campusnest`
   - Allowed formats: `jpg, png, webp`
   - Add an incoming transformation that limits size, e.g. width/height 1600 (crop mode "limit")
   - Copy the preset name. (Cloudinary's menus change now and then, so look for those options if labels differ.)
3. Vercel > Project > Settings > Environment Variables, add:
   - `VITE_CLOUDINARY_CLOUD_NAME` = your cloud name
   - `VITE_CLOUDINARY_UPLOAD_PRESET` = the preset name
4. **Redeploy** the Vercel project. These values are baked in at build time, so changing them does nothing until you redeploy.
5. Open the live site > List a Room > Add photo.

Note: the preset name is visible in the website's code, so anyone could upload to that preset and use up your free quota.
The format and size limits above reduce this. The proper fix is signed uploads through the backend, which comes with logins.

## 6. Sign in with Google (optional)
**You can skip this section.** With no Google settings anywhere, the site behaves exactly as before: anyone can post
a listing or reserve a bed, with no sign-in.

When you set the Google variables below, posting and reserving require sign-in. Browsing stays open to everyone.
Set them together: `GOOGLE_CLIENT_ID` and `JWT_SECRET` on Render, `VITE_GOOGLE_CLIENT_ID` on Vercel.
If you set only some of them the site refuses writes with a clear message instead of silently staying open,
so finish all three or remove the ones you added.

Without sign-in, spam control is manual: new listings show as **Pending Verification** until you approve them
in the Verification Hub, and you can remove bad ones in the database. Rate limiting or a captcha is a good next step.

**A. Google Cloud (about 10 minutes, free)**
1. Go to console.cloud.google.com and create a project called `CampusNest`.
2. Open **APIs & Services > OAuth consent screen** (newer accounts call it *Google Auth Platform*). Choose **External**, set the app name to `CampusNest`, and add your support email.
3. While you test, the app is in **Testing** mode and only emails you add under *Test users* can sign in. When ready for students, click **Publish app** (In production). The basic email/profile scopes need no Google review.
4. **Credentials > Create credentials > OAuth client ID > Web application.**
   - Authorized JavaScript origins: your Vercel URL exactly, e.g. `https://campusnest.vercel.app` (https, no trailing slash). Add `http://localhost:5173` for local work. Add your custom domain too if you have one.
   - Authorized redirect URIs: leave empty.
5. Copy the **Client ID** (it ends in `.apps.googleusercontent.com`). It is not a secret.

**B. Render (the API)** > Environment, add:
- `GOOGLE_CLIENT_ID` = the Client ID
- `JWT_SECRET` = a long random string of at least 32 characters. Generate one with `openssl rand -hex 32`, or mash a password manager's generator.

Render redeploys. The new tables (`app_users`) and columns are created automatically on the first start.
Changing `JWT_SECRET` later signs everyone out.

**C. Vercel (the website)** > Environment Variables, add `VITE_GOOGLE_CLIENT_ID` = the same Client ID. Then **redeploy without the build cache**.

**D. Check it**
Open the site, tap **Sign in**, choose your Google account, then post a test listing.
If something is wrong, open `https://your-site/?debug=1`. A page that says sign-in is "MISSING" tells you which variable the build did not get.

| You see | Cause and fix |
|---|---|
| Google popup says `Error 400: origin_mismatch` | Your site URL is not in *Authorized JavaScript origins*, or has a typo or trailing slash. Changes can take a few minutes to apply. |
| "Access blocked: CampusNest has not completed the Google verification process" | App is in Testing mode. Add your email under Test users, or publish the app. |
| "Sign-in is not set up on this site yet." | `VITE_GOOGLE_CLIENT_ID` missing from the Vercel build. Add it and redeploy. |
| "Please sign in to continue." when posting, but the site has no Sign in button | Render has Google sign-in on but the Vercel build has no `VITE_GOOGLE_CLIENT_ID`. Add it and redeploy, or remove the Render variables. |
| "Sign-in is not configured on the server" | `GOOGLE_CLIENT_ID` or `JWT_SECRET` missing in Render, or `JWT_SECRET` shorter than 32 characters. |
| "This Google sign-in was issued for a different app" | The Client ID in Vercel and in Render are not identical. |

Existing listings and reservations made before sign-in have no owner. That is fine, they keep working.
The Verification Hub is separate and still uses `ADMIN_KEY`.

## Local development
```bash
# backend (needs Postgres running locally)
export DB_PASSWORD=your_local_password
export ADMIN_KEY=dev-key
export GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
export JWT_SECRET=$(openssl rand -hex 32)
cd backend && ./mvnw spring-boot:run

# frontend (fill VITE_GOOGLE_CLIENT_ID in .env.local to test sign-in)
cd frontend && cp .env.example .env.local && npm run dev
```

## Before real users
- **Payments:** the "token" is recorded in the database but no money moves. Integrate Razorpay before charging anyone.
- **Admin:** the Verification Hub is protected only by the shared `ADMIN_KEY`, not by sign-in. Anyone signed in can post, so verification is what keeps fake listings from earning the Verified badge.
- **Demo data:** set `SEED_DEMO_DATA=false` once you have real listings.
- **Schema changes:** `DDL_AUTO=update` is fine to start. Move to Flyway migrations before the data matters.
