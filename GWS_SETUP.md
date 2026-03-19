# GWS CLI Setup Guide

## ✅ Step 1: Installation Complete

GWS CLI is now installed! Version: `gws 0.12.0`

## Step 2: Set Up Google Cloud Project & OAuth

Since you don't have `gcloud` installed, follow these manual steps:

### 2.1 Create a Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Click on the project dropdown at the top
3. Click **"New Project"**
4. Enter a project name (e.g., "AI Document Parser")
5. Click **"Create"**

### 2.2 Configure OAuth Consent Screen

1. In your project, go to: **APIs & Services** → **OAuth consent screen**
   - Direct link: `https://console.cloud.google.com/apis/credentials/consent?project=YOUR_PROJECT_ID`
2. Select **"External"** (testing mode is fine for personal use)
3. Fill in the required fields:
   - **App name**: AI Document Parser (or any name)
   - **User support email**: Your email
   - **Developer contact**: Your email
4. Click **"Save and Continue"**
5. On the **Scopes** page, click **"Save and Continue"** (you can add scopes later)
6. On the **Test users** page:
   - ⚠️ **IMPORTANT**: Click **"Add Users"**
   - Add your Google account email address
   - Click **"Add"**
   - Click **"Save and Continue"**

### 2.3 Create OAuth Credentials

1. Go to **APIs & Services** → **Credentials**
   - Direct link: `https://console.cloud.google.com/apis/credentials?project=YOUR_PROJECT_ID`
2. Click **"+ CREATE CREDENTIALS"** → **"OAuth client ID"**
3. If prompted, configure the OAuth consent screen (you can skip if already done)
4. Select **Application type**: **"Desktop app"**
5. Enter a name (e.g., "GWS CLI Client")
6. Click **"Create"**
7. **Download the JSON file** - it will be named something like `client_secret_XXXXX.json`

### 2.4 Save Credentials

1. Create the GWS config directory:
   ```bash
   mkdir -p ~/.config/gws
   ```

2. Move the downloaded JSON file to the config directory:
   ```bash
   mv ~/Downloads/client_secret_*.json ~/.config/gws/client_secret.json
   ```
   
   (Adjust the path if your file is in a different location)

### 2.5 Enable Required APIs

Enable the Google Workspace APIs you'll need:

1. Go to **APIs & Services** → **Library**
2. Search for and enable:
   - **Google Drive API**
   - **Google Docs API**
   - **Gmail API** (if needed)
   - **Google Sheets API** (if needed)
   - **Google Calendar API** (if needed)

Or use direct links:
- Drive API: `https://console.cloud.google.com/apis/library/drive.googleapis.com`
- Docs API: `https://console.cloud.google.com/apis/library/docs.googleapis.com`

## Step 3: Authenticate

Now run:

```bash
gws auth login
```

This will:
1. Open your browser
2. Ask you to select your Google account
3. Show a consent screen (may say "Google hasn't verified this app" - click **"Advanced"** → **"Go to [app name] (unsafe)"**)
4. Select the scopes you need (or select all)
5. Complete authentication

## Step 4: Test It

Test that everything works:

```bash
# List your Google Drive files
gws drive files list --params '{"pageSize": 5}'

# Get help for any service
gws docs --help
gws drive --help
```

## Troubleshooting

### "Access blocked" or 403 error
- Make sure you added yourself as a **Test user** in the OAuth consent screen

### "redirect_uri_mismatch"
- Make sure you created the OAuth client as **"Desktop app"** type, not "Web application"

### "API not enabled"
- Enable the required APIs in Google Cloud Console (see Step 2.5)

### "Google hasn't verified this app"
- This is normal for testing mode. Click **"Advanced"** → **"Go to [app name] (unsafe)"** to proceed.

## Alternative: Install gcloud for Automated Setup

If you prefer automated setup, install `gcloud`:

```bash
# macOS
brew install --cask google-cloud-sdk

# Then run
gws auth setup
```

This will automatically create the project, enable APIs, and set up OAuth for you.
