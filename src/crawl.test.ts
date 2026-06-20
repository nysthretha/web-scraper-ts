import { test, expect } from "vitest";
import {
  normalizeURL,
  getHeadingFromHTML,
  getFirstParagraphFromHTML,
  getURLsFromHTML,
  getImagesFromHTML,
  extractPageData,
} from "./crawl";

test("normalizeURL strips https scheme", () => {
  expect(normalizeURL("https://blog.boot.dev/path")).toBe("blog.boot.dev/path");
});

test("normalizeURL strips http scheme", () => {
  expect(normalizeURL("http://blog.boot.dev/path")).toBe("blog.boot.dev/path");
});

test("normalizeURL removes a trailing slash", () => {
  expect(normalizeURL("https://blog.boot.dev/path/")).toBe("blog.boot.dev/path");
});

test("normalizeURL handles no path", () => {
  expect(normalizeURL("https://blog.boot.dev")).toBe("blog.boot.dev");
});

test("normalizeURL handles root path with trailing slash", () => {
  expect(normalizeURL("https://blog.boot.dev/")).toBe("blog.boot.dev");
});

test("normalizeURL lowercases the host", () => {
  expect(normalizeURL("https://BLOG.Boot.Dev/Path")).toBe("blog.boot.dev/Path");
});

test("normalizeURL treats all four variants equally", () => {
  const expected = "blog.boot.dev/path";
  expect(normalizeURL("https://blog.boot.dev/path/")).toBe(expected);
  expect(normalizeURL("https://blog.boot.dev/path")).toBe(expected);
  expect(normalizeURL("http://blog.boot.dev/path/")).toBe(expected);
  expect(normalizeURL("http://blog.boot.dev/path")).toBe(expected);
});

test("getHeadingFromHTML returns the h1 text content", () => {
  const html = "<html><body><h1>Welcome to Boot.dev</h1></body></html>";
  expect(getHeadingFromHTML(html)).toBe("Welcome to Boot.dev");
});

test("getHeadingFromHTML falls back to h2 when no h1 is present", () => {
  const html = "<html><body><h2>A Subheading</h2></body></html>";
  expect(getHeadingFromHTML(html)).toBe("A Subheading");
});

test("getHeadingFromHTML prefers h1 over h2", () => {
  const html = "<html><body><h2>Subheading</h2><h1>Main Heading</h1></body></html>";
  expect(getHeadingFromHTML(html)).toBe("Main Heading");
});

test("getHeadingFromHTML returns empty string when no h1 or h2 is found", () => {
  const html = "<html><body><h3>Smaller Heading</h3><p>Some text</p></body></html>";
  expect(getHeadingFromHTML(html)).toBe("");
});

test("getHeadingFromHTML returns empty string for empty input", () => {
  expect(getHeadingFromHTML("")).toBe("");
});

test("getFirstParagraphFromHTML returns the first paragraph text content", () => {
  const html = "<html><body><p>The first paragraph.</p></body></html>";
  expect(getFirstParagraphFromHTML(html)).toBe("The first paragraph.");
});

test("getFirstParagraphFromHTML returns the first of several paragraphs", () => {
  const html =
    "<html><body><p>First.</p><p>Second.</p><p>Third.</p></body></html>";
  expect(getFirstParagraphFromHTML(html)).toBe("First.");
});

test("getFirstParagraphFromHTML returns empty string when no p tag is found", () => {
  const html = "<html><body><h1>Heading only</h1></body></html>";
  expect(getFirstParagraphFromHTML(html)).toBe("");
});

test("getFirstParagraphFromHTML returns empty string for empty input", () => {
  expect(getFirstParagraphFromHTML("")).toBe("");
});

test("getURLsFromHTML returns an absolute URL unchanged", () => {
  const baseURL = "https://blog.boot.dev";
  const html =
    '<html><body><a href="https://blog.boot.dev/path"><span>Boot.dev</span></a></body></html>';
  expect(getURLsFromHTML(html, baseURL)).toEqual([
    "https://blog.boot.dev/path",
  ]);
});

test("getURLsFromHTML converts a relative URL to an absolute URL", () => {
  const baseURL = "https://blog.boot.dev";
  const html =
    '<html><body><a href="/path/one"><span>Boot.dev</span></a></body></html>';
  expect(getURLsFromHTML(html, baseURL)).toEqual([
    "https://blog.boot.dev/path/one",
  ]);
});

test("getURLsFromHTML finds all anchor tags in the body", () => {
  const baseURL = "https://blog.boot.dev";
  const html = `
    <html>
      <body>
        <a href="https://blog.boot.dev/path/one">One</a>
        <a href="/path/two">Two</a>
        <a href="https://other.com/three">Three</a>
      </body>
    </html>`;
  expect(getURLsFromHTML(html, baseURL)).toEqual([
    "https://blog.boot.dev/path/one",
    "https://blog.boot.dev/path/two",
    "https://other.com/three",
  ]);
});

test("getURLsFromHTML returns an empty array when there are no anchor tags", () => {
  const baseURL = "https://blog.boot.dev";
  const html = "<html><body><p>No links here.</p></body></html>";
  expect(getURLsFromHTML(html, baseURL)).toEqual([]);
});

test("getImagesFromHTML returns an absolute image URL unchanged", () => {
  const baseURL = "https://blog.boot.dev";
  const html =
    '<html><body><img src="https://blog.boot.dev/logo.png" alt="Logo"></body></html>';
  expect(getImagesFromHTML(html, baseURL)).toEqual([
    "https://blog.boot.dev/logo.png",
  ]);
});

test("getImagesFromHTML converts a relative image URL to an absolute URL", () => {
  const baseURL = "https://blog.boot.dev";
  const html = '<html><body><img src="/logo.png" alt="Logo"></body></html>';
  expect(getImagesFromHTML(html, baseURL)).toEqual([
    "https://blog.boot.dev/logo.png",
  ]);
});

test("getImagesFromHTML finds all image tags in the body", () => {
  const baseURL = "https://blog.boot.dev";
  const html = `
    <html>
      <body>
        <img src="https://blog.boot.dev/one.png" alt="One">
        <img src="/two.jpg" alt="Two">
        <img src="https://other.com/three.gif" alt="Three">
      </body>
    </html>`;
  expect(getImagesFromHTML(html, baseURL)).toEqual([
    "https://blog.boot.dev/one.png",
    "https://blog.boot.dev/two.jpg",
    "https://other.com/three.gif",
  ]);
});

test("getImagesFromHTML returns an empty array when there are no image tags", () => {
  const baseURL = "https://blog.boot.dev";
  const html = "<html><body><p>No images here.</p></body></html>";
  expect(getImagesFromHTML(html, baseURL)).toEqual([]);
});

test("extractPageData pulls all fields from a full page", () => {
  const pageURL = "https://blog.boot.dev";
  const html = `
    <html>
      <body>
        <h1>Welcome to Boot.dev</h1>
        <p>Learn to code by building real projects.</p>
        <a href="/learn">Learn</a>
        <a href="https://other.com/about">About</a>
        <img src="/logo.png" alt="Logo">
        <img src="https://other.com/banner.jpg" alt="Banner">
      </body>
    </html>`;
  expect(extractPageData(html, pageURL)).toEqual({
    url: pageURL,
    heading: "Welcome to Boot.dev",
    first_paragraph: "Learn to code by building real projects.",
    outgoing_links: ["https://blog.boot.dev/learn", "https://other.com/about"],
    image_urls: ["https://blog.boot.dev/logo.png", "https://other.com/banner.jpg"],
  });
});

test("extractPageData uses empty defaults when content is missing", () => {
  const pageURL = "https://blog.boot.dev";
  const html = "<html><body></body></html>";
  expect(extractPageData(html, pageURL)).toEqual({
    url: pageURL,
    heading: "",
    first_paragraph: "",
    outgoing_links: [],
    image_urls: [],
  });
});
