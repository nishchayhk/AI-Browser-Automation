const fs = require("fs");
const path = require("path");

// Folders to ignore
const ignoreDirs = ["node_modules", ".git", "dist", "build", ".next", "uploads"];

// Specific files to ignore
const ignoreFiles = ["package.json", "package-lock.json", "README.md"];

// File extensions to ignore
const ignoreExtensions = [".jpg", ".jpeg", ".png", ".gif", ".svg", ".webp", ".bmp"];

// Remove single-line // comments
function removeSingleLineComments(content) {
  return content
    .split("\n")
    .filter(line => !line.trim().startsWith("//"))
    .join("\n");
}

function exportFiles(dir, output) {
  const items = fs.readdirSync(dir);

  items.forEach(item => {
    const fullPath = path.join(dir, item);
    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      if (!ignoreDirs.includes(item)) {
        exportFiles(fullPath, output);
      }
    } else {
      if (ignoreFiles.includes(item)) return;

      // Skip file extensions
      const ext = path.extname(item).toLowerCase();
      if (ignoreExtensions.includes(ext)) return;

      // Read content
      let content = fs.readFileSync(fullPath, "utf8");

      // Remove // comments
      content = removeSingleLineComments(content);

      output.push(
        `\n===============================\nFILE: ${fullPath}\n===============================\n`
      );
      output.push(content);
    }
  });
}

const result = [];
exportFiles(process.cwd(), result);

fs.writeFileSync("project-code-export.txt", result.join("\n"));
console.log("Export complete → project-code-export.txt");