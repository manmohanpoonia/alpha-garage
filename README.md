# Alpha Garage Register: your own app

This is the same app you've been using, running on your own accounts instead of Claude:

- **Supabase** holds the database, the logins and the invoice pictures. You own the account and the data.
- **Netlify** (or any web host) puts the app online at a web address.
- Phones and computers install it from that address like a normal app.

Both have free plans that fit one shop. Setup takes about 20 minutes.

## What's in this folder

| File | What it is |
|---|---|
| `app/` | The app itself. This whole folder is what goes online. |
| `app/config.js` | The only file you edit: your Supabase address and key. |
| `supabase/schema.sql` | Creates the database tables and the security rules. |
| `src/`, `build.py` | Source used to rebuild `app/` when the app changes. You don't need these to set up. |

## Step 1. Create the Supabase project

1. Go to supabase.com and sign up (free).
2. Click **New project**. Name it `alpha-garage`. Pick the region **Canada (Central)**. Choose a strong database password and keep it somewhere safe.
3. Wait about two minutes until the project is ready.

## Step 2. Create the database

1. In your project, open **SQL Editor** (left menu), then **New query**.
2. Open `supabase/schema.sql`, copy everything, paste it in and press **Run**.
3. It should say "Success. No rows returned".

## Step 3. Connect the app to your database

1. Open **Project Settings**, then **API** (or **Data API**).
2. Copy the **Project URL** and the **anon public** key.
3. Open `app/config.js` in Notepad (Windows) or TextEdit (Mac) and paste them in place of `YOUR-PROJECT` and `YOUR-ANON-KEY`. Save.

The anon key is safe to put in the app. The database rules from Step 2 block anyone who isn't on your staff list.

## Step 4. Create the logins for you and the manager

1. Open **Authentication**, then **Sign In / Providers**, and turn **off** "Allow new users to sign up". Only you can add people.
2. Open **Authentication**, then **Users**, then **Add user**, then **Create new user**. Enter your email and a password, tick **Auto Confirm User**, and create it. Do the same for the manager.
3. Back in **SQL Editor**, run this, with the real emails:

```sql
insert into public.staff (user_id, name, role)
select id, 'Man Mohan', 'owner' from auth.users where email = 'OWNER-EMAIL-HERE';

insert into public.staff (user_id, name, role)
select id, 'Manager', 'manager' from auth.users where email = 'MANAGER-EMAIL-HERE';
```

Only people in the staff list can see anything. To remove someone later, delete their user in **Authentication > Users**.

## Step 5. Put the app online

The easiest way is Netlify Drop:

1. Go to app.netlify.com/drop and sign up (free).
2. Drag the whole `app` folder onto the page.
3. You get a web address like `something-123.netlify.app`. In **Site configuration**, click **Change site name** to make it e.g. `alpha-garage.netlify.app`.
4. Optional: buy a web address like `alphaautoapp.ca` (about $20 a year) and connect it under **Domain management**.

To update the app later, drag the new `app` folder onto the same site's **Deploys** page.

## Step 6. Install on the phone and computer

- **Computer:** open the web address in Chrome or Edge, sign in, then click the install icon at the right end of the address bar. It gets its own window and desktop icon.
- **iPhone:** open it in Safari, tap Share, then **Add to Home Screen**.
- **Android:** open it in Chrome, tap the ⋮ menu, then **Install app** or **Add to Home screen**.

## Good to know

- **Free plan pause:** Supabase pauses a free project after a week with nobody using it. Daily use keeps it awake. If it ever pauses, click **Restore** in Supabase; no data is lost.
- **Backups:** use Reports, then the Excel exports, once a month. Supabase's paid plan ($25 US a month) adds automatic daily backups if you want them later.
- **Nothing disappears quietly:** every change is also written to a history table (`docs_history`) that only the owner can read. Payments and invoices can't be deleted, only voided, matching the app.
- **Live sync:** a change on the manager's phone shows up on your computer within a second or two.

## Updating the app

The live site deploys automatically from the `main` branch of this repository (Netlify publishes the `app/` folder; see `netlify.toml`).
Edit `source/garage-register.html`, then run `python3 build.py source/garage-register.html app` and commit both.

## Real apps in VS Code (Mac, Windows, iPhone, Android)

The desktop and phone apps open the live site, so every update you push shows up in them too. You only rebuild them when the app's icon, name or permissions change.

**One-time setup on the Mac**

1. Install **Node.js** (LTS) from nodejs.org, **VS Code** from code.visualstudio.com, **Xcode** from the App Store, and **Android Studio** from developer.android.com/studio.
2. In VS Code: **File > Open Folder**, pick this project (or clone it with **Clone Git Repository** and paste `https://github.com/manmohanpoonia/alpha-garage.git`).
3. Open **Terminal > New Terminal** and run `npm install`.

**Desktop app (Mac and Windows)**

- Try it: `npm run desktop`
- Make the Mac installer: `npm run build:mac` (the `.dmg` appears in `dist-desktop/`)
- Make the Windows installer: `npm run build:win` (best run on a Windows PC)

**iPhone app**

1. `npm run phone:sync`, then `npm run ios`. Xcode opens.
2. In Xcode, click **App** on the left, then **Signing & Capabilities**, and pick your Apple ID under **Team**.
3. Plug in the iPhone, pick it at the top, and press the ▶ button.
4. A free Apple ID works for 7 days at a time. For a permanent install on your phones (and the manager's), join the Apple Developer Program ($99 US a year) and share it through TestFlight.

**Android app**

1. `npm run phone:sync`, then `npm run android`. Android Studio opens.
2. Turn on **Developer options > USB debugging** on the phone, plug it in, and press ▶.
3. To give the manager a file to install: **Build > Build App Bundle(s) / APK(s) > Build APK(s)**, then send them the `.apk`.
