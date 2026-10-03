import * as WebBrowser from 'expo-web-browser';

/** Opens an external URL in an in-app browser. Never include secrets in the URL. */
export async function openExternalUrl(url: string): Promise<void> {
  await WebBrowser.openBrowserAsync(url);
}
