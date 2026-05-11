# Productivity Tracker Chrome Extension

Chrome Extension with a MERN backend for tracking website time, blocking distracting sites, syncing user preferences, and generating daily productivity reports.

## Features

- User registration and login with JWT authentication
- Real-time website time tracking in the Chrome background service worker
- Distracting website block list with a custom blocked page
- Productive site preferences for productivity scoring
- Daily productivity report with total, productive, and distracting time
- MongoDB storage for users, preferences, and synced tracking data
- Cross-device sync through the backend API

## Project Structure

```text
backend/                 Express, MongoDB, auth, tracking, reports
extension/               Chrome extension source
extension/popup-react/   React popup dashboard
```

## Backend Setup

```bash
cd backend
npm install
copy .env.example .env
npm run dev
```

Update `backend/.env` with your MongoDB connection string and JWT secret.

## Extension Setup

```bash
cd extension/popup-react
npm install
npm run build
```

Then open Chrome:

1. Go to `chrome://extensions`.
2. Enable Developer mode.
3. Click `Load unpacked`.
4. Select the `extension` folder.

The backend must run at `http://localhost:5000` for local development.

## Git Upload Checklist

```bash
git init
git add .
git commit -m "Build productivity tracker Chrome extension"
git branch -M main
git remote add origin <your-repository-url>
git push -u origin main
```
