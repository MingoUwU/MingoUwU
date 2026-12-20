#!/usr/bin/env node
/**
 * Minimalist Editorial GitHub Profile Engine (v3 — Gallery Monograph)
 * Zero external dependencies — native Node.js 20+ ESM.
 *
 * Generates transparent-canvas Swiss editorial SVGs that blend seamlessly
 * onto GitHub's native Dark & Light surfaces:
 *  - assets/generated/masthead-{dark,light}.svg : Editorial sans + italic serif lockup
 *  - assets/generated/ledger-{dark,light}.svg   : Minimalist live stats, hairline sparkline,
 *                                                 public+private language ratio & recent activity
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(ROOT, "profile.config.json");
const OUTPUT_DIR = path.join(ROOT, "assets", "generated");
const CONTRIB_3D_PATH = path.join(
  ROOT,
  "profile-3d-contrib",
  "profile-night-view.svg",
);

// Refined, archival muted language palette (no harsh neon)
const LANGUAGE_COLORS = new Map([
  ["Dart", "#3CAEA3"],
  ["C#", "#5FA777"],
  ["Python", "#5B84B1"],
  ["JavaScript", "#D9B44A"],
  ["TypeScript", "#6C9BCF"],
  ["Java", "#C97D5D"],
  ["C++", "#B86B77"],
  ["Go", "#5AA9B8"],
  ["Rust", "#C47D59"],
  ["Other", "#71717A"],
]);

const THEMES = {
  dark: {
    id: "dark",
    ink: "#F4F4F5",
    inkSoft: "#D4D4D8",
    muted: "#9CA3AF",
    subtle: "#71717A",
    hairline: "#27272A",
    hairlineStrong: "#3F3F46",
    accent: "#D9A066", // Warm gallery champagne-bronze
    accentSoft: "#B88450",
    sparkDotBg: "#0D1117",
  },
  light: {
    id: "light",
    ink: "#18181B",
    inkSoft: "#3F3F46",
    muted: "#52525B",
    subtle: "#71717A",
    hairline: "#E4E4E7",
    hairlineStrong: "#D4D4D8",
    accent: "#B45309", // Refined warm sienna-bronze
    accentSoft: "#92400E",
    sparkDotBg: "#FFFFFF",
  },
};

const FONT_SANS =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
const FONT_SERIF =
  "'Iowan Old Style', Georgia, Cambria, 'Times New Roman', Times, serif";
const FONT_MONO =
  "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace";

function escapeXml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function truncate(text, maxLen) {
  const clean = String(text ?? "").trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

function formatNumber(n) {
  return new Intl.NumberFormat("en-US").format(Math.round(Number(n) || 0));
}

function formatShortDate(isoString, timezone) {
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: timezone || "Asia/Ho_Chi_Minh",
      month: "short",
      day: "2-digit",
    }).format(new Date(isoString));
  } catch {
    return String(isoString ?? "").slice(5, 10);
  }
}

function getSyncedDate(timezone) {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone || "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function buildSparkline(points) {
  if (!points.length) return "";
  if (points.length === 1) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  }

  const n = points.length;
  const dx = [];
  const slopes = [];
  for (let i = 0; i < n - 1; i += 1) {
    const dxi = points[i + 1].x - points[i].x;
    dx.push(dxi);
    slopes.push((points[i + 1].y - points[i].y) / (dxi || 1));
  }

  const tangents = new Array(n).fill(0);
  tangents[0] = slopes[0];
  tangents[n - 1] = slopes[n - 2];
  for (let i = 1; i < n - 1; i += 1) {
    if (slopes[i - 1] * slopes[i] <= 0) {
      tangents[i] = 0;
    } else {
      const common = dx[i - 1] + dx[i];
      tangents[i] =
        (3 * common) /
        ((common + dx[i]) / slopes[i - 1] + (common + dx[i - 1]) / slopes[i]);
    }
  }

  const minY = Math.min(...points.map((p) => p.y)) - 1;
  const maxY = Math.max(...points.map((p) => p.y)) + 1;
  const clampY = (y) => Math.max(minY, Math.min(maxY, y));

  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i += 1) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const step = dx[i] / 3;
    d += ` C ${(p0.x + step).toFixed(1)} ${clampY(p0.y + tangents[i] * step).toFixed(1)}, ${(p1.x - step).toFixed(1)} ${clampY(p1.y - tangents[i + 1] * step).toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

// ---------- Data Collectors ----------

async function parseLocal3DSnapshot(config) {
  const snapshot = structuredClone(config.fallbackSnapshot);
  try {
    const svg = await readFile(CONTRIB_3D_PATH, "utf8");
    const totalMatch = svg.match(
      /font-weight:\s*bold;"[^>]*>(\d+)<\/text>\s*<text[^>]*>contributions<\/text>/i,
    );
    if (totalMatch) {
      snapshot.annualContributions = Number(totalMatch[1]);
    }

    const startMarker = '<g transform="translate(40, 520)">';
    const endMarker =
      '<g><text style="font-size: 32px; font-weight: bold;" x="384"';
    const s = svg.indexOf(startMarker);
    const e = svg.indexOf(endMarker, s);
    if (s >= 0 && e > s) {
      const parsed = [];
      for (const m of svg
        .slice(s, e)
        .matchAll(/<title>([^<]+) (\d+)<\/title>/g)) {
        const name = m[1] === "other" ? "Other" : m[1];
        parsed.push({
          name,
          count: Number(m[2]),
          color: LANGUAGE_COLORS.get(name) ?? "#71717A",
        });
      }
      if (parsed.length > 0) snapshot.languages = parsed;
    }
  } catch {
    // Use config fallback snapshot
  }

  const dartCount =
    snapshot.languages.find((l) => l.name === "Dart")?.count ?? 264;
  const csCount =
    snapshot.languages.find((l) => l.name === "C#")?.count ?? 209;

  snapshot.recentActivity = [
    {
      repo: "MingoUwU",
      detail: "Editorial profile & GraphQL sync",
      lang: "JavaScript",
      meta: "Active",
    },
    {
      repo: "dart-lab",
      detail: "Flutter cross-platform systems",
      lang: "Dart",
      meta: `${dartCount} commits`,
    },
    {
      repo: "csharp-lab",
      detail: ".NET services & data modeling",
      lang: "C#",
      meta: `${csCount} commits`,
    },
  ];

  return snapshot;
}

async function countPrivateLabCommits(owner, repository, token) {
  const since = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString();
  let total = 0;

  for (let page = 1; page <= 25; page += 1) {
    const url = new URL(
      `https://api.github.com/repos/${owner}/${repository}/commits`,
    );
    url.searchParams.set("author", owner);
    url.searchParams.set("since", since);
    url.searchParams.set("per_page", "100");
    url.searchParams.set("page", String(page));

    const res = await fetch(url, {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "MingoUwU-profile-engine",
      },
    });
    if (!res.ok) return 0;
    const commits = await res.json();
    if (!Array.isArray(commits)) break;
    total += commits.length;
    if (commits.length < 100) break;
  }
  return total;
}

async function fetchLiveGitHubTelemetry(config, token) {
  const owner = config.identity.handle;
  const to = new Date();
  const from = new Date(to.getTime() - 365 * 24 * 60 * 60 * 1000);

  const query = `
    query ProfileLedger($login: String!, $from: DateTime!, $to: DateTime!) {
      user(login: $login) {
        repositories(ownerAffiliations: OWNER, first: 20, orderBy: { field: PUSHED_AT, direction: DESC }) {
          totalCount
          nodes {
            name
            description
            isPrivate
            pushedAt
            primaryLanguage { name color }
          }
        }
        pullRequests(first: 1) { totalCount }
        contributionsCollection(from: $from, to: $to) {
          totalCommitContributions
          restrictedContributionsCount
          totalPullRequestContributions
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays { date contributionCount }
            }
          }
          commitContributionsByRepository(maxRepositories: 100) {
            contributions { totalCount }
            repository {
              name
              primaryLanguage { name color }
            }
          }
        }
      }
    }
  `;

  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "MingoUwU-profile-engine",
    },
    body: JSON.stringify({
      query,
      variables: { login: owner, from: from.toISOString(), to: to.toISOString() },
    }),
  });

  if (!response.ok) throw new Error(`GraphQL HTTP ${response.status}`);
  const payload = await response.json();
  if (payload.errors?.length) {
    throw new Error(payload.errors.map((e) => e.message).join("; "));
  }
  const user = payload.data?.user;
  if (!user) throw new Error(`User ${owner} not found`);

  const collection = user.contributionsCollection;
  const calendar = collection.contributionCalendar;
  const allDays = calendar.weeks.flatMap((w) => w.contributionDays);

  let activeDays = 0;
  let longestStreak = 0;
  let running = 0;
  let bestDay = 0;

  for (const day of allDays) {
    if (day.contributionCount > 0) {
      activeDays += 1;
      running += 1;
      if (running > longestStreak) longestStreak = running;
      if (day.contributionCount > bestDay) bestDay = day.contributionCount;
    } else {
      running = 0;
    }
  }

  let currentStreak = 0;
  for (let i = allDays.length - 1; i >= 0; i -= 1) {
    if (allDays[i].contributionCount > 0) {
      currentStreak += 1;
    } else if (i === allDays.length - 1) {
      continue;
    } else {
      break;
    }
  }

  const monthNames = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const monthMap = new Map();
  for (const day of allDays) {
    const ym = day.date.slice(0, 7);
    monthMap.set(ym, (monthMap.get(ym) ?? 0) + day.contributionCount);
  }
  const monthlyVelocity = [...monthMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-12)
    .map(([ym, value]) => ({
      label: monthNames[Math.max(0, Math.min(11, Number(ym.slice(5, 7)) - 1))],
      value,
    }));

  const langTotals = new Map();
  const seenRepos = new Set();
  for (const entry of collection.commitContributionsByRepository ?? []) {
    const repoName = entry.repository?.name;
    const lang = entry.repository?.primaryLanguage?.name;
    const count = entry.contributions?.totalCount ?? 0;
    if (repoName) seenRepos.add(repoName.toLowerCase());
    if (!lang || lang === "HTML" || lang === "CSS") continue;
    langTotals.set(lang, (langTotals.get(lang) ?? 0) + count);
  }

  for (const lab of config.privateLabs ?? []) {
    if (seenRepos.has(lab.repository.toLowerCase())) continue;
    const labCommits = await countPrivateLabCommits(owner, lab.repository, token);
    if (labCommits > 0) {
      langTotals.set(lab.language, (langTotals.get(lab.language) ?? 0) + labCommits);
    }
  }

  const sortedLangs = [...langTotals.entries()]
    .map(([name, count]) => ({
      name,
      count,
      color: LANGUAGE_COLORS.get(name) ?? "#71717A",
    }))
    .sort((a, b) => b.count - a.count);

  const topLanguages = sortedLangs.slice(0, 5);
  const otherCount = sortedLangs.slice(5).reduce((sum, l) => sum + l.count, 0);
  if (otherCount > 0) {
    topLanguages.push({ name: "Other", count: otherCount, color: "#71717A" });
  }

  // Live recent activity feed (3 latest pushed repositories, privacy-respecting)
  const repoNodes = user.repositories?.nodes ?? [];
  const recentActivity = repoNodes.slice(0, 3).map((r) => {
    const lang = r.primaryLanguage?.name ?? "Code";
    const fallbackDesc = r.isPrivate
      ? `Private ${lang} workspace`
      : "Public repository update";
    return {
      repo: r.name,
      detail: truncate(r.description || fallbackDesc, 34),
      lang,
      meta: formatShortDate(r.pushedAt, config.identity.timezone),
    };
  });

  const annualCommits =
    (collection.totalCommitContributions ?? 0) +
    (collection.restrictedContributionsCount ?? 0);

  return {
    source: "github-graphql-live",
    annualContributions: calendar.totalContributions,
    totalCommits: Math.max(annualCommits, config.fallbackSnapshot.totalCommits ?? 0),
    totalRepositories: Math.max(
      user.repositories?.totalCount ?? 0,
      config.fallbackSnapshot.totalRepositories ?? 0,
    ),
    pullRequests: Math.max(
      user.pullRequests?.totalCount ?? 0,
      collection.totalPullRequestContributions ?? 0,
    ),
    activeDays,
    longestStreak,
    currentStreak,
    bestDay,
    monthlyVelocity:
      monthlyVelocity.length >= 6
        ? monthlyVelocity
        : config.fallbackSnapshot.monthlyVelocity,
    languages:
      topLanguages.length >= 3
        ? topLanguages
        : config.fallbackSnapshot.languages,
    recentActivity:
      recentActivity.length >= 3
        ? recentActivity
        : (await parseLocal3DSnapshot(config)).recentActivity,
  };
}

// ---------- v3 Editorial SVG Renderers (Transparent Canvas) ----------

function renderMastheadSvg(config, data, theme, syncedDate) {
  const { identity } = config;
  const year = syncedDate.slice(0, 4);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="114" viewBox="0 0 960 114" fill="none" role="img" aria-label="${escapeXml(identity.name)} — ${escapeXml(identity.role)}">
  <style>
    @keyframes calmPulse {
      0%, 100% { opacity: 0.95; }
      50% { opacity: 0.35; }
    }
    .dot-calm {
      animation: calmPulse 3.6s ease-in-out infinite;
    }
    @media (prefers-reduced-motion: reduce) {
      .dot-calm { animation: none; }
    }
  </style>

  <!-- Editorial Title Lockup (Left) -->
  <text x="0" y="42" font-family="${FONT_SANS}" font-size="38" font-weight="700" letter-spacing="-1.1" fill="${theme.ink}">${escapeXml(identity.name)}</text>
  <text x="2" y="72" font-family="${FONT_SERIF}" font-size="16.5" font-style="italic" fill="${theme.muted}">Software Engineer — crafting full-stack, mobile &amp; applied AI systems</text>

  <!-- Quiet Architectural Metadata (Right) -->
  <circle cx="838" cy="24" r="3" fill="${theme.accent}" class="dot-calm"/>
  <text x="960" y="28" text-anchor="end" font-family="${FONT_MONO}" font-size="10.2" font-weight="600" letter-spacing="1.6" fill="${theme.inkSoft}">${escapeXml(identity.location.toUpperCase())} · ${escapeXml(identity.utcOffset)}</text>
  <text x="960" y="50" text-anchor="end" font-family="${FONT_MONO}" font-size="10.2" letter-spacing="0.5" fill="${theme.subtle}">@${escapeXml(identity.handle)}  /  ${formatNumber(data.annualContributions)} contribs (${year})</text>
  <text x="960" y="71" text-anchor="end" font-family="${FONT_MONO}" font-size="9.5" letter-spacing="0.6" fill="${theme.subtle}">SYNCED ${escapeXml(syncedDate)}</text>

  <!-- Swiss Editorial Hairline Rule -->
  <line x1="0" y1="98" x2="960" y2="98" stroke="${theme.hairline}" stroke-width="1"/>
  <rect x="0" y="97.25" width="56" height="2" fill="${theme.accent}"/>
</svg>
`;
}

function renderLedgerSvg(config, data, theme, syncedDate) {
  const activePct = Math.round((data.activeDays / 365) * 100);
  const dailyAvg = (data.annualContributions / 365).toFixed(1);

  // Top-right minimalist Tufte sparkline (x=690..954, y=20..62)
  const vel = data.monthlyVelocity;
  const minV = Math.min(...vel.map((m) => m.value));
  const maxV = Math.max(...vel.map((m) => m.value), minV + 1);
  const spLeft = 696;
  const spRight = 954;
  const spTop = 24;
  const spBot = 62;

  const spPts = vel.map((m, i) => ({
    x: spLeft + (vel.length > 1 ? (i / (vel.length - 1)) * (spRight - spLeft) : 0),
    y: spBot - ((m.value - minV) / (maxV - minV)) * (spBot - spTop),
    ...m,
  }));
  const sparkPath = buildSparkline(spPts);
  const peakSp = spPts.reduce((b, c) => (c.value > b.value ? c : b), spPts[0]);
  const lastSp = spPts[spPts.length - 1];

  // Top 4 editorial KPI columns
  const metrics = [
    { val: formatNumber(data.annualContributions), lbl: "Contributions / 12m", sub: `~${dailyAvg} daily avg`, x: 0 },
    { val: `${data.activeDays}d`, lbl: "Active Days", sub: `${activePct}% of year`, x: 174 },
    { val: `${data.longestStreak}d`, lbl: "Longest Streak", sub: `best day · ${data.bestDay}`, x: 344 },
    { val: `${data.totalRepositories}`, lbl: "Repositories", sub: `${data.pullRequests} PRs · ${formatNumber(data.totalCommits)} commits`, x: 504 },
  ];

  const metricsMarkup = metrics
    .map(
      (m, idx) => `
      <g transform="translate(${m.x}, 10)">
        ${idx > 0 ? `<line x1="-18" y1="6" x2="-18" y2="56" stroke="${theme.hairline}" stroke-width="1"/>` : ""}
        <text x="0" y="28" font-family="${FONT_SANS}" font-size="25" font-weight="700" letter-spacing="-0.6" fill="${theme.ink}">${escapeXml(m.val)}</text>
        <text x="0" y="45" font-family="${FONT_SERIF}" font-size="11.5" font-style="italic" fill="${theme.muted}">${escapeXml(m.lbl)}</text>
        <text x="0" y="60" font-family="${FONT_MONO}" font-size="9.5" fill="${theme.subtle}">${escapeXml(m.sub)}</text>
      </g>`,
    )
    .join("");

  // Left half: Proportional 4px hairline bar + 2x3 clean typographic language ledger
  const langs = data.languages.slice(0, 6);
  const totalLang = langs.reduce((sum, l) => sum + l.count, 0) || 1;
  const barW = 436;
  let barOffset = 0;
  const barSegs = langs
    .map((l, idx) => {
      const w =
        idx === langs.length - 1
          ? Math.max(3, barW - barOffset)
          : Math.max(3, Math.round((l.count / totalLang) * barW));
      const x = barOffset;
      barOffset += w;
      return `<rect x="${x}" y="0" width="${Math.max(2, w - 2)}" height="4" rx="1.5" fill="${l.color}"/>`;
    })
    .join("");

  const langGrid = langs
    .map((l, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = col * 234;
      const y = 166 + row * 26;
      const pct = ((l.count / totalLang) * 100).toFixed(1);
      return `
      <g transform="translate(${x}, ${y})">
        <circle cx="4" cy="-3.5" r="3" fill="${l.color}"/>
        <text x="15" y="0" font-family="${FONT_SANS}" font-size="12.5" font-weight="500" fill="${theme.inkSoft}">${escapeXml(l.name)}</text>
        <text x="196" y="0" text-anchor="end" font-family="${FONT_MONO}" font-size="11" font-weight="600" fill="${theme.ink}">${pct}%</text>
      </g>`;
    })
    .join("");

  // Right half: Live recent activity ledger
  const activityRows = (data.recentActivity ?? [])
    .slice(0, 3)
    .map((act, idx) => {
      const y = 148 + idx * 30;
      const color = LANGUAGE_COLORS.get(act.lang) ?? theme.accent;
      return `
      <g transform="translate(496, ${y})">
        <circle cx="4" cy="-3.5" r="2.8" fill="${color}"/>
        <text x="16" y="0" font-family="${FONT_MONO}" font-size="11.5" font-weight="600" fill="${theme.ink}">${escapeXml(truncate(act.repo, 15))}</text>
        <text x="128" y="0" font-family="${FONT_SANS}" font-size="11.8" fill="${theme.muted}">${escapeXml(truncate(act.detail, 36))}</text>
        <text x="464" y="0" text-anchor="end" font-family="${FONT_MONO}" font-size="10" fill="${theme.subtle}">${escapeXml(act.meta)}</text>
        ${idx < 2 ? `<line x1="0" y1="11" x2="464" y2="11" stroke="${theme.hairline}" stroke-width="1" stroke-opacity="0.7"/>` : ""}
      </g>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="248" viewBox="0 0 960 248" fill="none" role="img" aria-label="Live Activity and Language Ledger">
  <!-- Top Hairline -->
  <line x1="0" y1="1" x2="960" y2="1" stroke="${theme.hairline}" stroke-width="1"/>

  <!-- Top Metrics Strip -->
  ${metricsMarkup}

  <!-- Minimalist 12-Month Velocity Sparkline (Right) -->
  <line x1="676" y1="16" x2="676" y2="66" stroke="${theme.hairline}" stroke-width="1"/>
  <text x="696" y="17" font-family="${FONT_MONO}" font-size="9" font-weight="600" letter-spacing="1.2" fill="${theme.subtle}">12M CADENCE</text>
  <text x="954" y="17" text-anchor="end" font-family="${FONT_MONO}" font-size="9" fill="${theme.accent}">PEAK ${escapeXml(peakSp.label.toUpperCase())} (${peakSp.value})</text>
  <line x1="${spLeft}" y1="${spBot}" x2="${spRight}" y2="${spBot}" stroke="${theme.hairline}" stroke-width="1" stroke-dasharray="2 4"/>
  <path d="${sparkPath}" stroke="${theme.accent}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <circle cx="${peakSp.x.toFixed(1)}" cy="${peakSp.y.toFixed(1)}" r="2.6" fill="${theme.sparkDotBg}" stroke="${theme.accent}" stroke-width="1.5"/>
  <circle cx="${lastSp.x.toFixed(1)}" cy="${lastSp.y.toFixed(1)}" r="2.8" fill="${theme.accent}"/>
  <text x="${spLeft}" y="74" font-family="${FONT_MONO}" font-size="8.6" fill="${theme.subtle}">${escapeXml(vel[0]?.label ?? "")}</text>
  <text x="${spRight}" y="74" text-anchor="end" font-family="${FONT_MONO}" font-size="8.6" fill="${theme.subtle}">${escapeXml(vel[vel.length - 1]?.label ?? "")}</text>

  <!-- Mid Horizontal Rule -->
  <line x1="0" y1="88" x2="960" y2="88" stroke="${theme.hairline}" stroke-width="1"/>

  <!-- Center Vertical Rule -->
  <line x1="466" y1="104" x2="466" y2="226" stroke="${theme.hairline}" stroke-width="1"/>

  <!-- Bottom-Left: Language Ratio Ledger -->
  <text x="0" y="114" font-family="${FONT_MONO}" font-size="9.5" font-weight="700" letter-spacing="1.4" fill="${theme.subtle}">LANGUAGES</text>
  <text x="436" y="114" text-anchor="end" font-family="${FONT_MONO}" font-size="9" fill="${theme.subtle}">PUBLIC + PRIVATE</text>
  <g transform="translate(0, 128)">
    ${barSegs}
  </g>
  ${langGrid}

  <!-- Bottom-Right: Live Recent Activity -->
  <text x="496" y="114" font-family="${FONT_MONO}" font-size="9.5" font-weight="700" letter-spacing="1.4" fill="${theme.subtle}">RECENT ACTIVITY</text>
  <text x="960" y="114" text-anchor="end" font-family="${FONT_MONO}" font-size="9" fill="${theme.subtle}">LIVE · ${escapeXml(syncedDate)}</text>
  ${activityRows}

  <!-- Bottom Hairline -->
  <line x1="0" y1="246" x2="960" y2="246" stroke="${theme.hairline}" stroke-width="1"/>
</svg>
`;
}

async function main() {
  const config = JSON.parse(await readFile(CONFIG_PATH, "utf8"));
  const token = process.env.PROFILE_STATS_TOKEN || process.env.GITHUB_TOKEN || "";
  const syncedDate = getSyncedDate(config.identity.timezone);

  let telemetry;
  if (token) {
    try {
      telemetry = await fetchLiveGitHubTelemetry(config, token);
      console.log(
        `[profile] Live GraphQL sync succeeded (${telemetry.annualContributions} contributions).`,
      );
    } catch (err) {
      console.warn(
        `[profile] GraphQL sync failed (${err.message}); using verified local snapshot.`,
      );
      telemetry = {
        source: "local-verified-snapshot",
        ...(await parseLocal3DSnapshot(config)),
      };
    }
  } else {
    telemetry = {
      source: "local-verified-snapshot",
      ...(await parseLocal3DSnapshot(config)),
    };
    console.log(
      `[profile] Generated from verified local snapshot (${telemetry.annualContributions} contributions).`,
    );
  }

  await mkdir(OUTPUT_DIR, { recursive: true });

  for (const theme of [THEMES.dark, THEMES.light]) {
    await Promise.all([
      writeFile(
        path.join(OUTPUT_DIR, `masthead-${theme.id}.svg`),
        renderMastheadSvg(config, telemetry, theme, syncedDate),
        "utf8",
      ),
      writeFile(
        path.join(OUTPUT_DIR, `ledger-${theme.id}.svg`),
        renderLedgerSvg(config, telemetry, theme, syncedDate),
        "utf8",
      ),
    ]);
  }

  await writeFile(
    path.join(OUTPUT_DIR, "telemetry-snapshot.json"),
    `${JSON.stringify({ syncedDate, ...telemetry }, null, 2)}\n`,
    "utf8",
  );

  console.log(`[profile] Rendered 4 minimalist editorial SVGs into ${OUTPUT_DIR}`);
}

main().catch((error) => {
  console.error("[profile] Fatal error:", error);
  process.exit(1);
});
