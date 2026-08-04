const { app } = require('electron');
const fs = require('fs').promises;
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const LICENSE_FILE = 'license.enc'; // Changed extension to indicate encrypted
const SALT = 'agency-app-secure-salt-v1'; // Salt for key derivation

async function getLicensePath() {
  const userData = app.getPath('userData');
  try { await fs.mkdir(userData, { recursive: true }); } catch (e) {}
  return path.join(userData, LICENSE_FILE);
}

function getMachineId() {
  try {
    // Collect hardware/OS specific info
    const cpus = os.cpus().map(cpu => cpu.model).join('|');
    const hostname = os.hostname();
    const platform = os.platform();
    const arch = os.arch();
    const totalMem = os.totalmem();
    
    // Combine into a seed
    const seed = `${hostname}-${platform}-${arch}-${cpus}-${totalMem}`;
    
    // Hash it
    return crypto.createHash('sha256').update(seed).digest('hex');
  } catch (error) {
    // Fallback to a simpler ID if something fails
    console.error('Error generating machine ID:', error);
    const fallbackSeed = os.hostname() + app.getPath('userData');
    return crypto.createHash('sha256').update(fallbackSeed).digest('hex');
  }
}

function getEncryptionKey() {
  // Derive a 32-byte key from the machine ID and salt
  return crypto.scryptSync(getMachineId(), SALT, 32);
}

function encrypt(text) {
  const iv = crypto.randomBytes(16);
  const key = getEncryptionKey();
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  
  const authTag = cipher.getAuthTag().toString('hex');
  
  return JSON.stringify({
    iv: iv.toString('hex'),
    content: encrypted,
    tag: authTag
  });
}

function decrypt(encryptedJson) {
  try {
    const { iv, content, tag } = JSON.parse(encryptedJson);
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'hex'));
    
    decipher.setAuthTag(Buffer.from(tag, 'hex'));
    
    let decrypted = decipher.update(content, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (error) {
    // Decryption failed (wrong key/machine or tampered file)
    return null;
  }
}

async function saveLicense(data) {
  const p = await getLicensePath();
  const encrypted = encrypt(JSON.stringify(data));
  await fs.writeFile(p, encrypted, 'utf8');
}

async function loadLicense() {
  try {
    const p = await getLicensePath();
    const content = await fs.readFile(p, 'utf8');
    const decrypted = decrypt(content);
    
    if (!decrypted) return null;
    
    return JSON.parse(decrypted);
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
    
    // Save license with activation timestamp
    await saveLicense({ 
      key, 
      serverResponse: json, 
      activatedAt: new Date().toISOString(),
      lastCheck: new Date().toISOString()
    });
    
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
    
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      await res.json(); // Consume response
    } catch (e) {
      console.warn('Deactivation on server failed, but removing local license anyway', e);
    }

    await deleteLicense();
    return { success: true };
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
    
    if (res.ok && json.success) {
      // Update local license with latest server info
      await saveLicense({
        ...license,
        serverResponse: json,
        lastCheck: new Date().toISOString()
      });
    }
    
    return { success: res.ok && json.success, data: json };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

async function getNetworkTime() {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    // Use a reliable public endpoint to get the real time
    const res = await fetch('https://www.google.com', { method: 'HEAD', signal: controller.signal });
    clearTimeout(timeoutId);
    const dateStr = res.headers.get('date');
    return dateStr ? new Date(dateStr) : null;
  } catch (e) {
    return null;
  }
}

async function isLicenseValid() {
  return true;
}

module.exports = {
  activate,
  deactivate,
  checkStatus,
  loadLicense,
  deleteLicense,
  isLicenseValid
};
