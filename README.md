# LENS — Photography website

A modern portfolio website with a private **Studio** page where the photographer
signs in and uploads photos straight from his computer or phone.

- **Photos** are stored on **Cloudinary**, which automatically creates fast, sharp versions for phones and big screens.
- **Login and photo details** (title, category, order, etc.) are stored in **Supabase**.
- The website itself is plain HTML/CSS/JS, hosted for free on **Vercel** (settings included in `vercel.json`).

Until the setup steps are done, the site runs in **demo mode** with free sample photos from Unsplash, so you can show the design to the client first.

---

## What's in the folder

```
index.html                 Public website
vercel.json                Vercel hosting settings
admin.html                 Studio (login + upload + manage)
assets/js/config.js        ← ALL names, text, contact details and connection keys
assets/css/                Styles
assets/js/                 Scripts
demo/                      Backup sample images for demo mode (delete when live)
supabase/schema.sql        Database setup (paste into Supabase)
supabase/functions/cloudinary/index.ts   Secure upload helper (paste into Supabase)
```

---

## Setup (about 20 minutes, all free)

### 1. Create a Cloudinary account
1. Sign up at https://cloudinary.com (the free plan is enough to start).
2. On the dashboard, note down the **Cloud name**, **API Key** and **API Secret**.
   *The API Secret must never go into the website files. It only goes into Supabase (step 4).*

### 2. Create a Supabase project
1. Sign up at https://supabase.com → **New project**.
2. Open **Project Settings → API** (or **API Keys**) and note down the **Project URL** and the **anon / publishable** key.
3. Open **SQL Editor → New query**, paste the whole of `supabase/schema.sql`, and press **Run**.

### 3. Create the photographer's login
1. In Supabase go to **Authentication → Users → Add user → Create new user**.
   Enter his email and a strong password, and tick **Auto Confirm User**.
2. Back in the **SQL Editor**, run this with his email:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'photographer@example.com'
   on conflict do nothing;
   ```
3. Go to **Authentication → Sign In / Providers** and turn **off** "Allow new users to sign up",
   so nobody else can create an account.

### 4. Add the secure upload helper (Edge Function)
1. In Supabase go to **Edge Functions → Secrets** and add:
   | Name | Value |
   |---|---|
   | `CLOUDINARY_CLOUD_NAME` | your cloud name |
   | `CLOUDINARY_API_KEY` | your API key |
   | `CLOUDINARY_API_SECRET` | your API secret |
   | `CLOUDINARY_FOLDER` | `portfolio` (optional) |
2. Go to **Edge Functions → Deploy a new function → Via editor**. Name it exactly **`cloudinary`**,
   paste in the contents of `supabase/functions/cloudinary/index.ts`, and deploy.
   *(Or, with the Supabase CLI: `supabase functions deploy cloudinary`.)*
3. If uploads later fail with a 401 error, open the function's settings and turn off
   **"Verify JWT with legacy secret"** / **"Enforce JWT verification"**. The function checks the login itself.

### 5. Connect the website
Open `assets/js/config.js` and fill in:
```js
supabase: { url: "https://YOUR-PROJECT.supabase.co", anonKey: "YOUR-ANON-KEY" },
cloudinary: { cloudName: "YOUR-CLOUD-NAME" },
```
While you're there, change the name, about text, email, phone and Instagram details.

### 6. Put it online with Vercel
The folder already contains `vercel.json`, which gives clean links (`/admin` instead of `/admin.html`),
caching for speed, and hides the Studio page from Google.

**Option A: GitHub (recommended, because every change goes live automatically)**
1. Create a free account at https://github.com and make a new **private** repository (e.g. `lens-photography`).
2. Upload the *contents* of this folder (`index.html`, `admin.html`, `vercel.json`, `assets/`, ...) to it.
   On the repo page use **Add file → Upload files** and drag them in, then **Commit changes**.
3. Sign in at https://vercel.com with your GitHub account → **Add New… → Project** → pick the repository → **Import**.
4. Leave every setting as it is (Framework Preset: **Other**, no build command, output directory blank) and press **Deploy**.
5. About 30 seconds later you get a link like `lens-photography.vercel.app`.
   From then on, editing a file on GitHub (e.g. `assets/js/config.js`) redeploys the site by itself.

**Option B: from your computer (needs Node.js installed)**
```bash
cd path/to/lens          # the folder containing index.html
npx vercel               # first time: log in, accept the defaults
npx vercel --prod        # publish to the live address
```

**Use his own domain (e.g. lensphotography.com.au)**
Vercel → the project → **Settings → Domains → Add**, type the domain, then copy the DNS records Vercel shows
into the domain registrar's DNS settings (e.g. GoDaddy, Crazy Domains, VentraIP). HTTPS is set up automatically.

**After it's live:** in Supabase → **Authentication → URL Configuration**, set **Site URL** to the Vercel address
(or his domain). You can delete the `demo/` folder once the site is connected.

---

## Editing the website text

Everything visitors read is in **`assets/js/config.js`**, in plain English with notes:
- the name, location and the "Now booking" line
- the intro statement and the three big numbers (**replace with real figures**, or remove)
- **Services**: titles, descriptions, what's included and "From $…" prices
- **How it works** steps, the **About** text and signature, **FAQ** questions and answers
- **Kind words**: add *real* client reviews here and the testimonials section appears automatically
- contact email, phone, Instagram and Facebook

Wrap words in `*asterisks*` to show them in the elegant italic font.

## Contact form

The enquiry form works straight away: it opens the visitor's email app with the message filled in.
To receive enquiries **directly by email** instead (recommended):
1. Go to https://web3forms.com, enter the photographer's email address and get a free **Access Key**.
2. Paste it into `config.js` → `contact.formAccessKey`.

---

## How the photographer uses it

1. Go to **yoursite.com/admin** (there's also a small "Studio login" link in the footer) and sign in.
2. **Drag photos into the box** (or tap it on a phone to choose from the camera roll).
   Pick a category, then press **Upload**. Each photo shows its own progress bar.
3. Under **Your photos**:
   - ★ puts a photo in the big header slideshow on the home page.
   - The eye icon hides or shows a photo on the website.
   - The pencil icon (or clicking a photo) edits its title, category and description, or deletes it.
   - Drag photos to change their order. On a phone, use "Move to the start of the gallery" in the edit panel.

Good to know:
- Files over about 10 MB (the Cloudinary free-plan limit) and HEIC-style formats the browser can read are automatically converted to a high-quality JPEG of at most 4096 px before upload.
  If an iPhone HEIC photo fails, set the iPhone's **Settings → Camera → Formats → Most Compatible**, or export as JPEG.
- Camera, lens and settings (f-stop, shutter, ISO) are read from the photo and shown in the photo viewer.
- New uploads appear first in the gallery.

## Costs
Both services are free at portfolio scale. Cloudinary's free plan gives 25 monthly credits, shared between storage, bandwidth and image processing.
Supabase is only used for small text records, so it stays well inside its free plan.
Note that Supabase pauses free projects after a week of inactivity. A paused project can be restored from the Supabase dashboard.
For a business site, the Pro plan ($25/month) avoids pausing completely.

## Backups
Cloudinary keeps the uploaded files. For an extra copy, the photographer can keep his originals in Google Drive, Dropbox or on an external drive as usual.
