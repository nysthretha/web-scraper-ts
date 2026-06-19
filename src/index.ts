import { crawlPage } from "./crawl";

async function main() {
  const args = process.argv.slice(2);

  if (args.length < 1) {
    console.error("Error: no website provided. Usage: npm run start <baseURL>");
    process.exit(1);
  }
  if (args.length > 1) {
    console.error("Error: too many arguments provided. Usage: npm run start <baseURL>");
    process.exit(1);
  }

  const baseURL = args[0];
  console.log(`Starting crawl of: ${baseURL}`);
  const pages = await crawlPage(baseURL, baseURL, {});
  console.log(pages);
  process.exit(0);
}

main();
