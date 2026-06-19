import { JSDOM } from "jsdom";
import pLimit, { type LimitFunction } from "p-limit";

export class ConcurrentCrawler {
  baseURL: string;
  pages: Record<string, number>;
  limit: LimitFunction;

  constructor(baseURL: string, maxConcurrency: number) {
    this.baseURL = baseURL;
    this.pages = {};
    this.limit = pLimit(maxConcurrency);
  }
}

export type ExtractedPageData = {
  url: string;
  h1: string;
  first_paragraph: string;
  outgoing_links: string[];
  image_urls: string[];
};

export function extractPageData(
  html: string,
  pageURL: string,
): ExtractedPageData {
  return {
    url: pageURL,
    h1: getHeadingFromHTML(html),
    first_paragraph: getFirstParagraphFromHTML(html),
    outgoing_links: getURLsFromHTML(html, pageURL),
    image_urls: getImagesFromHTML(html, pageURL),
  };
}

export function normalizeURL(urlString: string): string {
  const url = new URL(urlString);
  const host = url.hostname.toLowerCase();
  let path = url.pathname;
  if (path.length > 0 && path.endsWith("/")) {
    path = path.slice(0, -1);
  }
  return `${host}${path}`;
}

export async function getHTML(url: string): Promise<string | undefined> {
  const response = await fetch(url, {
    headers: { "User-Agent": "BootCrawler/1.0" },
  });

  if (response.status >= 400) {
    console.error(`Error: got HTTP status ${response.status} fetching ${url}`);
    return;
  }

  const contentType = response.headers.get("content-type");
  if (contentType === null || !contentType.includes("text/html")) {
    console.error(
      `Error: expected text/html but got '${contentType}' fetching ${url}`,
    );
    return;
  }

  return await response.text();
}

export async function crawlPage(
  baseURL: string,
  currentURL: string,
  pages: Record<string, number>,
): Promise<Record<string, number>> {
  // Stay on the same domain as the base URL.
  if (new URL(baseURL).hostname !== new URL(currentURL).hostname) {
    return pages;
  }

  const normalizedURL = normalizeURL(currentURL);

  // Already seen: bump the count and stop — we've crawled it before.
  if (pages[normalizedURL] !== undefined) {
    pages[normalizedURL]++;
    return pages;
  }
  pages[normalizedURL] = 1;

  console.log(`Crawling: ${currentURL}`);
  const html = await getHTML(currentURL);
  if (html === undefined) {
    return pages;
  }

  const nextURLs = getURLsFromHTML(html, baseURL);
  for (const nextURL of nextURLs) {
    pages = await crawlPage(baseURL, nextURL, pages);
  }

  return pages;
}

export function getHeadingFromHTML(html: string): string {
  const dom = new JSDOM(html);
  const heading =
    dom.window.document.querySelector("h1") ??
    dom.window.document.querySelector("h2");
  return heading?.textContent ?? "";
}

export function getURLsFromHTML(html: string, baseURL: string): string[] {
  const dom = new JSDOM(html);
  const anchors = dom.window.document.querySelectorAll("a");
  const urls: string[] = [];
  for (const anchor of anchors) {
    const href = anchor.getAttribute("href");
    if (href === null) {
      continue;
    }
    try {
      urls.push(new URL(href, baseURL).href);
    } catch (err) {
      console.error(`Invalid URL '${href}': ${(err as Error).message}`);
    }
  }
  return urls;
}

export function getImagesFromHTML(html: string, baseURL: string): string[] {
  const dom = new JSDOM(html);
  const images = dom.window.document.querySelectorAll("img");
  const urls: string[] = [];
  for (const image of images) {
    const src = image.getAttribute("src");
    if (src === null) {
      continue;
    }
    try {
      urls.push(new URL(src, baseURL).href);
    } catch (err) {
      console.error(`Invalid image URL '${src}': ${(err as Error).message}`);
    }
  }
  return urls;
}

export function getFirstParagraphFromHTML(html: string): string {
  const dom = new JSDOM(html);
  const paragraph = dom.window.document.querySelector("p");
  return paragraph?.textContent ?? "";
}
