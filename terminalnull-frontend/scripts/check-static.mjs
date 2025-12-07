import * as fs from "fs";
import * as path from "path";

const errors = [];

function checkFile(filePath, content) {
  const fullPath = path.resolve(filePath);
  if (!fs.existsSync(fullPath)) {
    return;
  }

  const fileContent = fs.readFileSync(fullPath, "utf-8");

  const violations = [
    { pattern: /getServerSideProps/, name: "getServerSideProps" },
    { pattern: /getStaticProps/, name: "getStaticProps" },
    { pattern: /server-only/, name: "server-only import" },
    { pattern: /next\/headers/, name: "next/headers" },
    { pattern: /cookies\(\)/, name: "cookies()" },
    { pattern: /dynamic\s*=\s*['"]force-dynamic['"]/, name: "dynamic='force-dynamic'" },
    { pattern: /app\/api\//, name: "app/api route" },
    { pattern: /pages\/api\//, name: "pages/api route" },
  ];

  violations.forEach(({ pattern, name }) => {
    if (pattern.test(fileContent)) {
      errors.push(`${filePath}: Found ${name}`);
    }
  });
}

function checkDirectory(dir) {
  const fullPath = path.resolve(dir);
  if (!fs.existsSync(fullPath)) {
    return;
  }

  const files = fs.readdirSync(fullPath, { withFileTypes: true });

  files.forEach((file) => {
    const filePath = path.join(dir, file.name);
    if (file.isDirectory()) {
      if (file.name.startsWith("[") && !file.name.includes("generateStaticParams")) {
        const pageFile = path.join(filePath, "page.tsx");
        if (fs.existsSync(pageFile)) {
          const content = fs.readFileSync(pageFile, "utf-8");
          if (!content.includes("generateStaticParams")) {
            errors.push(`${pageFile}: Dynamic route missing generateStaticParams`);
          }
        }
      }
      checkDirectory(filePath);
    } else if (file.name.endsWith(".tsx") || file.name.endsWith(".ts")) {
      checkFile(filePath);
    }
  });
}

console.log("Checking for static export violations...\n");

checkDirectory("./app");
checkDirectory("./pages");

if (errors.length > 0) {
  console.error("❌ Static export violations found:\n");
  errors.forEach((error) => console.error(`  - ${error}`));
  process.exit(1);
} else {
  console.log("✅ No static export violations found.");
}

