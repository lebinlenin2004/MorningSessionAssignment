# Team Morning Scheduler

A static web app for assigning teams and members to daily morning session roles:

- Host
- Quote of the Day
- Self Intro
- Topic
- Presentation

## Features

- Add team profiles with team name, leader, leader email, and members.
- Assign a morning-session role to a selected team member.
- View today's assigned teams and members from the dashboard.
- Generate email notification drafts to the team leader immediately after saving assignments.
- Store data in browser `localStorage`.

## Run Locally

Open `index.html` directly in a browser.

## Free Deployment

### Option 1: Vercel

1. Create a GitHub repository and upload this folder.
2. Go to Vercel and choose **Add New Project**.
3. Import the GitHub repository.
4. Framework preset: **Other**.
5. Build command: leave empty.
6. Output directory: `.`.
7. Click **Deploy**.

### Option 2: GitHub Pages

1. Create a GitHub repository and upload this folder.
2. Open the repository **Settings**.
3. Go to **Pages**.
4. Set source to **Deploy from a branch**.
5. Select branch `main` and folder `/root`.
6. Save. GitHub will give you a public Pages URL.

## Email Notes

This static version cannot silently send real email because mail credentials must not be stored in browser code. It creates a mail queue with `mailto:` drafts for each team leader. To send automatically, add a backend mail service such as Node + Nodemailer, SendGrid, Mailgun, or AWS SES.

## Database And Authentication

This project is ready for Supabase Auth and Supabase Postgres.

1. Create a free Supabase project.
2. Open the Supabase SQL Editor.
3. Paste and run the SQL from `supabase-schema.sql`.
4. In Supabase, go to **Project Settings > API**.
5. Copy the Project URL and anon public key.
6. Open `supabase-config.js`.
7. Paste the values:

```js
window.MORNINGDESK_SUPABASE = {
  url: "https://your-project.supabase.co",
  anonKey: "your-anon-public-key"
};
```

After this, the app shows a sign-in screen and stores teams, assignments, and mail queue records in Supabase. If the config is blank, the app stays in local browser-storage mode.
