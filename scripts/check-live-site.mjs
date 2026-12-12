const site = new URL(
  process.env.ROSCLAW_SITE_URL ?? "https://www.rosclaw.io",
);
const canonicalSite = new URL(
  process.env.ROSCLAW_CANONICAL_URL ?? "https://www.rosclaw.io",
);
const timeoutMs = Number(process.env.ROSCLAW_SITE_TIMEOUT_MS ?? 20_000);
const requireRegistry = process.env.ROSCLAW_REQUIRE_REGISTRY !== "0";
const errors = [];

const expectedPages = [
  ["/", "Physical AI Infrastructure"],
  ["/zh", "物理 AI 基础设施"],
  ["/zh/flywheel", "数据底座"],
  ["/start", "Start with ROSClaw."],
  ["/native-agent", "An Agent that understands the body"],
  ["/safety", "No model output directly controls a robot."],
  ["/integrations", "Keep one governed body boundary."],
  ["/robots", "Support is a matrix, not a badge."],
  ["/apps", "Tasks without device-specific control."],
  ["/evidence", "Claims point to inspectable records."],
  ["/status", "Canonical product status"],
  ["/hub", "Physical AI Hub"],
  ["/hub/mcps", "Hardware MCPs"],
  ["/hub/skills", "Behavior package registry"],
  ["/hub/twins", "Simulation is evidence"],
  ["/hub/models", "No installable catalog is published."],
  ["/runtime", "Reason freely. Execute through a governed boundary."],
  ["/docs", "ROSClaw Docs"],
  ["/flywheel", "How robots learn from experience."],
];

function assert(condition, message) {
  if (!condition) errors.push(message);
}

function absolute(path) {
  return new URL(path, site).toString();
}

function canonicalPath(path) {
  const url = new URL(path, canonicalSite);
  url.search = "";
  url.hash = "";
  return url.pathname === "/" ? url.origin : url.toString();
}

function registryPath(name) {
  return name.split("/").map(encodeURIComponent).join("/");
}

function canonicalFrom(html) {
  return html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
}

async function request(path, init = {}) {
  try {
    return await fetch(absolute(path), {
      ...init,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    errors.push(`${path} request failed: ${error.message}`);
    return null;
  }
}

async function registryItems(response, path) {
  if (!response) return [];
  assert(response.status === 200, `${path} returned ${response.status}.`);
  if (response.status !== 200) return [];
  try {
    const payload = await response.json();
    assert(Array.isArray(payload) && payload.length > 0, `${path} is empty or invalid.`);
    return Array.isArray(payload) ? payload : [];
  } catch (error) {
    errors.push(`${path} response could not be read: ${error.message}`);
    return [];
  }
}

for (const [path, marker] of expectedPages) {
  const response = await request(path);
  if (!response) continue;
  const html = await response.text();
  assert(response.status === 200, `${path} returned ${response.status}.`);
  assert(html.includes(marker), `${path} is missing its product marker.`);
  assert(/<title>[^<]+<\/title>/.test(html), `${path} has no title.`);
  assert(
    /<meta name="description" content="[^"]+"/.test(html),
    `${path} has no meta description.`,
  );
  assert(
    canonicalFrom(html) === canonicalPath(path),
    `${path} canonical is not self-referential.`,
  );
  for (const stale of ["v0.8.2", "Ready today", "ALLOW_WITH_LIMITS"]) {
    assert(!html.includes(stale), `${path} contains stale claim: ${stale}.`);
  }
}

const root = await request("/");
if (root) {
  const html = await root.text();
  for (const phrase of [
    "Data foundation",
    "Self-evolution",
    "Lightweight core",
    "TASK_VERIFIED",
    "Reviewed snapshot",
    "/brand/robot-arm.webp",
    "/community/wechat-official-account.jpg",
  ]) {
    assert(html.includes(phrase), `Homepage is missing brand language: ${phrase}`);
  }
  const guide = await request("/flywheel");
  const preview = await request("/start?path=preview");
  const previewHtml = await preview?.text();
  const guideHtml = await guide?.text();
  for (const phrase of ["MCAP", "PowerContext", "ContactPush", "/start?path=preview"]) {
    assert(guideHtml?.includes(phrase), `Missing preview evidence: ${phrase}`);
  }
  assert(previewHtml?.includes("git checkout --detach "), "Preview must specify a separate pinned source checkout.");
  const requiredHeaders = {
    "content-security-policy": "frame-ancestors 'none'",
    "permissions-policy": "camera=()",
    "referrer-policy": "strict-origin-when-cross-origin",
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
  };
  for (const [name, value] of Object.entries(requiredHeaders)) {
    assert(
      root.headers.get(name)?.includes(value),
      `Missing or invalid ${name} response header.`,
    );
  }
}

for (const [legacy, current] of [
  ["/mcp-hub", "/hub/mcps"],
  ["/skills", "/hub/skills"],
]) {
  const response = await request(legacy, { redirect: "manual" });
  if (!response) continue;
  assert(response.status === 308, `${legacy} must return a permanent 308 redirect.`);
  assert(
    new URL(response.headers.get("location") ?? "", site).pathname === current,
    `${legacy} does not redirect to ${current}.`,
  );
}

let mcpPackages = [];
let skills = [];
const mcpResponse = requireRegistry ? await request("/api/mcp-packages") : null;
const skillResponse = requireRegistry ? await request("/api/skills") : null;
if (requireRegistry) {
  mcpPackages = await registryItems(mcpResponse, "/api/mcp-packages");
  skills = await registryItems(skillResponse, "/api/skills");
}
if (mcpPackages.length) {
  if (mcpPackages[0]) {
    assert(
      typeof mcpPackages[0].manifestValidated === "boolean",
      "MCP Registry omits explicit manifest validation state.",
    );
    assert(
      mcpPackages[0].verified === mcpPackages[0].manifestValidated,
      "Legacy MCP verified state disagrees with manifest validation evidence.",
    );
  }
  for (const pkg of mcpPackages) {
    if (pkg.manifestValidated) {
      assert(
        typeof pkg.manifestValidatedAt === "string" &&
          pkg.manifestValidatedAt.length > 0,
        `${pkg.name} is validated without a timestamp.`,
      );
      assert(
        typeof pkg.manifestValidationEvidence === "string" &&
          pkg.manifestValidationEvidence.length > 0,
        `${pkg.name} is validated without evidence.`,
      );
    }
    assert(
      pkg.installCommand === undefined,
      `${pkg.name} exposes an install command without a public Hub bundle protocol.`,
    );
  }
}
if (skills.length) {
  for (const skill of skills) {
    assert(
      skill.installCommand === undefined,
      `${skill.name} exposes an install command without a public Hub bundle protocol.`,
    );
  }
}

if (skills.length) {
  const expectedOfficialSkillSources = new Map([
    ["ros-claw/inspire_rh56_hand_gestures", "inspire_rh56_hand_gestures"],
    ["rosclaw/realsense_camera_usage", "realsense_camera_usage"],
    ["ros-claw/realsense_ops", "realsense_ops"],
    ["ros-claw/ros_install", "ros_install"],
  ]);
  for (const [name, sourceDirectory] of expectedOfficialSkillSources) {
    const skill = skills.find((item) => item.name === name);
    assert(Boolean(skill), `Official Skill is missing: ${name}.`);
    assert(
      skill?.githubRepoUrl === `https://github.com/ros-claw/skills/tree/main/skills/${sourceDirectory}`,
      `${name} does not link to its concrete source directory.`,
    );
  }

  const officialSkillPage = await request("/hub/skills/ros-claw/realsense_ops");
  if (officialSkillPage) {
    const html = await officialSkillPage.text();
    assert(
      html.includes('href="https://github.com/ros-claw/skills/tree/main/skills/realsense_ops"'),
      "Official Skill detail page does not render its concrete GitHub source link.",
    );
    assert(
      html.includes("View source on GitHub"),
      "Official Skill detail page is missing its source action.",
    );
  }
}

for (const [path, items, matchLabel, detailPrefix] of [
  ["/hub/mcps", mcpPackages, "interfaces matched", "/hub/mcps/"],
  ["/hub/skills", skills, "skills matched", "/hub/skills/"],
]) {
  if (!items.length) continue;
  const response = await request(path);
  if (!response) continue;
  const html = await response.text();
  assert(
    html.includes(`${items.length.toLocaleString()} ${matchLabel}`),
    `${path} does not server-render its registry count.`,
  );
  assert(
    html.includes(`href="${detailPrefix}`),
    `${path} does not server-render any registry cards.`,
  );
  assert(
    !html.includes("Indexing registry"),
    `${path} returned a client-only registry placeholder.`,
  );
}

const dynamicExamples = [];
if (mcpPackages[0]) {
  dynamicExamples.push([
    `/hub/mcps/${registryPath(mcpPackages[0].name)}`,
    mcpPackages[0].name,
    `/mcp-hub/${registryPath(mcpPackages[0].name)}`,
  ]);
}
if (skills[0]) {
  dynamicExamples.push([
    `/hub/skills/${registryPath(skills[0].name)}`,
    skills[0].name,
    `/skills/${registryPath(skills[0].name)}`,
  ]);
}
for (const [path, name, legacy] of dynamicExamples) {
  const response = await request(path);
  if (!response) continue;
  const html = await response.text();
  assert(response.status === 200, `${path} returned ${response.status}.`);
  assert(html.includes("<h1"), `${path} has no server-rendered H1.`);
  assert(html.includes(name), `${path} has no server-rendered registry data.`);
  assert(canonicalFrom(html) === canonicalPath(path), `${path} canonical is incorrect.`);

  const redirect = await request(legacy, { redirect: "manual" });
  if (!redirect) continue;
  assert(redirect.status === 308, `${legacy} must return a permanent 308 redirect.`);
  assert(
    new URL(redirect.headers.get("location") ?? "", site).pathname === new URL(path, site).pathname,
    `${legacy} redirects to the wrong detail path.`,
  );
}

for (const [method, body] of [
  ["GET", undefined],
  ["PATCH", JSON.stringify({ action: "approve", assetType: "mcp", id: "00000000-0000-4000-8000-000000000000" })],
]) {
  const response = await request("/api/admin/registry", {
    method,
    ...(body
      ? { headers: { "Content-Type": "application/json" }, body }
      : {}),
  });
  if (!response) continue;
  assert(
    response.status === 401 || response.status === 403,
    `Unauthenticated ${method} /api/admin/registry returned ${response.status}.`,
  );
  assert(
    response.headers.get("cache-control")?.includes("no-store"),
    `Unauthenticated ${method} /api/admin/registry is cacheable.`,
  );
}

const sitemapResponse = await request("/sitemap.xml");
if (sitemapResponse) {
  const sitemap = await sitemapResponse.text();
  assert(sitemapResponse.status === 200, "sitemap.xml is unavailable.");
  for (const path of ["/native-agent", "/safety", "/integrations", "/robots", "/apps", "/evidence", "/status", "/hub/mcps", "/hub/skills", "/hub/twins", "/hub/wiki"]) {
    assert(sitemap.includes(canonicalPath(path)), `sitemap.xml omits ${path}.`);
  }
  for (const [path] of dynamicExamples) {
    assert(sitemap.includes(canonicalPath(path)), `sitemap.xml omits ${path}.`);
  }
  assert(!sitemap.includes("https://rosclaw.io/"), "sitemap.xml uses the redirecting non-www host.");
}

const robotsResponse = await request("/robots.txt");
if (robotsResponse) {
  const robots = await robotsResponse.text();
  assert(robotsResponse.status === 200, "robots.txt is unavailable.");
  assert(robots.includes(`Sitemap: ${canonicalPath("/sitemap.xml")}`), "robots.txt has the wrong sitemap host.");
}

if (errors.length) {
  console.error("Live site acceptance failed:");
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log(
  `Live site acceptance passed: ${expectedPages.length} pages, ${mcpPackages.length} MCPs, ${skills.length} Skills, ${dynamicExamples.length} SSR details.`,
);
