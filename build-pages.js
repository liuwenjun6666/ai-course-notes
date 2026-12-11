const fs = require('fs');
const path = require('path');

const root = __dirname;
const sourceDir = path.join(root, 'public');
const outputDir = path.join(root, 'docs');

function writeFile(relativePath, content) {
  const target = path.join(outputDir, relativePath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content, 'utf8');
}

function transformHtml(html, isLecture) {
  const prefix = isLecture ? '../' : '';

  html = html
    .replace(/href="\/styles\.css"/g, `href="${prefix}styles.css"`)
    .replace(/src="\/app\.js"/g, `src="${prefix}app.js"`)
    .replace(/href="\/notes\.html"/g, `href="${prefix}notes.html"`)
    .replace(/href="\/lectures\/([^"]+)"/g, isLecture ? 'href="$1"' : 'href="lectures/$1"')
    .replace(/href="\/"/g, isLecture ? 'href="../index.html"' : 'href="index.html"');

  if (isLecture) {
    html = html.replace(
      /<script src="\.\.\/app\.js"><\/script>/,
      '<script>window.AI_NOTES_STATIC = true;</script>\n  <script src="../app.js"></script>'
    );
  } else {
    html = html.replace(
      /<script src="app\.js"><\/script>/,
      '<script>window.AI_NOTES_STATIC = true;</script>\n  <script src="app.js"></script>'
    );
  }

  return html;
}

function main() {
  fs.mkdirSync(outputDir, { recursive: true });

  for (const name of ['index.html', 'notes.html']) {
    const html = fs.readFileSync(path.join(sourceDir, name), 'utf8');
    writeFile(name, transformHtml(html, false));
  }

  for (const name of ['lecture1.html', 'lecture2.html', 'lecture3.html']) {
    const html = fs.readFileSync(path.join(sourceDir, 'lectures', name), 'utf8');
    writeFile(path.join('lectures', name), transformHtml(html, true));
  }

  writeFile('styles.css', fs.readFileSync(path.join(sourceDir, 'styles.css'), 'utf8'));
  writeFile('app.js', fs.readFileSync(path.join(sourceDir, 'app.js'), 'utf8'));
  writeFile('.nojekyll', '');
  console.log(`GitHub Pages static site generated in ${outputDir}`);
}

main();
