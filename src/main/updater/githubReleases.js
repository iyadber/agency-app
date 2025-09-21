const axios = require('axios');
const { app } = require('electron');

class GitHubReleasesService {
  constructor() {
    this.owner = process.env.GITHUB_OWNER || 'iyadber'; // Replace with your GitHub username
    this.repo = process.env.GITHUB_REPO || 'agency-app'; // Replace with your repository name
    this.token = process.env.GH_TOKEN || null; // Will be set via setToken method or from environment
    this.baseURL = 'https://api.github.com';
    
    console.log('GitHub Releases Service initialized:', {
      owner: this.owner,
      repo: this.repo,
      hasToken: !!this.token,
      baseURL: this.baseURL
    });
  }

  // Set GitHub personal access token for private repository access
  setToken(token) {
    this.token = token;
  }

  // Set repository information
  setRepository(owner, repo) {
    this.owner = owner;
    this.repo = repo;
  }

  // Get axios instance with proper headers
  getAxiosInstance() {
    const headers = {
      'Accept': 'application/vnd.github.v3+json',
      'User-Agent': `${app.getName()}/${app.getVersion()}`
    };

    // Add authorization header if token is available
    if (this.token) {
      headers['Authorization'] = `token ${this.token}`;
    }

    return axios.create({
      baseURL: this.baseURL,
      headers: headers,
      timeout: 30000 // 30 seconds timeout
    });
  }

  // Get the latest release
  async getLatestRelease() {
    try {
      const api = this.getAxiosInstance();
      const response = await api.get(`/repos/${this.owner}/${this.repo}/releases/latest`);
      
      const release = response.data;
      const currentVersion = app.getVersion();
      
      return {
        success: true,
        release: {
          name: release.name,
          tagName: release.tag_name,
          version: release.tag_name.replace(/^v/, ''), // Remove 'v' prefix if present
          body: release.body,
          publishedAt: release.published_at,
          prerelease: release.prerelease,
          draft: release.draft,
          downloadUrl: this.getDownloadUrl(release),
          isNewer: this.isNewerVersion(currentVersion, release.tag_name.replace(/^v/, ''))
        }
      };
    } catch (error) {
      console.error('Error fetching latest release:', error);
      
      if (error.response?.status === 404) {
        return {
          success: false,
          error: 'Repository not found or no releases available. Please check repository settings.'
        };
      } else if (error.response?.status === 401) {
        return {
          success: false,
          error: 'Authentication failed. Please check your GitHub token.'
        };
      } else if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
        return {
          success: false,
          error: 'Network error. Please check your internet connection.'
        };
      }
      
      return {
        success: false,
        error: `Failed to fetch release information: ${error.message}`
      };
    }
  }

  // Get all releases (paginated)
  async getAllReleases(page = 1, perPage = 10) {
    try {
      const api = this.getAxiosInstance();
      const response = await api.get(`/repos/${this.owner}/${this.repo}/releases`, {
        params: {
          page: page,
          per_page: perPage
        }
      });
      
      const releases = response.data.map(release => ({
        name: release.name,
        tagName: release.tag_name,
        version: release.tag_name.replace(/^v/, ''),
        body: release.body,
        publishedAt: release.published_at,
        prerelease: release.prerelease,
        draft: release.draft,
        downloadUrl: this.getDownloadUrl(release)
      }));
      
      return {
        success: true,
        releases: releases,
        pagination: {
          page: page,
          perPage: perPage,
          totalReleases: releases.length
        }
      };
    } catch (error) {
      console.error('Error fetching releases:', error);
      return {
        success: false,
        error: `Failed to fetch releases: ${error.message}`
      };
    }
  }

  // Get specific release by tag
  async getReleaseByTag(tag) {
    try {
      const api = this.getAxiosInstance();
      const response = await api.get(`/repos/${this.owner}/${this.repo}/releases/tags/${tag}`);
      
      const release = response.data;
      
      return {
        success: true,
        release: {
          name: release.name,
          tagName: release.tag_name,
          version: release.tag_name.replace(/^v/, ''),
          body: release.body,
          publishedAt: release.published_at,
          prerelease: release.prerelease,
          draft: release.draft,
          downloadUrl: this.getDownloadUrl(release)
        }
      };
    } catch (error) {
      console.error('Error fetching release by tag:', error);
      return {
        success: false,
        error: `Failed to fetch release: ${error.message}`
      };
    }
  }

  // Get download URL for the current platform
  getDownloadUrl(release) {
    const platform = process.platform;
    const arch = process.arch;
    
    // Look for appropriate asset based on platform
    let targetPattern;
    
    if (platform === 'win32') {
      targetPattern = /\.(exe|msi)$/i;
    } else if (platform === 'darwin') {
      targetPattern = /\.(dmg|pkg)$/i;
    } else if (platform === 'linux') {
      if (arch === 'x64') {
        targetPattern = /\.(AppImage|deb|rpm)$/i;
      } else {
        targetPattern = /\.(AppImage|deb|rpm)$/i;
      }
    }
    
    if (!targetPattern || !release.assets) {
      return null;
    }
    
    // Find matching asset
    const asset = release.assets.find(asset => 
      targetPattern.test(asset.name) && 
      !asset.name.includes('blockmap') // Exclude blockmap files
    );
    
    return asset ? asset.browser_download_url : null;
  }

  // Compare versions to determine if a release is newer
  isNewerVersion(currentVersion, releaseVersion) {
    // Remove 'v' prefix and any build metadata
    const current = currentVersion.replace(/^v/, '').split('-')[0];
    const release = releaseVersion.replace(/^v/, '').split('-')[0];
    
    const currentParts = current.split('.').map(Number);
    const releaseParts = release.split('.').map(Number);
    
    // Ensure both version arrays have the same length
    const maxLength = Math.max(currentParts.length, releaseParts.length);
    
    for (let i = 0; i < maxLength; i++) {
      const currentPart = currentParts[i] || 0;
      const releasePart = releaseParts[i] || 0;
      
      if (releasePart > currentPart) {
        return true;
      } else if (releasePart < currentPart) {
        return false;
      }
    }
    
    return false; // Versions are equal
  }

  // Test GitHub API connection
  async testConnection() {
    try {
      const api = this.getAxiosInstance();
      
      // First test basic GitHub API connectivity
      const response = await api.get(`/repos/${this.owner}/${this.repo}`);
      
      if (response.status === 200) {
        return {
          success: true,
          message: 'Successfully connected to GitHub API',
          repositoryInfo: {
            name: response.data.name,
            fullName: response.data.full_name,
            private: response.data.private,
            hasReleases: response.data.has_releases || false
          }
        };
      }
      
      return {
        success: false,
        error: 'Unexpected response from GitHub API'
      };
    } catch (error) {
      console.error('GitHub API connection test failed:', error);
      
      if (error.response?.status === 404) {
        return {
          success: false,
          error: 'Repository not found. Please check the repository name and ensure it exists.'
        };
      } else if (error.response?.status === 401) {
        return {
          success: false,
          error: 'Authentication failed. Please check your GitHub token and permissions.'
        };
      } else if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
        return {
          success: false,
          error: 'Network error. Please check your internet connection.'
        };
      }
      
      return {
        success: false,
        error: `Connection test failed: ${error.message}`
      };
    }
  }

  // Get repository information
  async getRepositoryInfo() {
    try {
      const api = this.getAxiosInstance();
      const response = await api.get(`/repos/${this.owner}/${this.repo}`);
      
      return {
        success: true,
        repository: {
          name: response.data.name,
          fullName: response.data.full_name,
          description: response.data.description,
          private: response.data.private,
          hasReleases: response.data.has_releases || false,
          defaultBranch: response.data.default_branch,
          createdAt: response.data.created_at,
          updatedAt: response.data.updated_at
        }
      };
    } catch (error) {
      console.error('Error fetching repository info:', error);
      return {
        success: false,
        error: `Failed to fetch repository information: ${error.message}`
      };
    }
  }

  // Download release asset (for manual download)
  async downloadAsset(assetUrl, onProgress) {
    try {
      const api = this.getAxiosInstance();
      
      const response = await api.get(assetUrl, {
        responseType: 'stream',
        headers: {
          'Accept': 'application/octet-stream'
        }
      });
      
      return {
        success: true,
        stream: response.data,
        contentLength: parseInt(response.headers['content-length'], 10) || 0
      };
    } catch (error) {
      console.error('Error downloading asset:', error);
      return {
        success: false,
        error: `Failed to download asset: ${error.message}`
      };
    }
  }
}

// Create singleton instance
const githubReleasesService = new GitHubReleasesService();

module.exports = githubReleasesService;
