// Activation utility for renderer

export async function activate(key, serverUrl) {
  return window.api.activation.activate(key, serverUrl);
}

export async function deactivate(serverUrl) {
  return window.api.activation.deactivate(serverUrl);
}

export async function getStatus(serverUrl) {
  return window.api.activation.status(serverUrl);
}

export async function loadLocal() {
  return window.api.activation.loadLocal();
}

export async function isLicenseValid() {
  return window.api.activation.isLicenseValid();
}
