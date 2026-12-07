# Teacher accounts

Teachers can sign in with Google (school Google Workspace accounts or personal ones). Their saved lessons (with the pictures
they added to them), word pictures, settings and a list of the classes they taught then follow them to any computer. Without an account, Plato works as before and
keeps everything on the device.

**What is stored:** lessons the teacher saves and the pictures they add to them, word pictures, settings, and for each class
the time, the lesson's title and how many scenes or pictures it had. **What is never stored:** audio, or anything said in class. A Just talk becomes a lesson only if
the teacher presses Save. The two voice settings that depend on the computer ("Keep voice on this device" and "Smaller
voice download") stay on each computer.

## How it works

- [Supabase](https://supabase.com) does the sign-in and the database. The site stays a static site on GitHub Pages: the
  browser talks to Supabase directly with the project's publishable key.
- Row level security in the database ([supabase/migrations/](../supabase/migrations/)) lets a signed-in teacher reach only
  their own rows. Signed-out visitors can't read or write anything.
- A teacher's own pictures are rows too (the `visuals` table), so the same rules guard them and deleting the account deletes
  them. The app shrinks each one before sending it (at most 1600 pixels across, usually 100–400 KB). A picture goes up with
  the first saved lesson that uses it and is deleted with the last; another computer fetches a picture's file only when one of
  its lessons needs it, and keeps it in the browser after that.
- The browser keeps its own copy, so Plato works offline. Changes made while signed in wait on the computer and go up when the
  connection is back. Signing out waits until nothing is waiting, then takes the teacher's things off the computer (shared
  classroom computers). Sign-in always asks which Google account to use, for the same reason.
- Code: [src/app/account/](../src/app/account/) (the service and the sync bookkeeping),
  [src/app/store/account.ts](../src/app/store/account.ts) (signing in and out, the outbox, the history),
  [src/components/app/account.tsx](../src/components/app/account.tsx) (the button and panel).
- Turned off automatically when the site is built without a project, and when Plato runs inside another page (as inside
  Claude), where Google refuses to sign in.

## Setting it up

You need a Supabase account and a Google Cloud account (the free tiers are enough). The site's address below is
`https://darianjimenez.github.io/classroom-visual-companion/`; use yours if it differs. `<project-ref>` is the part of your
Supabase project's address before `.supabase.co`.

### 1. Supabase project

1. At [supabase.com/dashboard](https://supabase.com/dashboard), create an organization (once; it holds the plan), then a
   project inside it. Note its URL (`https://<project-ref>.supabase.co`) and **publishable key** (`sb_publishable_…`), both
   in the **Connect** dialog. The older `anon` key also works.
2. Create the tables: open **SQL Editor**, paste the whole of each file in [supabase/migrations/](../supabase/migrations/),
   oldest first, and run it (confirm if it warns about a destructive operation):
   [20261203120000_teacher_accounts.sql](../supabase/migrations/20261203120000_teacher_accounts.sql), then
   [20261204120000_lesson_visuals.sql](../supabase/migrations/20261204120000_lesson_visuals.sql). Or, with the Supabase CLI:
   `npx supabase link` then `npx supabase db push`. A project set up before a new file was added only needs the new file.
3. **Authentication → URL Configuration:**
   - Site URL: `https://darianjimenez.github.io/classroom-visual-companion/`
   - Redirect URLs: add the same address, plus `http://localhost:5173/` for development.
4. **Authentication → Sign In / Providers → Email:** turn it off, since Plato doesn't use it. Keep **Allow new users to sign
   up** on, or new teachers can't sign in with Google either.

### 2. Google

1. In [Google Cloud console](https://console.cloud.google.com/), create a project, then open **Google Auth Platform** and
   click **Get started**: app name "Plato", your support email, audience **External** (so any school or personal Google
   account can sign in), your contact email.
2. **Data Access:** add `.../auth/userinfo.email`, `.../auth/userinfo.profile` and `openid`.
3. **Clients → Create client → Web application:**
   - Authorized JavaScript origins: `https://darianjimenez.github.io` and `http://localhost:5173`
   - Authorized redirect URIs: `https://<project-ref>.supabase.co/auth/v1/callback`

   Copy the client ID and client secret (download the JSON: the secret may only be shown once).
4. **Audience:** the app starts in *Testing*, where only the test users you list can sign in. Add yourself and anyone trying
   it. When it's ready for every teacher, **Publish app**; Google doesn't normally review apps that only ask for email and
   name. Publishing needs the **Branding** page filled in first:
   - Application home page: `https://darianjimenez.github.io/classroom-visual-companion/`
   - Application privacy policy link: `https://darianjimenez.github.io/classroom-visual-companion/privacy.html`
     ([public/privacy.html](../public/privacy.html); keep it true if what Plato stores changes)
   - Authorized domains: `darianjimenez.github.io` and `<project-ref>.supabase.co`
   - No logo, unless you're happy to wait a few days for Google to review it
5. In Supabase, **Authentication → Sign In / Providers → Google**: turn it on and paste the client ID and client secret.

Google's sign-in page will say "continue to <project-ref>.supabase.co". A custom domain for the Supabase project (a paid
add-on) makes it show your own address instead.

Some school districts block Google apps their admins haven't approved. A teacher whose school does will see a Google page saying
so; their IT admin can allow "Plato" in the Google Admin console.

### 3. Turn it on in the site

- **GitHub Pages:** put the project's URL and publishable key in [`.env.production`](../.env.production), which is committed.
  `npm run build` reads it, so every deploy (push to `main`) has sign-in. They aren't secrets: both end up in the page anyway.
  To publish without sign-in, delete the file.
- **On your computer:** `npm run dev` reads `.env.local` instead (not committed): copy `.env.example` to `.env.local` and
  fill in the same two values, then open `http://localhost:5173` (the address Google and Supabase know; other ports are
  refused).

### Adding Microsoft later

Supabase calls it the Azure provider. It needs an app registration in the Azure portal (any organizational directory and
personal Microsoft accounts; redirect URI `https://<project-ref>.supabase.co/auth/v1/callback`; a client secret, which expires
within two years), the provider turned on in Supabase, a "Continue with Microsoft" button in
[account.tsx](../src/components/app/account.tsx), `"azure"` added to `Provider` in
[supabase.ts](../src/app/account/supabase.ts), and `scopes: "email"` when signing in with it (Microsoft only gives an email
address when asked).

## Testing

- `npm test` includes the sync tests (`tests/account.test.js`): a teacher signing in, teaching, losing the connection, signing
  out and back in, against a stand-in service.
- `npm run test:accounts` checks the real tables and their security against a local Supabase (needs Docker):
  `npx supabase start`, then `npm run test:accounts`, then `npx supabase stop`.
- Sign-in itself can only be tried with the real Google app above: sign in on the deployed site, or at
  `http://localhost:5173` with `.env.local` pointing at the project.

## Running costs

Free on Supabase's free plan for a pilot (up to 50,000 teachers a month and 500 MB). Free projects pause after a week without
use, which school holidays will cause; the Pro plan ($25 a month, 8 GB) doesn't pause and is enough for a district. A typical
teacher's lessons and history take well under 1 MB a year. Their own pictures take most of the space: 100–400 KB each, and a
third more as stored, so 500 MB holds roughly 1,000–3,000 pictures across all teachers, and 8 GB some tens of thousands. The
project's **Usage** page shows how much is used.
