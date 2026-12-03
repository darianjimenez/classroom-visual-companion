# Teacher accounts

Teachers can sign in with Google or Microsoft (school or personal accounts). Their saved lessons, word pictures, settings and a
list of the classes they taught then follow them to any computer. Without an account, Plato works as before and keeps
everything on the device.

**What is stored:** lessons the teacher saves, word pictures, settings, and for each class the time, the lesson's title and how
many scenes or pictures it had. **What is never stored:** audio, or anything said in class. A Just talk becomes a lesson only if
the teacher presses Save. The two voice settings that depend on the computer ("Keep voice on this device" and "More accurate
voice") stay on each computer.

## How it works

- [Supabase](https://supabase.com) does the sign-in and the database. The site stays a static site on GitHub Pages: the
  browser talks to Supabase directly with the project's publishable key.
- Row level security in the database ([supabase/migrations/](../supabase/migrations/)) lets a signed-in teacher reach only
  their own rows. Signed-out visitors can't read or write anything.
- The browser keeps its own copy, so Plato works offline. Changes made while signed in wait on the computer and go up when the
  connection is back. Signing out waits until nothing is waiting, then takes the teacher's things off the computer (shared
  classroom computers). Sign-in always asks which account to use, for the same reason.
- Code: [src/app/account/](../src/app/account/) (the service and the sync bookkeeping),
  [src/app/store/account.ts](../src/app/store/account.ts) (signing in and out, the outbox, the history),
  [src/components/app/account.tsx](../src/components/app/account.tsx) (the button and panel).
- Turned off automatically when the site is built without a project, and when Plato runs inside another page (as inside
  Claude), where Google and Microsoft refuse to sign in.

## Setting it up

You need: a Supabase account, a Google Cloud account, and a Microsoft Azure account (the free tiers are enough). The site's
address below is `https://darianjimenez.github.io/classroom-visual-companion/`; use yours if it differs.

### 1. Supabase project

1. Create a project at [supabase.com/dashboard](https://supabase.com/dashboard). Note its URL
   (`https://<project-ref>.supabase.co`) and **publishable key** (`sb_publishable_…`), both in the **Connect** dialog. The
   older `anon` key also works.
2. Create the tables: open **SQL Editor**, paste the whole of
   [supabase/migrations/20261203120000_teacher_accounts.sql](../supabase/migrations/20261203120000_teacher_accounts.sql) and
   run it. (Or, with the Supabase CLI: `npx supabase link` then `npx supabase db push`.)
3. **Authentication → URL Configuration:**
   - Site URL: `https://darianjimenez.github.io/classroom-visual-companion/`
   - Redirect URLs: add the same address, plus `http://localhost:5173/` for development.

### 2. Google

1. In [Google Cloud console](https://console.cloud.google.com/), create a project, then open **Google Auth Platform**.
2. **Branding:** app name "Plato", support email, and optionally a logo (a logo means Google reviews the branding, which takes
   a few days).
3. **Audience:** External, so any Google account (school or personal) can sign in. Publish the app when you're ready for
   people outside your test users.
4. **Data Access:** the default `userinfo.email` and `userinfo.profile`, and add `openid`.
5. **Clients → Create client → Web application:**
   - Authorized JavaScript origins: `https://darianjimenez.github.io` and `http://localhost:5173`
   - Authorized redirect URIs: `https://<project-ref>.supabase.co/auth/v1/callback` (copy it from Supabase's Google provider
     page)
6. In Supabase, **Authentication → Sign In / Providers → Google**: turn it on and paste the client ID and client secret.

### 3. Microsoft

1. In the [Azure portal](https://portal.azure.com), go to **Microsoft Entra ID → App registrations → New registration**.
2. Name "Plato". Supported account types: **Accounts in any organizational directory and personal Microsoft accounts**, so both
   school and personal accounts work.
3. Redirect URI: platform **Web**, `https://<project-ref>.supabase.co/auth/v1/callback`.
4. **Certificates & secrets → New client secret.** Copy its **Value** (not the Secret ID) straight away: it's shown once.
   Secrets expire (at most two years): note the date, and make a new one before then.
5. Recommended: **Manifest**, under `optionalClaims`, add `xms_edov` and `email` to `idToken`, and `xms_edov` to
   `accessToken` (each with `"essential": false`). This stops someone using an email address on a domain they don't own.
6. In Supabase, **Authentication → Sign In / Providers → Azure**: turn it on, paste the **Application (client) ID** and the
   secret's Value, and leave the Azure Tenant URL empty (`common`, which allows any Microsoft account).

Some school districts block apps their admins haven't approved. A teacher whose school does will see a Microsoft or Google page
saying so; their IT admin can approve "Plato" for the school.

### 4. Turn it on in the site

- **GitHub Pages:** in the repository, **Settings → Secrets and variables → Actions → Variables**, add `SUPABASE_URL` and
  `SUPABASE_PUBLISHABLE_KEY`. The next push to `main` builds the site with sign-in. (They're variables, not secrets: both end
  up in the page anyway.) With the GitHub CLI:

  ```bash
  gh variable set SUPABASE_URL --body "https://<project-ref>.supabase.co"
  ```

  ```bash
  gh variable set SUPABASE_PUBLISHABLE_KEY --body "sb_publishable_…"
  ```

- **On your computer:** copy `.env.example` to `.env.local` and fill in the same two values, then `npm run dev`.

## Testing

- `npm test` includes the sync tests (`tests/account.test.js`): a teacher signing in, teaching, losing the connection, signing
  out and back in, against a stand-in service.
- `npm run test:accounts` checks the real tables and their security against a local Supabase (needs Docker):
  `npx supabase start`, then `npm run test:accounts`, then `npx supabase stop`.
- Sign-in itself can only be tried with the real Google and Microsoft apps above: sign in on the deployed site (or at
  `http://localhost:5173` with `.env.local` pointing at the project) with a Google account and a Microsoft account.

## Running costs

Free on Supabase's free plan for a pilot (up to 50,000 teachers a month and 500 MB). Free projects pause after a week without
use, which school holidays will cause; the Pro plan ($25 a month) doesn't pause and is enough for a district. A typical
teacher's lessons and history take well under 1 MB a year.
