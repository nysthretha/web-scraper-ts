import { crawlSiteAsync } from "./crawl";
import { writeJSONReport } from "./report";

async function main() {
  const args = process.argv.slice(2);

  const usage =
    "Usage: npm run start <baseURL> [maxConcurrency] [maxPages]";

  if (args.length < 1) {
    console.error(`Error: no website provided. ${usage}`);
    process.exit(1);
  }
  if (args.length > 3) {
    console.error(`Error: too many arguments provided. ${usage}`);
    process.exit(1);
  }

  const baseURL = args[0];

  let maxConcurrency = 5;
  if (args.length >= 2) {
    maxConcurrency = Number(args[1]);
    if (!Number.isInteger(maxConcurrency) || maxConcurrency < 1) {
      console.error(
        `Error: maxConcurrency must be a positive integer, got '${args[1]}'. ${usage}`,
      );
      process.exit(1);
    }
  }

  let maxPages = 100;
  if (args.length >= 3) {
    maxPages = Number(args[2]);
    if (!Number.isInteger(maxPages) || maxPages < 1) {
      console.error(
        `Error: maxPages must be a positive integer, got '${args[2]}'. ${usage}`,
      );
      process.exit(1);
    }
  }

  console.log(
    `Starting crawl of: ${baseURL} (maxConcurrency=${maxConcurrency}, maxPages=${maxPages})`,
  );
  const pages = await crawlSiteAsync(baseURL, maxConcurrency, maxPages);

  console.log("Finished crawling.");
  const firstPage = Object.values(pages)[0];
  if (firstPage) {
    console.log(
      `First page record: ${firstPage["url"]} - ${firstPage["heading"]}`,
    );
  }

  writeJSONReport(pages);
  // Let the process exit naturally so buffered stdout fully flushes.
  // Calling process.exit(0) here can truncate large piped output.
}

main();
