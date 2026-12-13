/** Browser tab model + small pure helpers for the in-app dApp browser. */
export type BrowserTab = {
  id: string;
  url: string;
  title: string;
};

let tabSequence = 0;

export function createBrowserTab(url: string, title?: string): BrowserTab {
  tabSequence += 1;

  return {
    id: `tab_${Date.now().toString(36)}_${tabSequence}`,
    url,
    title: title ?? domainOf(url),
  };
}

export function domainOf(url: string): string {
  if (!url.includes('://')) {
    return url;
  }

  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch (err: unknown) {
    console.warn(
      '[browserTabs] Could not extract hostname from URL:',
      err instanceof Error ? err.message : String(err)
    );

    return url;
  }
}

/** Normalizes a user-typed value into a navigable URL (or a search query). */
export function normalizeBrowserInput(input: string, fallbackUrl: string): string {
  const trimmed = input.trim();

  if (trimmed.length === 0) {
    return fallbackUrl;
  }

  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }

  if (trimmed.includes('.') && !trimmed.includes(' ')) {
    return `https://${trimmed}`;
  }

  return `https://duckduckgo.com/?q=${encodeURIComponent(trimmed)}`;
}
