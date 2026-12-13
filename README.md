# Ambagan: setup

Ambagan is a plain website (no build step) plus a free Supabase database.
Friends open a group link and type the group's passcode. Nobody signs up.
You, the owner, manage everything with an owner PIN.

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

## 3. Become the owner

The owner (you) is the only one who can create, rename and delete groups and change
passcodes. To claim it, make a one-time setup code. In the Supabase SQL Editor, run
this with your own code in place of `YOUR-SETUP-CODE`:

```sql
insert into public.ambagan_owner (id, setup_hash)
values (1, extensions.crypt('YOUR-SETUP-CODE', extensions.gen_salt('bf', 8)))
on conflict (id) do update set setup_hash = excluded.setup_hash
where public.ambagan_owner.pin_hash is null;
```

Then open the site > **Profile** > **First time? Set up with your setup code**, enter
the code and choose your owner PIN. The code stops working once it's used. On any
other phone or laptop, sign in under **Profile** with the PIN.

## 4. Share groups

Inside a group, tap **Share** to copy its link and passcode (or use your phone's share
sheet). Friends open the link and type the passcode once; no sign-up. With them, a
friend can see that group only, add and edit expenses and payments, and manage its
people.

## 5. Close a trip: Excel + archive

Anyone in a group can tap **Export to Excel** (Quick Actions) for a spreadsheet with a
summary, every expense with each person's share, every payment with date paid and
remarks, and the people list. When everyone is settled up, the owner sees
**Archive group…**: after the Excel file is downloaded, archiving deletes the detailed
entries and keeps only the total, the number of expenses and the dates. It can't be
undone, and the database refuses to archive a group that isn't fully settled.

## 6. Bring over old groups (optional)

As the owner: **Profile** > **Import backup**, choose the backup file, and pick a
passcode for the imported groups.

## Good to know

- After 10 wrong passcodes in a row, a group locks for 10 minutes. After 10 wrong
  owner PINs, owner sign-in locks for 15 minutes.
- Group passcodes are stored so the owner can see them when sharing. The owner PIN is
  only stored as a hash; if you forget it, clear `pin_hash` in the `ambagan_owner`
  table and make a new setup code.
- Receipt photos are shrunk before upload, can only go into an existing group's folder,
  and can be opened by anyone who has the photo's address.
- Free Supabase projects pause after about a week with no use. If the app can't reach
  the server, open Supabase and click **Restore project**. Your data is kept.
- **Profile** > **Export backup** (owner) saves a copy of every group to a file.
- Vercel's free plan is for personal, non-commercial use.
