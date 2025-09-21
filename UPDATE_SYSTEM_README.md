# GitHub Release-Based Update System

This document explains how to set up and use the GitHub release-based automatic update system for your private repository.

## 🚀 Features

- ✅ **Private Repository Support**: Works with private GitHub repositories using personal access tokens
- ✅ **Automatic Update Detection**: Checks for new releases automatically on app startup
- ✅ **Manual Update Checking**: Users can manually check for updates in settings
- ✅ **Download Progress**: Real-time download progress indication
- ✅ **User Controlled Updates**: Users decide when to download and install updates
- ✅ **Update Notifications**: Non-intrusive notifications for available updates
- ✅ **Release Information**: Shows version details, release notes, and publication dates
- ✅ **Secure Token Storage**: GitHub tokens are stored securely using electron-store

## 🛠️ Setup Instructions

### 1. GitHub Personal Access Token

1. Go to **GitHub Settings** → **Developer settings** → **Personal access tokens** → **Tokens (classic)**
2. Click **"Generate new token (classic)"**
3. Give your token a descriptive name (e.g., "Agency App Auto-Updates")
4. Select the following permissions:
   - ✅ **repo** (Full control of private repositories)
   - ✅ **repo:status** (Access commit status)
   - ✅ **public_repo** (Access public repositories - optional)
5. Click **"Generate token"**
6. **IMPORTANT**: Copy the token immediately - you won't be able to see it again!

### 2. Environment Configuration

1. Copy `.env.example` to `.env` in your project root:
```bash
cp .env.example .env
```

2. Edit `.env` and fill in your information:
```bash
# GitHub Personal Access Token
GH_TOKEN=ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Your GitHub username/organization
GITHUB_OWNER=your-github-username

# Your repository name
GITHUB_REPO=agency-app

# Update configuration (optional)
UPDATE_AUTO_CHECK=true
UPDATE_CHECK_INTERVAL=3600000
UPDATE_DOWNLOAD_AUTO=false
```

### 3. Update Configuration Files

Update the following files with your actual repository information:

#### `src/main/updater/autoUpdater.js`
```javascript
// The system now uses environment variables, but you can also hard-code:
const owner = 'your-github-username';
const repo = 'your-repository-name';
```

#### `src/main/updater/githubReleases.js`
```javascript
// The system now uses environment variables, but you can also hard-code:
this.owner = 'your-github-username';
this.repo = 'your-repository-name';
```

### 4. Building and Publishing Releases

#### For Electron Forge:
1. Update `package.json` version:
```json
{
  "version": "1.1.0"
}
```

2. Build and publish:
```bash
npm run make
```

3. Create a GitHub release:
   - Go to your repository → **Releases** → **Create a new release**
   - Create a tag (e.g., `v1.1.0`)
   - Upload the built files from `out/make/` directory
   - Write release notes
   - Publish the release

#### File Upload Requirements:
Upload these files to your GitHub release:
- **Windows**: `*.exe` (setup file) and `*.nupkg` (update package)
- **macOS**: `*.dmg` or `*.pkg`
- **Linux**: `*.AppImage`, `*.deb`, or `*.rpm`

### 5. Runtime Configuration (In App)

Users can configure the update system in **Settings** → **Updates**:

1. **GitHub Repository Configuration**:
   - Enter GitHub Owner/Username
   - Enter Repository Name
   - Enter GitHub Token
   - Test Connection

2. **Update Actions**:
   - Check for Updates
   - Get Latest Release Info
   - View Recent Releases

## 🔧 How It Works

### Update Flow:
1. **App Startup**: Automatically checks for updates (after 10 seconds delay)
2. **Update Available**: Shows notification to user
3. **User Action**: User can download update or remind later
4. **Download**: Shows progress bar during download
5. **Install**: User can install immediately or on next app restart

### File Structure:
```
src/
├── main/
│   ├── updater/
│   │   ├── autoUpdater.js       # Main auto-updater service
│   │   └── githubReleases.js    # GitHub API integration
│   └── main.js                  # IPC handlers for updates
├── renderer/
│   ├── components/
│   │   └── notifications/
│   │       └── UpdateNotification.jsx  # Update notification UI
│   └── pages/
│       └── settings/
│           └── SettingsPage.jsx # Update settings UI
└── preload.js                   # API exposure to renderer
```

## 🎨 User Interface

### Settings Page - Updates Tab:
- **Current Version Info**: Shows current app version and last check time
- **Repository Configuration**: GitHub token and repository setup
- **Update Actions**: Manual update checking and release information
- **Download Progress**: Visual progress indicator
- **Update Status**: Available/Downloaded/Ready indicators

### Update Notifications:
- **Non-intrusive**: Appears in top-right corner
- **Actionable**: Download, Install, or Remind Later buttons
- **Progress**: Real-time download progress
- **Dismissible**: Can be closed by user

## 🛡️ Security

- **Token Storage**: GitHub tokens are stored encrypted using `electron-store`
- **Private Repositories**: Full support for private repos with proper authentication
- **Secure Updates**: Updates are verified through GitHub's secure infrastructure
- **User Control**: Users have full control over when updates are downloaded and installed

## 🔍 Troubleshooting

### Common Issues:

1. **"Repository not found"**:
   - Check GitHub token permissions
   - Verify repository owner and name
   - Ensure repository exists and is accessible

2. **"Authentication failed"**:
   - Generate a new GitHub token
   - Ensure token has `repo` permissions
   - Check token hasn't expired

3. **"No updates available"**:
   - Ensure you've created a GitHub release
   - Check release is not a draft
   - Verify release has proper assets uploaded

4. **"Update download failed"**:
   - Check internet connection
   - Verify GitHub release has correct files
   - Check file permissions and storage space

### Debug Information:
Check the console logs for detailed information:
- Auto-updater configuration
- GitHub API responses
- Download progress
- Error details

## 📝 Development Notes

### Testing Updates:
1. Create a test release with a higher version number
2. Install the current version of your app
3. Check for updates in Settings
4. Verify the update process works correctly

### Version Numbering:
- Use semantic versioning (e.g., `1.0.0`, `1.1.0`, `2.0.0`)
- GitHub tags should match package.json version
- Prefix tags with 'v' (e.g., `v1.0.0`) - optional but recommended

### CI/CD Integration:
Consider setting up GitHub Actions to automatically:
1. Build your app on version tag
2. Create GitHub release
3. Upload built assets
4. Trigger update notifications

## 🆘 Support

If you encounter issues:
1. Check the console for error messages
2. Verify your GitHub token and permissions
3. Test with a simple public repository first
4. Check that all dependencies are installed
5. Ensure your build process creates the correct file types

## 🔄 Update Checklist

When releasing a new version:
- [ ] Update `package.json` version
- [ ] Build the application (`npm run make`)
- [ ] Create GitHub release with proper tag
- [ ] Upload all platform-specific files
- [ ] Write clear release notes
- [ ] Test update process on different platforms
- [ ] Notify users of available update (optional)

---

**Note**: This update system uses `electron-updater` with GitHub releases as the update server. Make sure your app is properly code-signed for production use, especially on macOS and Windows, to avoid security warnings.
