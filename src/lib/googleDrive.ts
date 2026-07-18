// Google Bridge — OAuth (Google Identity Services) + Drive v3 upload/list.
// Uses the drive.file scope, so SwitchClipse can only see files it created.

const SCOPE = "https://www.googleapis.com/auth/drive.file";
const FOLDER_NAME = "SwitchClipse Backup";
const CLIENT_ID_KEY = "switchclipse.googleClientId";

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient(config: {
            client_id: string;
            scope: string;
            callback: (resp: { access_token?: string; error?: string }) => void;
          }): { requestAccessToken(): void };
        };
      };
    };
  }
}

let accessToken: string | null = null;

export function getSavedClientId(): string {
  return localStorage.getItem(CLIENT_ID_KEY) ?? "";
}

export function saveClientId(id: string) {
  localStorage.setItem(CLIENT_ID_KEY, id.trim());
}

export function isConnected(): boolean {
  return accessToken !== null;
}

export function connect(): Promise<void> {
  const clientId = getSavedClientId();
  if (!clientId) {
    return Promise.reject(
      new Error("Add your Google OAuth Client ID in Bridge settings first."),
    );
  }
  if (!window.google) {
    return Promise.reject(
      new Error("Google Identity Services failed to load — check your network."),
    );
  }
  return new Promise((resolve, reject) => {
    const client = window.google!.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPE,
      callback: (resp) => {
        if (resp.access_token) {
          accessToken = resp.access_token;
          resolve();
        } else {
          reject(new Error(resp.error ?? "Google sign-in was cancelled."));
        }
      },
    });
    client.requestAccessToken();
  });
}

export function disconnect() {
  accessToken = null;
}

async function driveFetch(url: string, init: RequestInit = {}): Promise<Response> {
  if (!accessToken) throw new Error("Not connected to Google Drive.");
  const resp = await fetch(url, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (resp.status === 401) {
    accessToken = null;
    throw new Error("Google session expired — reconnect the bridge.");
  }
  if (!resp.ok) {
    throw new Error(`Drive API error ${resp.status}: ${await resp.text()}`);
  }
  return resp;
}

let folderIdCache: string | null = null;

/** Find or create the "SwitchClipse Backup" folder in the user's Drive. */
export async function ensureBackupFolder(): Promise<string> {
  if (folderIdCache) return folderIdCache;
  const q = encodeURIComponent(
    `name='${FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
  );
  const found = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)`,
  ).then((r) => r.json());
  if (found.files?.length) {
    folderIdCache = found.files[0].id;
    return folderIdCache!;
  }
  const created = await driveFetch("https://www.googleapis.com/drive/v3/files", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: FOLDER_NAME,
      mimeType: "application/vnd.google-apps.folder",
    }),
  }).then((r) => r.json());
  folderIdCache = created.id;
  return folderIdCache!;
}

/** Multipart upload of one clip into the backup folder. Returns the Drive file id. */
export async function uploadClip(
  name: string,
  blob: Blob,
  mimeType: string,
): Promise<string> {
  const folderId = await ensureBackupFolder();
  const metadata = { name, parents: [folderId] };
  const boundary = "switchclipse-" + Math.random().toString(36).slice(2);
  const body = new Blob(
    [
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
      JSON.stringify(metadata),
      `\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
      blob,
      `\r\n--${boundary}--`,
    ],
    { type: `multipart/related; boundary=${boundary}` },
  );
  const resp = await driveFetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id",
    { method: "POST", body },
  ).then((r) => r.json());
  return resp.id as string;
}

export interface DriveBackupFile {
  id: string;
  name: string;
  size?: string;
  modifiedTime?: string;
}

export async function listBackups(): Promise<DriveBackupFile[]> {
  const folderId = await ensureBackupFolder();
  const q = encodeURIComponent(`'${folderId}' in parents and trashed=false`);
  const resp = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,size,modifiedTime)&pageSize=1000`,
  ).then((r) => r.json());
  return resp.files ?? [];
}
