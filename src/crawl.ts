import { JSDOM } from "jsdom";
import pLimit, { type LimitFunction } from "p-limit";

export class ConcurrentCrawler {
  baseURL: string;
  pages: Record<string, ExtractedPageData>;
  limit: LimitFunction;
  maxPages: number;
  shouldStop: boolean;
  allTasks: Set<Promise<void>>;

  constructor(baseURL: string, maxConcurrency: number, maxPages: number) {
    this.baseURL = baseURL;
    this.pages = {};
    this.limit = pLimit(maxConcurrency);
    this.maxPages = maxPages;
    this.shouldStop = false;
    this.allTasks = new Set();
  }

  private addPageVisit(normalizedURL: string): boolean {
    if (this.shouldStop) {
      return false;
    }

    if (this.pages[normalizedURL] !== undefined) {
      return false;
    }

    if (Object.keys(this.pages).length >= this.maxPages) {
      this.shouldStop = true;
      console.log("Reached maximum number of pages to crawl.");
      return false;
    }

    return true;
  }

  private async getHTML(currentURL: string): Promise<string> {
    const response = await fetch(currentURL, {
      headers: { "User-Agent": "BootCrawler/1.0" },
    });

    if (response.status >= 400) {
      throw new Error(
        `got HTTP status ${response.status} fetching ${currentURL}`,
      );
    }

    const contentType = response.headers.get("content-type");
    if (contentType === null || !contentType.includes("text/html")) {
      throw new Error(
        `expected text/html but got '${contentType}' fetching ${currentURL}`,
      );
    }

    return await response.text();
  }

  private async crawlPage(currentURL: string): Promise<void> {
    // Stop immediately if the crawler is winding down.
    if (this.shouldStop) {
      return;
    }

    // Stay on the same domain as the base URL.
    if (new URL(this.baseURL).hostname !== new URL(currentURL).hostname) {
      return;
    }

    const normalizedURL = normalizeURL(currentURL);
    if (!this.addPageVisit(normalizedURL)) {
      return;
    }

    console.log(`Crawling: ${currentURL}`);
    let html: string;
    try {
      html = await this.getHTML(currentURL);
    } catch (err) {
      console.error(`Error: ${(err as Error).message}`);
      return;
    }

    const data = extractPageData(html, currentURL);
    this.pages[normalizedURL] = data;

    const tasks = data.outgoing_links.map((nextURL) => {
      const task = this.crawlPage(nextURL).finally(() => {
        this.allTasks.delete(task);
      });
      this.allTasks.add(task);
      return task;
    });
    await Promise.all(tasks);
  }

  async crawl(): Promise<Record<string, ExtractedPageData>> {
    await this.crawlPage(this.baseURL);
    return this.pages;
  }
}

export async function crawlSiteAsync(
  baseURL: string,
  maxConcurrency: number = 5,
  maxPages: number = 100,
): Promise<Record<string, ExtractedPageData>> {
  const crawler = new ConcurrentCrawler(baseURL, maxConcurrency, maxPages);
  return await crawler.crawl();
}

export type ExtractedPageData = {
  url: string;
  heading: string;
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
    heading: getHeadingFromHTML(html),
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
