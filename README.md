# KorfStat Pro 🏀

[![CI/CD Pipeline](https://github.com/NesiciCoding/korfstat-pro/actions/workflows/ci.yml/badge.svg)](https://github.com/NesiciCoding/korfstat-pro/actions/workflows/ci.yml)
[![codecov](https://codecov.io/gh/NesiciCoding/korfstat-pro/branch/main/graph/badge.svg)](https://codecov.io/gh/NesiciCoding/korfstat-pro)
[![Node.js Version](https://img.shields.io/badge/node-%3E%3D20.0.0-brightgreen)](https://nodejs.org/)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**The Ultimate Korfball Statistics & Management Tool**

Welcome to **KorfStat Pro**, a professional-grade application designed to help Korfball teams, coaches, and officials track match statistics, manage game clocks, and visualize performance in real-time. Whether you are a coach looking for detailed insights or a table official managing the scoreboard, KorfStat Pro makes it simple.

---

## 🚀 Getting Started (For Beginners)

Running KorfStat Pro is as easy as 1-2-3. You don't need to be a programmer to use this!

First, download and install [Node.js](https://nodejs.org/) (the "LTS" version is recommended).

### 1. Installation
Open your computer's terminal (Command Prompt on Windows, Terminal on Mac, Dealer's choice on Linux) and navigate to the project folder. Then run:

```bash
npm install
```
*This command downloads all the necessary "ingredients" the app needs to run.*

### 2. Environment Setup (Optional - for AI Features)

To use AI-powered features (match analysis, strategy reports, live commentary), you'll need a Gemini API key:

1. Copy the example environment file:
   ```bash
   cp .env.example .env
   ```

2. Get your free API key from [Google AI Studio](https://makersuite.google.com/app/apikey)

3. Open the `.env` file and replace `your_api_key_here` with your actual API key:
   ```
   VITE_GEMINI_API_KEY=your_actual_api_key_here
   ```

> **Note:** The app works perfectly without an API key! You'll still have full access to match tracking, statistics, timers, and all core features. AI features will simply be disabled.

### 2b. Cloud Sync & Clubs (Optional — Supabase)

Cloud sync, clubs, and subscriptions use [Supabase](https://supabase.com/). The app still works offline without it, but you need a project for cloud features.

1. Create a free project at the [Supabase dashboard](https://supabase.com/dashboard).
2. Run the SQL migration(s) in [`supabase/migrations/`](supabase/migrations/) against the project:
   - **Supabase CLI:** `supabase link --project-ref <your-project-ref>` then `supabase db push`.
   - **SQL Editor:** open `supabase/migrations/20261227000000_initial_schema.sql` and run it.
   
   The migration creates the `clubs`, `club_invites`, `club_members`, `subscriptions`, `matches`, and `match_events` tables, indexes, Row Level Security (RLS) policies, and the `create_club_with_owner`, `join_club_by_invite`, and `get_club_invite` functions. See [`supabase/README.md`](supabase/README.md) for the full schema and policy matrix.
3. In **Authentication → Providers**, enable **Email** (and any other sign-in providers you want). Add your app URL to **URL Configuration → Redirect URLs**.
4. Copy the Project URL and **anon public** key from **Project Settings → API** into `.env`:
   ```bash
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-public-key
   ```
5. Restart `npm run dev:multi`. Sign in, then create a club or join one with the invite code from Club Settings (owners and admins can see the code).

> **Note:** Without these values the login page shows a setup banner and cloud sign-in is disabled, but you can still use **Offline/Guest Mode** with match tracking, statistics, timers and all core features. The GitHub Pages demo works the same way.

**Migrating existing local matches (optional):** `scripts/backfillToSupabase.js` uploads SQLite matches to Supabase. It needs server-side variables that must never be exposed in the browser bundle:

```bash
SUPABASE_URL=https://your-project.supabase.co \
SUPABASE_SERVICE_KEY=your-service-role-key \
USER_ID=your-auth-user-uuid \
CLUB_ID=your-club-uuid \
node scripts/backfillToSupabase.js
```

The `SERVICE_KEY` bypasses RLS, so keep it out of `.env`-style `VITE_*` variables and never commit it. No Supabase Storage bucket is required: logos and player photos are still served from the local server uploads folder.

### 3. Start the App
To launch the application, run:

```bash
npm run dev:multi
```
Once you see a message saying "Local: http://localhost:3000", open your web browser (Chrome, Edge, Safari) and go to:
**`http://localhost:3000`**

If you want to use the app on another device on the same network, you can access it by navigating to the IP address of the device running the app in a browser. This can be found in the terminal output by looking for "Network: http://**[[your ip address]]**:3000".

This can be useful when you have multiple devices needed to record statistics during a match, and use the game and shot clock at the same time. This is all synced up, so you can use the app on multiple devices at the same time, also allowing you to show the statistics **LIVE** on a livestream or screens around the hall.
 
When launching using the app will automatically start in the background and you can access it by navigating to the IP address of the device running the app in a browser. 

### How the client finds the server
The client uses one helper, `getServerBase()` in `lib/serverUrl.ts`, for every REST, upload and Socket.IO connection:

- **Development (`npm run dev:multi`):** the app runs on `http://localhost:3000`, and the client calls the local server at `http://localhost:3002`.
- **LAN / other devices:** devices open the app on the host machine's IP; the client uses the same protocol and host with port `3002` (for example `http://192.168.1.10:3002`). Set `VITE_SERVER_PORT` to use a different port.
- **HTTPS / GitHub Pages / remote hosting:** set `VITE_SERVER_URL` to the full server URL (for example `https://korfstat.example.com`) in `.env` and in the build environment. An HTTPS page cannot call the default HTTP local server. A full `VITE_API_URL` is also accepted for older deployments.
- **Tauri desktop:** `tauri://localhost` connects to `http://localhost:3002`, or to `VITE_SERVER_URL` when it is configured.

---

## 📱 Key Features & Modules

KorfStat Pro has grown into a comprehensive suite of tools for all aspects of managing, officiating, and broadcasting Korfball. The application is divided into several powerful modules:

### ⚙️ Core Management
- **Home Dashboard**: Central hub for accessing all features.
- **Match & Season Manager**: Set up matches, group them into seasons, and manage club details/team rosters.
- **Tournament Formats**: Automatically generate Leagues, Knockout Brackets, and Group Stages with printable PDF exports.

### ⏱️ Live Tracking & Officiating
- **Match Tracker**: Real-time input of goals, fouls, substitutions, and timeouts with full Undo/Redo support.
- **Jury & Spotter Views**: Dedicated remote interfaces for table officials and designated spotters.
- **Precision Clocks**: Professional-grade Game Clock and a decoupled 25s Shot Clock.

### 📺 Broadcasting & Display
- **Stream Overlays & Director**: Fully customizable graphics (gradients, team logos) for OBS/vMix, controlled via a dedicated Director dashboard.
- **Live Stats (Big Screen)**: Formatted views optimized for in-arena displays and livestreams.

### 📊 Analysis & Integrations
- **Extensive Stats & AI**: Automated insights, Strategy Planner whiteboard, and PDF/Excel/JSON data exports.
- **Social Media Graphics**: Rapid export tool to create beautifully formatted score graphics for social media.
- **Hardware & App Integrations**: Native Tauri desktop builds, full Bitfocus Companion API support (Stream Deck), and a companion Wear OS referee watch app.

> 📚 **Want to learn more?** For in-depth explanations of every feature, how to use them, and our future roadmap, please check out the **[KorfStat Pro Wiki](korfstat-pro.wiki/Home.md)**! Specifically, our [Feature Lock and Roadmap](korfstat-pro.wiki/Feature-Lock-and-Roadmap.md) outlines the full extent of the application's capabilities.

---

## 🚀 Deployment Guide

### Building for Production

To create an optimized production build:

```bash
npm run build
```

This creates a `dist` folder with optimized, minified files ready for deployment.

### Preview Production Build

To test the production build locally:

```bash
npm run preview
```

### Deployment Options

**Option 1: Static Hosting (Netlify, Vercel, GitHub Pages)**
1. Set the build environment variables in your hosting dashboard:
   - `VITE_SUPABASE_URL` (optional, needed for cloud sign-in and sync)
   - `VITE_SUPABASE_ANON_KEY` (optional, needed for cloud sign-in and sync)
2. Run `npm run build`
3. Deploy the `dist` folder to your hosting service

**GitHub Pages (this repository's CI workflow):**
The Pages site is a demo and always deploys. To enable cloud sign-in on it, add both values as repository secrets:
1. Open **Settings > Secrets and variables > Actions**.
2. Add repository secrets `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. The `build` job passes the secrets to the build when they are set. Without them the build still succeeds and the demo uses Offline/Guest Mode.

**Option 2: VPS/Server Deployment**
1. Clone the repository on your server
2. Run `npm install`  
3. Create `.env` file with your configuration
4. Build the frontend and start the Express server (it serves the app, assets, API, uploads and WebSockets on port 3002):
   ```bash
   npm run build
   npm run server
   ```
   To keep it running with a process manager like `pm2`:
   ```bash
   npm install -g pm2
   pm2 start npm --name "korfstat" -- run server
   ```
   Open `http://<server-ip>:3002` in a browser.

**Environment Variables for Production:**
- `VITE_SUPABASE_URL` - Your Supabase project URL (optional, needed for cloud sign-in and sync)
- `VITE_SUPABASE_ANON_KEY` - Your Supabase anon key (optional, needed for cloud sign-in and sync)
- `VITE_GEMINI_API_KEY` - Your Gemini API key
- `VITE_SERVER_URL` - Full URL of the KorfStat server when the app is hosted on HTTPS or another domain
- `VITE_SERVER_PORT` - Local server port (default `3002`)
- Configure CORS in `server/index.js` for your domain

---

## 🛠 Troubleshooting

**"The build failed!"**
If you see errors about "npm run build" failing, it usually means there is a conflict in the files. 
- Try deleting `node_modules` and running `npm install` again.
- Ensure you have the latest version of Node.js installed (LTS version recommended).
- Check that all dependencies in `package.json` are compatible.

**"The clock looks weird"**
- The app uses advanced syncing. If the clock seems stuck, try refreshing the page. Your match state is saved automatically!

**"npm: command not found"**
- You need to install Node.js first. Download it from [nodejs.org](https://nodejs.org/).

**"concurrently: command not found" or "vitest: command not found"**
- Run `npm install` to install all dependencies before starting the app.

**"WebSocket connection failed"**
- Ensure the server is running (this should start automatically with `npm run dev:multi`).
- Check your firewall settings if using multiple devices on the network.

**"Cloud sign-in is not configured"**
- Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env`, then restart the dev server.
- For the GitHub Pages site, add both values as repository secrets under **Settings > Secrets and variables > Actions**.
- Without them you can still use **Offline/Guest Mode**.

**"AI features not working"**
- Verify your `VITE_GEMINI_API_KEY` is set correctly in the `.env` file.
- Ensure the `.env` file is in the root directory of the project.
- Restart the dev server after changing environment variables.

**"App not accessible from other devices"**
- Ensure all devices are on the same network.
- Check firewall settings to allow connections on port 3000 and 3002.
- Try accessing via the IP address shown in the terminal (Network: http://x.x.x.x:3000).

**"Match data lost after refresh"**
- Match data is stored in browser localStorage. Clearing browser data will erase matches.
- Use the export features (PDF, Excel, JSON) to backup important matches.

**Need more help?**
- Check the [GitHub Issues](https://github.com/yourusername/korfstat-pro/issues) page
- Review the code documentation in the source files
- Create a new issue with details about your problem

---

*Built with ❤️ for the Korfball community.*
