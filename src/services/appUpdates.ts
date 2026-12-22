import { isNewerVersion, normalizeVersionTag } from '../core/version';

const DEFAULT_REPO = 'jamesmelendez2011-dot/Parky';

export const APP_VERSION = (import.meta.env.VITE_APP_VERSION as string | undefined)?.trim() || '1.0.0';
export const APP_BUILD = Number.parseInt(
  (import.meta.env.VITE_APP_BUILD as string | undefined)?.trim() || '0',
  10
);
export const GITHUB_REPO = (import.meta.env.VITE_GITHUB_REPO as string | undefined)?.trim() || DEFAULT_REPO;
export const RELEASES_LATEST_URL = `https://github.com/${GITHUB_REPO}/releases/latest`;

export type UpdateCheckResult =
  | {
      status: 'up_to_date';
      currentVersion: string;
      latestVersion: string;
      releaseUrl: string;
    }
  | {
      status: 'update_available';
      currentVersion: string;
      latestVersion: string;
      releaseUrl: string;
      apkDownloadUrl: string;
    }
  | {
      status: 'not_published';
      currentVersion: string;
      releaseUrl: string;
    }
  | {
      status: 'unavailable';
      currentVersion: string;
      releaseUrl: string;
      reason: 'network' | 'private_or_rate_limited';
    };

interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  html_url?: string;
  assets?: GitHubReleaseAsset[];
}

export async function checkForLatestRelease(): Promise<UpdateCheckResult> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 7000);

  try {
    const response = await fetch(
      `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
        },
        signal: controller.signal,
      }
    );

    if (response.status === 404) {
      return {
        status: 'not_published',
        currentVersion: APP_VERSION,
        releaseUrl: RELEASES_LATEST_URL,
      };
    }

    if (!response.ok) {
      return {
        status: 'unavailable',
        currentVersion: APP_VERSION,
        releaseUrl: RELEASES_LATEST_URL,
        reason: 'private_or_rate_limited',
      };
    }

    const data = (await response.json()) as GitHubReleaseResponse;
    const rawTag = data.tag_name ?? '';
    const latestVersion = normalizeVersionTag(rawTag) || APP_VERSION;
    const releaseUrl = data.html_url || RELEASES_LATEST_URL;
    const apkAsset = data.assets?.find(
      (asset) =>
        typeof asset.name === 'string' &&
        asset.name.toLowerCase().endsWith('.apk') &&
        typeof asset.browser_download_url === 'string'
    );
    const apkDownloadUrl = apkAsset?.browser_download_url || releaseUrl;

    if (isNewerVersion(APP_VERSION, rawTag)) {
      return {
        status: 'update_available',
        currentVersion: APP_VERSION,
        latestVersion,
        releaseUrl,
        apkDownloadUrl,
      };
    }

    return {
      status: 'up_to_date',
      currentVersion: APP_VERSION,
      latestVersion,
      releaseUrl,
    };
  } catch {
    return {
      status: 'unavailable',
      currentVersion: APP_VERSION,
      releaseUrl: RELEASES_LATEST_URL,
      reason: 'network',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
