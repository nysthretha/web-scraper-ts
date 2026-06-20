import { writeFileSync } from "node:fs";
import { type ExtractedPageData } from "./crawl";

export function writeJSONReport(
  pageData: Record<string, ExtractedPageData>,
  filename = "report.json",
): void {
  const sortedPageData = Object.fromEntries(
    Object.entries(pageData).sort(([, a], [, b]) =>
      a.url.localeCompare(b.url),
    ),
  );
  const json = JSON.stringify(sortedPageData, null, 2);
  writeFileSync(filename, json, { encoding: "utf-8" });
  console.log(`Wrote JSON report to ${filename}`);
}
