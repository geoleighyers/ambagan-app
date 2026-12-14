# Ambagan: setup

Ambagan is a plain website (no build step) plus a free Supabase database.
Friends open a group link and type the group's passcode. They don't need an account.
To create groups you sign in with Google. New people need a one-time invite code
from the admin (you). Each account only sees its own groups.

## 1. Create the database (Supabase, free)

1. Go to https://supabase.com, sign up, and click **New project**.
   Name it `ambagan`, set a database password (keep it somewhere safe), pick the
   **Singapore** region (closest to the Philippines), and create it.
2. When it's ready, open **SQL Editor** > **New query**. Paste the whole of
   `supabase-setup.sql` and press **Run**. You should see "Success".
3. Open **Project Settings** > **API** (some dashboards show it under **Connect**).
   Copy the **Project URL** and the **publishable key** (older projects call it the
   **anon public** key). Don't use the secret / service_role key.
4. Open `config.js` and paste them in place of `YOUR_SUPABASE_URL` and
   `YOUR_SUPABASE_PUBLISHABLE_KEY`.

## 2. Put the site online (Vercel, free)

1. Create a GitHub repository (for example `ambagan`) and upload every file in this
   folder to it (**Add file** > **Upload files** works from a browser).
2. Go to https://vercel.com, sign in with GitHub, click **Add New** > **Project**,
   pick the repository, leave the framework as **Other**, and click **Deploy**.
3. Your site is live at `https://<project>.vercel.app`. Every change you push to
   GitHub redeploys it automatically.

## 3. Google sign-in and invite codes

1. **Google Cloud Console** (https://console.cloud.google.com): create a project,
   set up the OAuth consent screen (External, publish it), then **Credentials** >
   **Create credentials** > **OAuth client ID** > **Web application**:
   - Authorized JavaScript origins: your site, e.g. `https://ambagan-app-gray.vercel.app`
   - Authorized redirect URIs: `https://<project-ref>.supabase.co/auth/v1/callback`
2. **Supabase** > **Authentication** > **Sign In / Providers** > **Google**: turn it on
   and paste the Client ID and Client secret.
3. **Supabase** > **Authentication** > **URL Configuration**: set **Site URL** to your
   site and add it under **Redirect URLs**.
4. Open the site > **Profile** > **Sign in with Google** once. Then make yourself the
   admin in the SQL Editor (use your Google email), and move groups that have no
   owner yet into your account:

```sql
insert into public.ambagan_profiles (user_id, email, approved, is_admin)
select id, email, true, true from auth.users where email = 'you@gmail.com'
on conflict (user_id) do update set approved = true, is_admin = true;

update public.ambagan_groups
set owner_id = (select id from auth.users where email = 'you@gmail.com')
where owner_id is null;
```

5. Reload **Profile**: you'll see **Invite codes**. Tap **New code**, then **Copy** and
   send it to a friend. They sign in with Google, enter the code, and can create their
   own groups. Each code works once. Nobody, including the admin, can open someone
   else's group without its link and passcode.

## 4. Share groups

Inside a group, tap **Share** to copy its link and passcode (or use your phone's share
sheet). Friends open the link and type the passcode once; no sign-up. With them, a
friend can see that group only, add and edit expenses and payments, and manage its
people.

## 5. Close a trip: Excel + archive

Anyone in a group can tap **Export to Excel** (Quick Actions) for a spreadsheet with a
summary, every expense with each person's share, every payment with date paid and
remarks, and the people list. When everyone is settled up, the group's creator sees
**Archive group…**: after the Excel file is downloaded, archiving deletes the detailed
entries and keeps only the total, the number of expenses and the dates. It can't be
undone, and the database refuses to archive a group that isn't fully settled.

## 6. Bring over old groups (optional)

Signed in: **Profile** > **Import backup**, choose the backup file, and pick a
passcode for the imported groups.

## Good to know

- After 10 wrong passcodes in a row, a group locks for 10 minutes. After 10 wrong
  invite codes, that account can't try again for 15 minutes.
- Group passcodes are stored so a group's creator can see them when sharing.
- Receipt photos are shrunk before upload, can only go into an existing group's folder,
  and can be opened by anyone who has the photo's address.
- Free Supabase projects pause after about a week with no use. If the app can't reach
  the server, open Supabase and click **Restore project**. Your data is kept.
- **Profile** > **Export backup** saves a copy of every group you've opened to a file.
- Vercel's free plan is for personal, non-commercial use.
