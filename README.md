# Ambagan: setup

Ambagan is a plain website (no build step) plus a free Supabase database.
Friends open a group link and type the group's passcode. Nobody signs up.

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

## 3. Bring over your old groups

Open the site > **Profile** > **Import backup** and choose
`ambagan-old-groups.json` (sent separately; keep it out of the website folder). Pick a passcode for them. Each group gets a new link,
which you can copy with **Invite friends** inside the group.

## Good to know

- **Sharing:** Inside a group, **Invite friends** copies the link and passcode for
  your group chat. Anyone with both can view and edit that group. You can change a
  group's passcode under **Members**; everyone then needs the new one.
- **Wrong passcodes:** After 10 wrong passcodes in a row, a group locks for 10 minutes.
- **Which groups you see:** Each phone remembers the groups opened on it. A new phone
  or browser needs the link and passcode again.
- **Receipts:** Photos are shrunk before upload, 5 MB max. Anyone who has a
  photo's address can open it.
- **Free-plan pause:** Free Supabase projects pause after about a week with no use.
  If the app says it can't reach the server, open your Supabase dashboard and click
  **Restore project**. Your data is kept.
- **Backups:** **Profile** > **Export backup** saves a copy of your groups to a file.
- **Vercel's free plan** is for personal, non-commercial use.
