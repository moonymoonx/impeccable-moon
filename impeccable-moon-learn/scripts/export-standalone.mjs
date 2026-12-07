import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const learnRoot = path.resolve(import.meta.dir, "..");
const distDir = path.join(learnRoot, "dist");
const outFile = path.join(learnRoot, "impeccable-field-guide.html");

const CHAPTERS = [
  { slug: "overview", relHtml: "index.html" },
  { slug: "anatomy", relHtml: path.join("anatomy", "index.html") },
  { slug: "playbook", relHtml: path.join("playbook", "index.html") },
  { slug: "craft-a-skill", relHtml: path.join("craft-a-skill", "index.html") },
];

const FONTS = [
  {
    family: "Alumni Sans",
    file: "alumnisans.ttf",
    weight: "100 900",
  },
  {
    family: "Albert Sans",
    file: "albertsans.ttf",
    weight: "100 900",
  },
  {
    family: "JetBrains Mono",
    file: "jetbrainsmono.ttf",
    weight: "100 800",
  },
];

function assertExists(targetPath, label) {
  if (!fs.existsSync(targetPath)) {
    throw new Error(`Missing ${label}: ${targetPath}`);
  }
}

function escapeScriptClose(jsSource) {
  return jsSource.replace(/<\/script/gi, "<\\/script");
}

function rewriteInternalLinks(html) {
  return html
    .replace(
      /\bhref="\/(?:(overview|anatomy|playbook|craft-a-skill)\/?)?#([^"]+)"/g,
      (_, _slug, hash) => `href="#${hash}"`,
    )
    .replace(
      /\bhref="\/(anatomy|playbook|craft-a-skill)?"/g,
      (_, slug) => `href="#${slug || "overview"}"`,
    );
}

function extractMainHtml(html, fileLabel) {
  const openTag = '<main id="main" class="docs-main">';
  const start = html.indexOf(openTag);
  const end = html.lastIndexOf("</main>");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error(`Could not extract <main> from ${fileLabel}`);
  }
  const inner = html.slice(start + openTag.length, end).trim();
  return inner.replace(/<script\b([^>]*)>[\s\S]*?<\/script>/g, (full, attrs) =>
    attrs.includes("application/json") ? full : "",
  );
}

function extractMatch(html, regex, label, fileLabel) {
  const match = html.match(regex);
  if (!match) {
    throw new Error(`Could not extract ${label} from ${fileLabel}`);
  }
  return match[1].trim();
}

function buildFontCss() {
  return FONTS.map(({ family, file, weight }) => {
    const fontPath = path.join(distDir, "fonts", file);
    assertExists(fontPath, `font ${file}`);
    const base64 = fs.readFileSync(fontPath).toString("base64");
    return [
      "@font-face {",
      `  font-family: "${family}";`,
      "  font-style: normal;",
      `  font-weight: ${weight};`,
      "  font-display: swap;",
      `  src: url("data:font/ttf;base64,${base64}") format("truetype");`,
      "}",
    ].join("\n");
  }).join("\n");
}

function bundleExternalModules(modulePaths) {
  if (modulePaths.length === 0) return "";
  const tmpDir = fs.mkdtempSync(
    path.join(os.tmpdir(), "impeccable-standalone-"),
  );
  try {
    const entryFile = path.join(tmpDir, "entry.mjs");
    const entryLines = modulePaths.map(
      (relSrc) =>
        `import ${JSON.stringify(path.join(distDir, relSrc.replace(/^\//, "")))};`,
    );
    fs.writeFileSync(entryFile, `${entryLines.join("\n")}\n`, "utf8");

    const result = Bun.spawnSync(
      ["bun", "build", entryFile, "--bundle", "--format=iife", "--minify"],
      { stdout: "pipe", stderr: "pipe" },
    );
    if (result.exitCode !== 0) {
      const stderr = Buffer.from(result.stderr).toString("utf8");
      throw new Error(`bun build failed: ${stderr}`);
    }
    return Buffer.from(result.stdout).toString("utf8").trim();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function buildRouterScript(chapterTitles) {
  return `(function () {
  var TITLES = ${JSON.stringify(chapterTitles)};
  var CHAPTER_SET = new Set(Object.keys(TITLES));
  var VISITED_KEY = "impeccable-learn-visited";
  var progressBar = document.getElementById("read-progress-bar");
  var tocObserver = null;
  var activeChapter = "overview";

  function updateProgress() {
    if (!progressBar) return;
    var scrollable = document.documentElement.scrollHeight - window.innerHeight;
    var ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
    progressBar.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
  }

  function markVisited(slug) {
    var visited = new Set();
    try {
      var parsed = JSON.parse(window.localStorage.getItem(VISITED_KEY) || "[]");
      if (Array.isArray(parsed)) {
        parsed.forEach(function (item) { visited.add(item); });
      }
      visited.add(slug);
      window.localStorage.setItem(VISITED_KEY, JSON.stringify(Array.from(visited)));
    } catch (_err) {
      visited.add(slug);
    }
    document.querySelectorAll("[data-chapter-link]").forEach(function (link) {
      if (visited.has(link.dataset.chapterLink || "")) {
        link.classList.add("is-visited");
      }
    });
  }

  function bindTocSpy(slug) {
    if (tocObserver) {
      tocObserver.disconnect();
      tocObserver = null;
    }
    var tocList = document.querySelector('[data-rail-toc="' + slug + '"]');
    if (!tocList) return;
    var tocLinks = Array.from(tocList.querySelectorAll("[data-toc-link]"));
    var setActiveToc = function (id) {
      tocLinks.forEach(function (link) {
        link.classList.toggle("is-active", link.dataset.tocLink === id);
      });
    };
    if (tocLinks[0] && tocLinks[0].dataset.tocLink) {
      setActiveToc(tocLinks[0].dataset.tocLink);
    }
    var sections = tocLinks
      .map(function (link) {
        return link.dataset.tocLink ? document.getElementById(link.dataset.tocLink) : null;
      })
      .filter(Boolean);
    if (sections.length > 0 && "IntersectionObserver" in window) {
      tocObserver = new IntersectionObserver(
        function (entries) {
          var visible = entries.find(function (entry) { return entry.isIntersecting; });
          if (visible && visible.target && visible.target.id) {
            setActiveToc(visible.target.id);
          }
        },
        { rootMargin: "-90px 0px -65% 0px", threshold: 0 }
      );
      sections.forEach(function (sec) { tocObserver.observe(sec); });
    }
  }

  function activateChapter(slug, opts) {
    if (!CHAPTER_SET.has(slug)) slug = "overview";
    var options = opts || {};
    var scrollToTop = options.scrollToTop !== false;
    var updateHash = options.updateHash !== false;
    activeChapter = slug;

    document.body.dataset.currentChapter = slug;
    if (TITLES[slug]) document.title = TITLES[slug];

    document.querySelectorAll("[data-chapter-view]").forEach(function (el) {
      el.hidden = el.dataset.chapterView !== slug;
    });
    document.querySelectorAll("[data-rail-meta]").forEach(function (el) {
      el.hidden = el.dataset.railMeta !== slug;
    });
    document.querySelectorAll("[data-rail-toc]").forEach(function (el) {
      el.hidden = el.dataset.railToc !== slug;
    });

    document.querySelectorAll(".primary-nav .nav-link").forEach(function (link) {
      var isCurrent = link.getAttribute("href") === "#" + slug;
      link.classList.toggle("is-active", isCurrent);
      if (isCurrent) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });

    document.querySelectorAll("[data-chapter-link]").forEach(function (link) {
      var isCurrent = link.dataset.chapterLink === slug;
      link.classList.toggle("is-active", isCurrent);
      if (isCurrent) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });

    document.querySelectorAll("details.mobile-toc[open]").forEach(function (el) {
      el.removeAttribute("open");
    });

    markVisited(slug);
    bindTocSpy(slug);

    if (updateHash) {
      try {
        history.replaceState(null, "", "#" + slug);
      } catch (_err) {
        window.location.hash = "#" + slug;
      }
    }

    if (scrollToTop) {
      window.scrollTo({ top: 0, behavior: "instant" });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
    updateProgress();
    window.requestAnimationFrame(function () {
      window.dispatchEvent(new Event("impeccable:chapter-change"));
    });
  }

  function navigateToHash(rawHash, pushHistory) {
    var target = (rawHash || "").replace(/^#/, "");
    if (!target || target === "overview") {
      activateChapter("overview", { scrollToTop: true, updateHash: pushHistory });
      return true;
    }
    if (CHAPTER_SET.has(target)) {
      activateChapter(target, { scrollToTop: true, updateHash: pushHistory });
      return true;
    }
    var targetEl = document.getElementById(target);
    if (!targetEl) return false;

    var ownerView = targetEl.closest("[data-chapter-view]");
    if (ownerView && ownerView.dataset.chapterView && ownerView.dataset.chapterView !== activeChapter) {
      activateChapter(ownerView.dataset.chapterView, { scrollToTop: false, updateHash: false });
    }
    document.querySelectorAll("details.mobile-toc[open]").forEach(function (el) {
      el.removeAttribute("open");
    });
    targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
    var tocList = document.querySelector('[data-rail-toc="' + activeChapter + '"]');
    if (tocList) {
      tocList.querySelectorAll("[data-toc-link]").forEach(function (link) {
        link.classList.toggle("is-active", link.dataset.tocLink === target);
      });
    }
    if (pushHistory) {
      try {
        history.replaceState(null, "", "#" + target);
      } catch (_err) {
        window.location.hash = "#" + target;
      }
    }
    updateProgress();
    return true;
  }

  document.addEventListener("click", function (event) {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    var target = event.target instanceof Element ? event.target.closest("a[href]") : null;
    if (!target) return;
    var href = target.getAttribute("href") || "";
    if (!href.startsWith("#")) return;
    if (href === "#main") return;
    if (navigateToHash(href, true)) {
      event.preventDefault();
    }
  });

  window.addEventListener("hashchange", function () {
    navigateToHash(window.location.hash, false);
  });
  window.addEventListener("scroll", updateProgress, { passive: true });
  window.addEventListener("resize", updateProgress, { passive: true });

  var initialHash = window.location.hash;
  if (!initialHash || !navigateToHash(initialHash, false)) {
    activateChapter("overview", { scrollToTop: false, updateHash: false });
  }
})();`;
}

function main() {
  assertExists(distDir, "Astro dist directory (run astro build first)");

  const cssHrefs = new Set();
  const extraHeadStyles = new Set();
  const jsModulePaths = new Set();
  const inlineScripts = new Set();
  const chapterData = [];

  for (const chapter of CHAPTERS) {
    const htmlPath = path.join(distDir, chapter.relHtml);
    assertExists(htmlPath, `built page ${chapter.relHtml}`);
    const html = fs.readFileSync(htmlPath, "utf8");

    for (const match of html.matchAll(
      /<link rel="stylesheet" href="(\/_astro\/[^"]+\.css)"/g,
    )) {
      cssHrefs.add(match[1]);
    }

    const headMatch = html.match(/<head>([\s\S]*?)<\/head>/);
    if (headMatch) {
      for (const styleMatch of headMatch[1].matchAll(
        /<style\b[^>]*>([\s\S]*?)<\/style>/g,
      )) {
        const css = styleMatch[1].trim();
        if (css && !css.includes("@font-face")) {
          extraHeadStyles.add(css);
        }
      }
    }

    for (const scriptMatch of html.matchAll(
      /<script\b([^>]*)>([\s\S]*?)<\/script>/g,
    )) {
      const attrs = scriptMatch[1];
      const body = scriptMatch[2].trim();
      const srcMatch = attrs.match(/\bsrc="(\/_astro\/[^"]+\.js)"/);
      if (srcMatch) {
        jsModulePaths.add(srcMatch[1]);
        continue;
      }
      if (attrs.includes("application/json")) continue;
      if (!body) continue;
      if (
        body.includes("read-progress-bar") &&
        body.includes("data-toc-link")
      ) {
        continue;
      }
      inlineScripts.add(body);
    }

    chapterData.push({
      slug: chapter.slug,
      title: extractMatch(html, /<title>([\s\S]*?)<\/title>/, "title", chapter.relHtml),
      railMeta: extractMatch(
        html,
        /<p class="rail-meta">([\s\S]*?)<\/p>/,
        "rail-meta",
        chapter.relHtml,
      ),
      tocHtml: rewriteInternalLinks(
        extractMatch(
          html,
          /<ul class="rail-list" data-toc-list>([\s\S]*?)<\/ul>/,
          "toc-list",
          chapter.relHtml,
        ),
      ),
      mainHtml: rewriteInternalLinks(extractMainHtml(html, chapter.relHtml)),
    });
  }

  const overviewHtml = fs.readFileSync(path.join(distDir, "index.html"), "utf8");
  const description = extractMatch(
    overviewHtml,
    /<meta name="description" content="([^"]*)"/,
    "meta description",
    "index.html",
  );
  const headerStart = overviewHtml.indexOf('<a class="skip-link"');
  const headerEnd = overviewHtml.indexOf("</header>");
  if (headerStart === -1 || headerEnd === -1) {
    throw new Error("Could not extract header from index.html");
  }
  const headerHtml = rewriteInternalLinks(
    overviewHtml.slice(headerStart, headerEnd + "</header>".length),
  );

  const chaptersRailMatch = overviewHtml.match(
    /<aside class="docs-rail" aria-label="Guide navigation">\s*<div class="rail-group">\s*<p class="rail-heading">Chapters<\/p>\s*<ul class="rail-list">([\s\S]*?)<\/ul>/,
  );
  if (!chaptersRailMatch) {
    throw new Error("Could not extract rail chapters list from index.html");
  }
  const chaptersRailHtml = rewriteInternalLinks(chaptersRailMatch[1].trim());

  const footerStart = overviewHtml.indexOf('<footer class="site-footer">');
  const footerEnd = overviewHtml.indexOf("</footer>");
  if (footerStart === -1 || footerEnd === -1) {
    throw new Error("Could not extract footer from index.html");
  }
  const footerHtml = rewriteInternalLinks(
    overviewHtml.slice(footerStart, footerEnd + "</footer>".length),
  );

  const fontCss = buildFontCss();
  const bundledCss = Array.from(cssHrefs)
    .map((href) => {
      const cssPath = path.join(distDir, href.replace(/^\//, ""));
      assertExists(cssPath, `stylesheet ${href}`);
      return `/* ${path.basename(href)} */\n${fs.readFileSync(cssPath, "utf8")}`;
    })
    .concat(Array.from(extraHeadStyles))
    .join("\n");

  const bundledModulesJs = bundleExternalModules(Array.from(jsModulePaths));
  const wrappedInlineJs = Array.from(inlineScripts)
    .map((code) => `(function () {\n${code}\n})();`)
    .join("\n");

  const chapterTitles = Object.fromEntries(
    chapterData.map(({ slug, title }) => [slug, title]),
  );
  const routerJs = buildRouterScript(chapterTitles);
  const combinedJs = escapeScriptClose(
    [bundledModulesJs, wrappedInlineJs, routerJs].filter(Boolean).join("\n"),
  );

  const railMetasHtml = chapterData
    .map(
      ({ slug, railMeta }, idx) =>
        `<p class="rail-meta" data-rail-meta="${slug}"${idx === 0 ? "" : " hidden"}>${railMeta}</p>`,
    )
    .join("\n");

  const railTocsHtml = chapterData
    .map(
      ({ slug, tocHtml }, idx) =>
        `<ul class="rail-list" data-toc-list data-rail-toc="${slug}"${idx === 0 ? "" : " hidden"}>\n${tocHtml}\n</ul>`,
    )
    .join("\n");

  const mainChaptersHtml = chapterData
    .map(
      ({ slug, mainHtml }, idx) =>
        `<div class="standalone-chapter" data-chapter-view="${slug}"${idx === 0 ? "" : " hidden"}>\n${mainHtml}\n</div>`,
    )
    .join("\n");

  const safeTitle = chapterTitles.overview
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const safeDescription = description
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;");

  const finalHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safeTitle}</title>
<meta name="description" content="${safeDescription}">
<meta property="og:title" content="${safeTitle}">
<meta property="og:description" content="${safeDescription}">
<meta property="og:type" content="website">
<style>
${fontCss}
${bundledCss}
</style>
</head>
<body data-current-chapter="overview">
${headerHtml}
<div class="site-shell docs-shell">
<aside class="docs-rail" aria-label="Guide navigation">
<div class="rail-group">
<p class="rail-heading">Chapters</p>
<ul class="rail-list">
${chaptersRailHtml}
</ul>
${railMetasHtml}
</div>
<div class="rail-group">
<p class="rail-heading">On this page</p>
${railTocsHtml}
</div>
</aside>
<main id="main" class="docs-main">
${mainChaptersHtml}
</main>
</div>
${footerHtml}
<script>
${combinedJs}
</script>
</body>
</html>
`;

  fs.writeFileSync(outFile, finalHtml, "utf8");
  const kb = (Buffer.byteLength(finalHtml, "utf8") / 1024).toFixed(1);
  console.log(`Wrote ${outFile} (${kb} KB)`);
}

main();
