const { app } = require('electron');
const fs = require('fs').promises;
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const LICENSE_FILE = 'license.json';

async function getLicensePath() {
  const userData = app.getPath('userData');
  try { await fs.mkdir(userData, { recursive: true }); } catch (e) {}
  return path.join(userData, LICENSE_FILE);
}

function getMachineId() {
  const seed = os.hostname() + app.getPath('userData');
  return crypto.createHash('sha256').update(seed).digest('hex');
}

async function saveLicense(data) {
  const p = await getLicensePath();
  await fs.writeFile(p, JSON.stringify(data), 'utf8');
}

async function loadLicense() {
  try {
    const p = await getLicensePath();
    const content = await fs.readFile(p, 'utf8');
    return JSON.parse(content);
  } catch (err) {
    return null;
  }
}

async function deleteLicense() {
  try {
    const p = await getLicensePath();
    await fs.unlink(p);
    return true;
  } catch (err) {
    return false;
  }
}

async function activate(key, serverUrl = 'https://your-server.com') {
  try {
    const payload = { key, machineId: getMachineId() };
    const url = `${serverUrl.replace(/\/$/, '')}/api/license/activate`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (!res.ok || !json.success) return { success: false, error: json.error || 'Activation failed' };
    await saveLicense({ key, serverResponse: json, activatedAt: new Date().toISOString() });
    return { success: true, data: json };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

async function deactivate(serverUrl = 'https://your-server.com') {
  try {
    const license = await loadLicense();
    if (!license || !license.key) return { success: false, error: 'No license found' };
    const payload = { key: license.key, machineId: getMachineId() };
    const url = `${serverUrl.replace(/\/$/, '')}/api/license/deactivate`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    await deleteLicense();
    return { success: true, data: json };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

async function checkStatus(serverUrl = 'https://your-server.com') {
  try {
    const license = await loadLicense();
    if (!license || !license.key) return { success: false, error: 'No license stored' };
    const payload = { key: license.key, machineId: getMachineId() };
    const url = `${serverUrl.replace(/\/$/, '')}/api/license/status`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    return { success: res.ok && json.success, data: json };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

async function isLicenseValid() {
  try {
    const license = await loadLicense();
    if (!license) return false;

    // Check if serverResponse indicates invalid
    if (license.serverResponse && license.serverResponse.valid === false) return false;

    // Check expiration date if present
    if (license.serverResponse && license.serverResponse.expiresAt) {
      const expiresAt = new Date(license.serverResponse.expiresAt);
      if (expiresAt < new Date()) return false;
    }

    // If no expiration info, assume valid if license exists
    return true;
  } catch (err) {
    console.error('Error checking license validity:', err);
    return false;
  }
}

module.exports = {
  activate,
  deactivate,
  checkStatus,
  loadLicense,
  deleteLicense,
  isLicenseValid
};
