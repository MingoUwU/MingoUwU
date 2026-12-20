#!/usr/bin/env node
/**
 * Luxury Editorial UI GitHub Profile Engine (v4 — Obsidian & Champagne Gold)
 * Zero external dependencies — native Node.js 20+ ESM.
 *
 * Combines bespoke architectural photography composited inside a frosted glass
 * Hero UI with minimalist tactile Bento panels, live GraphQL telemetry,
 * and a zero-3rd-party bespoke SVG Action Dock (Dark & Light adaptive).
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(ROOT, "profile.config.json");
const OUTPUT_DIR = path.join(ROOT, "assets", "generated");
const ART_DIR = path.join(ROOT, "assets", "art");
const CONTRIB_3D_PATH = path.join(
  ROOT,
  "profile-3d-contrib",
  "profile-night-view.svg",
);

// Curated luxury archival language palette (warm, refined — zero harsh AI neon)
const LANGUAGE_COLORS = new Map([
  ["Dart", "#3EB5A3"],
  ["C#", "#5DB075"],
  ["Python", "#648DC4"],
  ["JavaScript", "#E0B074"],
  ["TypeScript", "#7AA2D4"],
  ["Java", "#D4845E"],
  ["C++", "#C96F7B"],
  ["Go", "#5BB1C2"],
  ["Rust", "#D47D55"],
  ["Other", "#7A7A82"],
]);

const THEMES = {
  dark: {
    id: "dark",
    bgTop: "#111216",
    bgBot: "#0A0B0E",
    cardBg: "#14161B",
    cardBgAlt: "#0F1014",
    glassBg: "#0B0C10",
    glassOpacity: "0.80",
    pillBg: "#1A1C22",
    border: "#252830",
    borderBright: "#363A45",
    borderSubtle: "#1D2028",
    gridLine: "#1E2129",
    ink: "#F5F4F0",
    inkTitleEnd: "#D6D3CB",
    inkSecondary: "#A3A29E",
    inkMuted: "#7E7E7A",
    gold: "#E0B074",
    terracotta: "#E06D53",
    sage: "#6EE7B7",
    stone: "#B8B5AD",
    trackBg: "#20232B",
    scrimColor: "#08090C",
    scrimLeft: "0.94",
    scrimMid: "0.62",
    scrimRight: "0.18",
    scrimBot: "0.86",
  },
  light: {
    id: "light",
    bgTop: "#FAF9F5",
    bgBot: "#F3F1EA",
    cardBg: "#FFFFFF",
    cardBgAlt: "#F7F6F1",
    glassBg: "#FFFFFF",
    glassOpacity: "0.86",
    pillBg: "#F1EFE8",
    border: "#E2DFD5",
    borderBright: "#CFCBBF",
    borderSubtle: "#EAE7DF",
    gridLine: "#E8E5DC",
    ink: "#141413",
    inkTitleEnd: "#3B3A37",
    inkSecondary: "#57554F",
    inkMuted: "#75736C",
    gold: "#B45309",
    terracotta: "#C2410C",
    sage: "#047857",
    stone: "#6B6860",
    trackBg: "#E8E5DC",
    scrimColor: "#F9F8F4",
    scrimLeft: "0.92",
    scrimMid: "0.58",
    scrimRight: "0.12",
    scrimBot: "0.84",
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

function wrapText(text, maxChars, maxLines = 2) {
  const words = String(text ?? "").trim().split(/\s+/);
  const lines = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }

  if (lines.length < maxLines && current) {
    const consumed = lines.reduce((acc, l) => acc + l.split(/\s+/).length, 0);
    const rest = words.slice(consumed).join(" ");
    lines.push(truncate(rest || current, maxChars));
  }

  return lines.slice(0, maxLines);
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

function buildMonotoneSpline(points, baselineY) {
  if (!points.length) return { line: "", area: "" };
  const n = points.length;
  if (n === 1) {
    const p = points[0];
    return {
      line: `M ${p.x.toFixed(1)} ${p.y.toFixed(1)}`,
      area: `M ${p.x.toFixed(1)} ${baselineY.toFixed(1)} L ${p.x.toFixed(1)} ${p.y.toFixed(1)} L ${p.x.toFixed(1)} ${baselineY.toFixed(1)} Z`,
    };
  }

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

  const minY = Math.min(...points.map((p) => p.y)) - 2;
  const clampY = (y) => Math.max(minY, Math.min(baselineY, y));

  let line = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i += 1) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const step = dx[i] / 3;
    line += ` C ${(p0.x + step).toFixed(1)} ${clampY(p0.y + tangents[i] * step).toFixed(1)}, ${(p1.x - step).toFixed(1)} ${clampY(p1.y - tangents[i + 1] * step).toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }

  const area = `${line} L ${points[n - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${points[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`;
  return { line, area };
}

function polar(cx, cy, r, angleRad) {
  return {
    x: cx + r * Math.cos(angleRad),
    y: cy + r * Math.sin(angleRad),
  };
}

function describeArc(cx, cy, r, startAngle, endAngle) {
  const start = polar(cx, cy, r, startAngle);
  const end = polar(cx, cy, r, endAngle);
  const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

// ---------- Data Collectors ----------

async function parseLocalSnapshot(config) {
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
          color: LANGUAGE_COLORS.get(name) ?? "#7A7A82",
        });
      }
      if (parsed.length > 0) snapshot.languages = parsed;
    }
  } catch {
    // Keep config fallback
  }

  const dartCount =
    snapshot.languages.find((l) => l.name === "Dart")?.count ?? 266;
  const csCount =
    snapshot.languages.find((l) => l.name === "C#")?.count ?? 210;

  snapshot.recentActivity = [
    {
      repo: "MingoUwU",
      detail: "Obsidian & Gold editorial profile UI",
      lang: "JavaScript",
      meta: "Active",
    },
    {
      repo: "dart-lab",
      detail: "Flutter cross-platform architecture",
      lang: "Dart",
      meta: `${dartCount} commits`,
    },
    {
      repo: "csharp-lab",
      detail: ".NET clean services & data layer",
      lang: "C#",
      meta: `${csCount} commits`,
    },
  ];
  snapshot.featuredTracks = config.engineeringTracks;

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
    query ProfileTelemetry($login: String!, $from: DateTime!, $to: DateTime!) {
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
        pinnedItems(first: 4, types: REPOSITORY) {
          nodes {
            ... on Repository {
              name
              nameWithOwner
              description
              isPrivate
              stargazerCount
              primaryLanguage { name color }
            }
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
      color: LANGUAGE_COLORS.get(name) ?? "#7A7A82",
    }))
    .sort((a, b) => b.count - a.count);

  const topLanguages = sortedLangs.slice(0, 5);
  const otherCount = sortedLangs.slice(5).reduce((sum, l) => sum + l.count, 0);
  if (otherCount > 0) {
    topLanguages.push({ name: "Other", count: otherCount, color: "#7A7A82" });
  }

  const recentActivity = (user.repositories?.nodes ?? [])
    .slice(0, 3)
    .map((r) => {
      const lang = r.primaryLanguage?.name ?? "Code";
      const fallbackDesc = r.isPrivate
        ? `Private ${lang} engineering workspace`
        : "Repository commit update";
      return {
        repo: r.name,
        detail: truncate(r.description || fallbackDesc, 34),
        lang,
        meta: formatShortDate(r.pushedAt, config.identity.timezone),
      };
    });

  const pinnedPublic = (user.pinnedItems?.nodes ?? [])
    .filter(
      (r) =>
        r &&
        !r.isPrivate &&
        r.name.toLowerCase() !== owner.toLowerCase() &&
        Boolean(r.description),
    )
    .map((r) => ({
      name: r.name,
      repo: r.nameWithOwner,
      visibility: "PUBLIC REPO",
      language: r.primaryLanguage?.name ?? "Code",
      color: LANGUAGE_COLORS.get(r.primaryLanguage?.name) ?? "#E0B074",
      metric: r.stargazerCount > 0 ? `★ ${r.stargazerCount}` : "PINNED",
      summary: r.description,
    }));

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
        : (await parseLocalSnapshot(config)).recentActivity,
    featuredTracks: [...pinnedPublic, ...(config.engineeringTracks ?? [])].slice(0, 4),
  };
}

// ---------- v4 Luxury Editorial SVG Renderers ----------

function renderHeroSvg(config, data, theme, syncedDate, coverDataUri) {
  const { identity } = config;
  const dailyAvg = (data.annualContributions / 365).toFixed(1);
  const activePct = Math.round((data.activeDays / 365) * 100);

  const metrics = [
    {
      val: formatNumber(data.annualContributions),
      lbl: "CONTRIBUTIONS · 12M",
      sub: `~${dailyAvg} daily avg`,
      color: theme.gold,
    },
    {
      val: `${data.longestStreak}d`,
      lbl: "LONGEST STREAK",
      sub: `peak day · ${data.bestDay}`,
      color: theme.terracotta,
    },
    {
      val: `${data.activeDays}d`,
      lbl: "ACTIVE DAYS",
      sub: `${activePct}% of calendar year`,
      color: theme.sage,
    },
    {
      val: `${data.totalRepositories}`,
      lbl: "REPOSITORIES",
      sub: `${data.pullRequests} PRs · ${formatNumber(data.totalCommits)} commits`,
      color: theme.stone,
    },
  ];

  const stripMarkup = metrics
    .map((m, idx) => {
      const x = 56 + idx * 224;
      return `
      <g transform="translate(${x}, 270)">
        ${idx > 0 ? `<line x1="-22" y1="6" x2="-22" y2="48" stroke="${theme.border}" stroke-width="1"/>` : ""}
        <rect x="0" y="0" width="22" height="2" rx="1" fill="${m.color}"/>
        <text x="0" y="25" font-family="${FONT_SANS}" font-size="22" font-weight="800" letter-spacing="-0.5" fill="${theme.ink}">${escapeXml(m.val)}</text>
        <text x="0" y="40" font-family="${FONT_MONO}" font-size="8.6" font-weight="700" letter-spacing="0.9" fill="${theme.inkSecondary}">${escapeXml(m.lbl)}</text>
        <text x="0" y="53" font-family="${FONT_MONO}" font-size="8.6" fill="${theme.inkMuted}">${escapeXml(m.sub)}</text>
      </g>`;
    })
    .join("");

  // Kinetic Horology Orbital Astrolabe + 3 Levitating Isometric Obsidian/Gold Planes
  const ox = 758;
  const oy = 148;
  const ticks = Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2;
    const isMajor = i % 6 === 0;
    const p1 = polar(ox, oy, isMajor ? 77 : 80, a);
    const p2 = polar(ox, oy, 85, a);
    return `<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="${isMajor ? theme.gold : theme.borderBright}" stroke-width="${isMajor ? "1.4" : "0.85"}" stroke-opacity="${isMajor ? "0.8" : "0.5"}"/>`;
  }).join("");

  const isoFillTop = theme.id === "dark" ? "#1C1915" : "#FAF5EB";
  const isoFillLeft = theme.id === "dark" ? "#131214" : "#EFECE4";
  const isoFillRight = theme.id === "dark" ? "#0D0E11" : "#E5E0D5";

  const isoPlane = (cy, label, accentColor, cls) => `
    <g class="${cls}">
      <polygon points="${ox},${cy - 22} ${ox + 54},${cy} ${ox},${cy + 22} ${ox - 54},${cy}" fill="${isoFillTop}" fill-opacity="0.86" stroke="${accentColor}" stroke-width="1.2"/>
      <polygon points="${ox - 54},${cy} ${ox},${cy + 22} ${ox},${cy + 28} ${ox - 54},${cy + 6}" fill="${isoFillLeft}" stroke="${theme.border}" stroke-width="0.85"/>
      <polygon points="${ox + 54},${cy} ${ox},${cy + 22} ${ox},${cy + 28} ${ox + 54},${cy + 6}" fill="${isoFillRight}" stroke="${theme.border}" stroke-width="0.85"/>
      <path d="M ${ox - 26} ${cy} L ${ox} ${cy - 10.5} L ${ox + 26} ${cy} L ${ox} ${cy + 10.5} Z" stroke="${accentColor}" stroke-width="0.8" stroke-opacity="0.5" fill="none"/>
      <circle cx="${ox}" cy="${cy}" r="2.8" fill="${accentColor}"/>
      <line x1="${ox + 54}" y1="${cy}" x2="858" y2="${cy}" stroke="${accentColor}" stroke-width="1" stroke-opacity="0.6" stroke-dasharray="2 3"/>
      <circle cx="858" cy="${cy}" r="2" fill="${accentColor}"/>
      <text x="866" y="${cy + 3.2}" font-family="${FONT_MONO}" font-size="8.6" font-weight="700" letter-spacing="1" fill="${accentColor}">${label}</text>
    </g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="360" viewBox="0 0 960 360" fill="none" role="img" aria-label="${escapeXml(identity.name)} — ${escapeXml(identity.role)}">
  <defs>
    <clipPath id="h4-clip-${theme.id}">
      <rect x="1" y="1" width="958" height="358" rx="20"/>
    </clipPath>
    <linearGradient id="h4-scrim-x-${theme.id}" x1="0" y1="0" x2="960" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.scrimColor}" stop-opacity="${theme.scrimLeft}"/>
      <stop offset="46%" stop-color="${theme.scrimColor}" stop-opacity="${theme.scrimMid}"/>
      <stop offset="100%" stop-color="${theme.scrimColor}" stop-opacity="${theme.scrimRight}"/>
    </linearGradient>
    <linearGradient id="h4-scrim-y-${theme.id}" x1="0" y1="0" x2="0" y2="360" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.scrimColor}" stop-opacity="0.28"/>
      <stop offset="58%" stop-color="${theme.scrimColor}" stop-opacity="0.10"/>
      <stop offset="100%" stop-color="${theme.scrimColor}" stop-opacity="${theme.scrimBot}"/>
    </linearGradient>
    <linearGradient id="h4-title-${theme.id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${theme.ink}"/>
      <stop offset="100%" stop-color="${theme.inkTitleEnd}"/>
    </linearGradient>
    <linearGradient id="h4-spec-${theme.id}" x1="120" y1="0" x2="840" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.gold}" stop-opacity="0"/>
      <stop offset="35%" stop-color="${theme.gold}" stop-opacity="0.85"/>
      <stop offset="70%" stop-color="${theme.terracotta}" stop-opacity="0.65"/>
      <stop offset="100%" stop-color="${theme.gold}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="h4-mono-${theme.id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${theme.gold}"/>
      <stop offset="100%" stop-color="${theme.terracotta}"/>
    </linearGradient>
  </defs>

  <style>
    @keyframes amberPulse {
      0% { transform: scale(1); opacity: 0.72; }
      75% { transform: scale(2.5); opacity: 0; }
      100% { transform: scale(2.5); opacity: 0; }
    }
    @keyframes spinCw {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    @keyframes spinCcw {
      from { transform: rotate(360deg); }
      to { transform: rotate(0deg); }
    }
    @keyframes lev1 {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-4.5px); }
    }
    @keyframes lev2 {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-2.5px); }
    }
    @keyframes lev3 {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(2.5px); }
    }
    @keyframes spineFlow {
      from { stroke-dashoffset: 48; }
      to { stroke-dashoffset: 0; }
    }
    .gold-beacon {
      transform-box: fill-box;
      transform-origin: center;
      animation: amberPulse 3s ease-out infinite;
    }
    .astro-cw {
      transform-origin: 758px 148px;
      animation: spinCw 56s linear infinite;
    }
    .astro-ccw {
      transform-origin: 758px 148px;
      animation: spinCcw 38s linear infinite;
    }
    .iso-lev-1 { animation: lev1 5s ease-in-out infinite; }
    .iso-lev-2 { animation: lev2 5s ease-in-out infinite 0.55s; }
    .iso-lev-3 { animation: lev3 5s ease-in-out infinite 1.1s; }
    .hero-spine {
      stroke-dasharray: 5 9;
      animation: spineFlow 2.6s linear infinite;
    }
    @media (prefers-reduced-motion: reduce) {
      .gold-beacon, .astro-cw, .astro-ccw, .iso-lev-1, .iso-lev-2, .iso-lev-3, .hero-spine { animation: none; }
    }
  </style>

  <g clip-path="url(#h4-clip-${theme.id})">
    <!-- Bespoke Architectural Fine-Art Photography Backdrop -->
    <rect x="0" y="0" width="960" height="360" fill="${theme.bgBot}"/>
    <image href="${coverDataUri}" x="0" y="0" width="960" height="360" preserveAspectRatio="xMidYMid slice"/>

    <!-- Cinematic Editorial Vignette Scrims -->
    <rect x="0" y="0" width="960" height="360" fill="url(#h4-scrim-x-${theme.id})"/>
    <rect x="0" y="0" width="960" height="360" fill="url(#h4-scrim-y-${theme.id})"/>

    <!-- Top Specular Metallic Edge -->
    <rect x="120" y="1" width="720" height="1.6" fill="url(#h4-spec-${theme.id})"/>

    <!-- Top Frosted Status Capsules -->
    <g transform="translate(36, 24)">
      <rect width="204" height="26" rx="13" fill="${theme.glassBg}" fill-opacity="${theme.glassOpacity}" stroke="${theme.border}" stroke-width="1"/>
      <circle cx="16" cy="13" r="3.6" fill="${theme.gold}" fill-opacity="0.4" class="gold-beacon"/>
      <circle cx="16" cy="13" r="3" fill="${theme.gold}"/>
      <text x="29" y="16.5" font-family="${FONT_MONO}" font-size="9.6" font-weight="700" letter-spacing="1.4" fill="${theme.ink}">VIETNAM · UTC+07</text>
    </g>

    <g transform="translate(724, 24)">
      <rect width="200" height="26" rx="13" fill="${theme.glassBg}" fill-opacity="${theme.glassOpacity}" stroke="${theme.border}" stroke-width="1"/>
      <circle cx="16" cy="13" r="2.6" fill="${theme.sage}"/>
      <text x="28" y="16.5" font-family="${FONT_MONO}" font-size="9.4" font-weight="600" letter-spacing="0.8" fill="${theme.inkSecondary}">LIVE SYNC · ${escapeXml(syncedDate)}</text>
    </g>

    <!-- Editorial Identity Lockup -->
    <g transform="translate(38, 76)">
      <!-- Custom Brushed-Gold Monogram Badge -->
      <rect width="42" height="42" rx="10" fill="${theme.glassBg}" fill-opacity="0.88" stroke="${theme.borderBright}" stroke-width="1.1"/>
      <path d="M 11 30 L 11 12 L 21 22 L 31 12 L 31 30" stroke="url(#h4-mono-${theme.id})" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <circle cx="21" cy="28" r="1.7" fill="${theme.gold}"/>

      <text x="56" y="17" font-family="${FONT_MONO}" font-size="10.8" font-weight="700" letter-spacing="1.8" fill="${theme.gold}">SOFTWARE ENGINEER  /  @${escapeXml(identity.handle.toUpperCase())}</text>
      <text x="56" y="36" font-family="${FONT_SERIF}" font-size="14.5" font-style="italic" fill="${theme.inkSecondary}">Full-Stack Systems, Cross-Platform Flutter / .NET &amp; Applied AI</text>
    </g>

    <!-- Commanding Display Name -->
    <text x="38" y="176" font-family="${FONT_SANS}" font-size="45" font-weight="800" letter-spacing="-1.3" fill="url(#h4-title-${theme.id})">${escapeXml(identity.name)}</text>

    <!-- Concise Grounded Engineering Statement (2 balanced lines clear of orbital sculpture) -->
    <text x="40" y="206" font-family="${FONT_SANS}" font-size="13.8" font-weight="400" fill="${theme.inkSecondary}">Crafting clean full-stack architectures, tactile interfaces,</text>
    <text x="40" y="226" font-family="${FONT_SANS}" font-size="13.8" font-weight="400" fill="${theme.inkSecondary}">and automated engineering workflows in Vietnam.</text>

    <!-- Right Kinetic Centerpiece: Horological Gold Orbital Ring & 3D Isometric Stack -->
    <g>
      <g class="astro-cw">
        <circle cx="${ox}" cy="${oy}" r="80" stroke="${theme.border}" stroke-width="1" stroke-dasharray="5 5"/>
        ${ticks}
      </g>
      <g class="astro-ccw">
        <path d="${describeArc(ox, oy, 68, -0.75, 0.95)}" stroke="${theme.gold}" stroke-width="1.4" stroke-opacity="0.72" stroke-linecap="round" fill="none"/>
        <path d="${describeArc(ox, oy, 68, 2.35, 4.05)}" stroke="${theme.terracotta}" stroke-width="1.4" stroke-opacity="0.65" stroke-linecap="round" fill="none"/>
        <circle cx="${polar(ox, oy, 68, 0.95).x.toFixed(1)}" cy="${polar(ox, oy, 68, 0.95).y.toFixed(1)}" r="2.8" fill="${theme.gold}"/>
        <circle cx="${polar(ox, oy, 68, 4.05).x.toFixed(1)}" cy="${polar(ox, oy, 68, 4.05).y.toFixed(1)}" r="2.8" fill="${theme.sage}"/>
      </g>

      <!-- Animated Vertical Signal Spine -->
      <line x1="${ox}" y1="90" x2="${ox}" y2="206" stroke="${theme.border}" stroke-width="1.2"/>
      <line x1="${ox}" y1="90" x2="${ox}" y2="206" stroke="${theme.gold}" stroke-width="1.6" class="hero-spine"/>

      <!-- 3 Levitating Isometric Obsidian/Gold Layers -->
      ${isoPlane(182, "CLOUD", theme.sage, "iso-lev-3")}
      ${isoPlane(148, "CORE / AI", theme.terracotta, "iso-lev-2")}
      ${isoPlane(114, "CLIENTS", theme.gold, "iso-lev-1")}
    </g>

    <!-- Bottom Frosted Glass Telemetry Dock -->
    <rect x="32" y="256" width="896" height="78" rx="14" fill="${theme.glassBg}" fill-opacity="${theme.glassOpacity}" stroke="${theme.border}" stroke-width="1"/>
    <rect x="52" y="256.5" width="120" height="1.2" fill="url(#h4-spec-${theme.id})"/>
    ${stripMarkup}
  </g>

  <!-- Crisp Machined Outer Bezel -->
  <rect x="1" y="1" width="958" height="358" rx="20" stroke="${theme.borderBright}" stroke-width="1"/>
</svg>
`;
}

function renderActionButtonSvg(spec, theme) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${spec.width}" height="40" viewBox="0 0 ${spec.width} 40" fill="none" role="img" aria-label="${escapeXml(spec.label)}">
  <defs>
    <linearGradient id="b4-bg-${spec.id}-${theme.id}" x1="0" y1="0" x2="0" y2="40" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.cardBg}"/>
      <stop offset="100%" stop-color="${theme.cardBgAlt}"/>
    </linearGradient>
  </defs>
  <rect x="0.75" y="0.75" width="${spec.width - 1.5}" height="38.5" rx="10" fill="url(#b4-bg-${spec.id}-${theme.id})" stroke="${theme.border}" stroke-width="1"/>
  <rect x="16" y="0.75" width="${spec.width - 32}" height="1.2" fill="${spec.accent}" fill-opacity="0.55"/>
  <g transform="translate(14, 12)">
    ${spec.icon(spec.accent)}
  </g>
  <text x="38" y="24" font-family="${FONT_SANS}" font-size="12.2" font-weight="600" fill="${theme.ink}">${escapeXml(spec.title)}</text>
  <text x="${spec.width - 14}" y="23.5" text-anchor="end" font-family="${FONT_MONO}" font-size="9.8" fill="${theme.inkMuted}">${escapeXml(spec.sub)}</text>
</svg>
`;
}

function renderStudioSvg(config, data, theme, syncedDate) {
  const dailyAvg = (data.annualContributions / 365).toFixed(1);

  // Top Panel: 12-Month Warm Gold Cadence Spline
  const velocity = data.monthlyVelocity;
  const maxVal = Math.max(...velocity.map((m) => m.value), 20);
  const niceMax = Math.ceil(maxVal / 50) * 50;
  const peakMonth = velocity.reduce(
    (best, cur) => (cur.value > best.value ? cur : best),
    velocity[0],
  );

  const cLeft = 72;
  const cRight = 906;
  const cTop = 94;
  const cBot = 196;
  const cW = cRight - cLeft;
  const cH = cBot - cTop;

  const pts = velocity.map((m, i) => ({
    x: cLeft + (velocity.length > 1 ? (i / (velocity.length - 1)) * cW : cW / 2),
    y: cBot - (m.value / niceMax) * cH,
    ...m,
  }));

  const peakPt =
    pts.find((p) => p.label === peakMonth.label && p.value === peakMonth.value) ??
    pts[0];
  const lastPt = pts[pts.length - 1];
  const { line: splineLine, area: splineArea } = buildMonotoneSpline(pts, cBot);

  const undertones = pts
    .map((p) => {
      const h = Math.max(3, cBot - p.y);
      const isPeak = p === peakPt;
      return `<rect x="${(p.x - 10).toFixed(1)}" y="${p.y.toFixed(1)}" width="20" height="${h.toFixed(1)}" rx="4" fill="${isPeak ? theme.gold : theme.borderBright}" fill-opacity="${isPeak ? "0.22" : "0.14"}"/>`;
    })
    .join("");

  const gridLines = [0, 0.5, 1]
    .map((r) => {
      const y = cBot - r * cH;
      const tick = Math.round(niceMax * r);
      return `
      <line x1="${cLeft}" y1="${y.toFixed(1)}" x2="${cRight}" y2="${y.toFixed(1)}" stroke="${theme.gridLine}" stroke-width="1" ${r > 0 ? 'stroke-dasharray="3 4"' : ""}/>
      <text x="${cLeft - 10}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-family="${FONT_MONO}" font-size="9.5" fill="${theme.inkMuted}">${tick}</text>`;
    })
    .join("");

  const monthLabels = pts
    .map((p) => {
      const isPeak = p === peakPt;
      return `<text x="${p.x.toFixed(1)}" y="216" text-anchor="middle" font-family="${FONT_MONO}" font-size="9.5" font-weight="${isPeak ? "700" : "400"}" fill="${isPeak ? theme.gold : theme.inkMuted}">${escapeXml(p.label)}</text>`;
    })
    .join("");

  // Bottom-Left Panel: Polyglot Language Bar + Clean Tactile Rows
  const langs = data.languages.slice(0, 5);
  const totalLang = langs.reduce((sum, l) => sum + l.count, 0) || 1;
  const maxLang = Math.max(...langs.map((l) => l.count), 1);

  const barW = 414;
  let barOffset = 0;
  const segs = langs
    .map((l, idx) => {
      const w =
        idx === langs.length - 1
          ? Math.max(4, barW - barOffset)
          : Math.max(4, Math.round((l.count / totalLang) * barW));
      const x = barOffset;
      barOffset += w;
      return `<rect x="${x}" y="0" width="${Math.max(2, w - 2.5)}" height="7" rx="3" fill="${l.color}"/>`;
    })
    .join("");

  const langRows = langs
    .map((l, idx) => {
      const y = 330 + idx * 26;
      const pct = ((l.count / totalLang) * 100).toFixed(1);
      const fillW = Math.max(8, Math.round((l.count / maxLang) * 150));
      return `
      <g transform="translate(52, ${y})">
        <circle cx="4" cy="0" r="3.8" fill="${l.color}"/>
        <text x="17" y="4" font-family="${FONT_SANS}" font-size="12.5" font-weight="600" fill="${theme.ink}">${escapeXml(l.name)}</text>
        <rect x="132" y="-3" width="150" height="5.5" rx="2.75" fill="${theme.trackBg}"/>
        <rect x="132" y="-3" width="${fillW}" height="5.5" rx="2.75" fill="${l.color}"/>
        <text x="348" y="4" text-anchor="end" font-family="${FONT_MONO}" font-size="11.2" font-weight="700" fill="${theme.ink}">${pct}%</text>
        <text x="414" y="4" text-anchor="end" font-family="${FONT_MONO}" font-size="10.5" fill="${theme.inkMuted}">${formatNumber(l.count)}</text>
      </g>`;
    })
    .join("");

  // Bottom-Right Panel: Live Activity Timeline
  const activities = (data.recentActivity ?? []).slice(0, 3);
  const timelineRows = activities
    .map((act, idx) => {
      const y = 310 + idx * 46;
      const color = LANGUAGE_COLORS.get(act.lang) ?? theme.gold;
      return `
      <g transform="translate(524, ${y})">
        <circle cx="6" cy="8" r="4.5" fill="${theme.cardBg}" stroke="${color}" stroke-width="2"/>
        <text x="24" y="9" font-family="${FONT_MONO}" font-size="12" font-weight="700" fill="${theme.ink}">${escapeXml(truncate(act.repo, 20))}</text>
        <rect x="306" y="-4" width="80" height="20" rx="6" fill="${theme.pillBg}" stroke="${theme.borderSubtle}" stroke-width="1"/>
        <text x="346" y="9.5" text-anchor="middle" font-family="${FONT_MONO}" font-size="9.2" font-weight="600" fill="${theme.gold}">${escapeXml(act.meta)}</text>
        <text x="24" y="27" font-family="${FONT_SANS}" font-size="11.5" fill="${theme.inkSecondary}">${escapeXml(truncate(act.detail, 42))}</text>
      </g>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="474" viewBox="0 0 960 474" fill="none" role="img" aria-label="Live Engineering Cadence and Activity Studio">
  <defs>
    <linearGradient id="st-bg-${theme.id}" x1="0" y1="0" x2="960" y2="474" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.bgTop}"/>
      <stop offset="100%" stop-color="${theme.bgBot}"/>
    </linearGradient>
    <linearGradient id="st-line-${theme.id}" x1="${cLeft}" y1="0" x2="${cRight}" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.terracotta}"/>
      <stop offset="52%" stop-color="${theme.gold}"/>
      <stop offset="100%" stop-color="${theme.sage}"/>
    </linearGradient>
    <linearGradient id="st-area-${theme.id}" x1="0" y1="${cTop}" x2="0" y2="${cBot}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.gold}" stop-opacity="0.26"/>
      <stop offset="100%" stop-color="${theme.gold}" stop-opacity="0.01"/>
    </linearGradient>
  </defs>

  <style>
    @keyframes dotRipple {
      0% { transform: scale(1); opacity: 0.72; }
      75% { transform: scale(2.4); opacity: 0; }
      100% { transform: scale(2.4); opacity: 0; }
    }
    @keyframes splinePulse {
      from { stroke-dashoffset: 320; }
      to { stroke-dashoffset: 0; }
    }
    @keyframes railFlow {
      from { stroke-dashoffset: 48; }
      to { stroke-dashoffset: 0; }
    }
    .st-live-ring {
      transform-box: fill-box;
      transform-origin: center;
      animation: dotRipple 2.8s ease-out infinite;
    }
    .st-peak-ring {
      transform-box: fill-box;
      transform-origin: center;
      animation: dotRipple 3.6s ease-out infinite 0.9s;
    }
    .st-spline-packet {
      stroke-dasharray: 28 292;
      animation: splinePulse 5.2s linear infinite;
    }
    .st-rail-flow {
      stroke-dasharray: 6 10;
      animation: railFlow 3s linear infinite;
    }
    @media (prefers-reduced-motion: reduce) {
      .st-live-ring, .st-peak-ring, .st-spline-packet, .st-rail-flow { animation: none; }
    }
  </style>

  <!-- Outer Frame -->
  <rect x="1" y="1" width="958" height="472" rx="18" fill="url(#st-bg-${theme.id})" stroke="${theme.border}" stroke-width="1"/>

  <!-- TOP BENTO PANEL: 12-Month Rhythm & Cadence -->
  <rect x="28" y="28" width="904" height="206" rx="14" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
  <rect x="52" y="28.5" width="54" height="2" rx="1" fill="${theme.gold}"/>
  <text x="52" y="57" font-family="${FONT_MONO}" font-size="11" font-weight="700" letter-spacing="1.5" fill="${theme.ink}">01 / ANNUAL RHYTHM &amp; VELOCITY</text>
  <text x="52" y="74" font-family="${FONT_SERIF}" font-size="12" font-style="italic" fill="${theme.inkMuted}">Trailing 12-month commit cadence across public &amp; private repositories</text>

  <rect x="656" y="44" width="112" height="22" rx="6" fill="${theme.pillBg}" stroke="${theme.borderSubtle}" stroke-width="1"/>
  <text x="712" y="58.5" text-anchor="middle" font-family="${FONT_MONO}" font-size="9.5" font-weight="600" fill="${theme.inkSecondary}">AVG ~${dailyAvg} / DAY</text>

  <rect x="778" y="44" width="130" height="22" rx="6" fill="${theme.pillBg}" stroke="${theme.borderSubtle}" stroke-width="1"/>
  <text x="843" y="58.5" text-anchor="middle" font-family="${FONT_MONO}" font-size="9.5" font-weight="700" fill="${theme.gold}">PEAK: ${escapeXml(peakMonth.label.toUpperCase())} (${peakMonth.value})</text>

  ${gridLines}
  ${undertones}
  <path d="${splineArea}" fill="url(#st-area-${theme.id})"/>
  <path d="${splineLine}" stroke="url(#st-line-${theme.id})" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <path d="${splineLine}" stroke="${theme.ink}" stroke-width="2.6" stroke-opacity="0.72" stroke-linecap="round" fill="none" class="st-spline-packet"/>

  <circle cx="${peakPt.x.toFixed(1)}" cy="${peakPt.y.toFixed(1)}" r="5" fill="${theme.gold}" fill-opacity="0.32" class="st-peak-ring"/>
  <circle cx="${peakPt.x.toFixed(1)}" cy="${peakPt.y.toFixed(1)}" r="4.2" fill="${theme.cardBg}" stroke="${theme.gold}" stroke-width="2.2"/>
  <circle cx="${lastPt.x.toFixed(1)}" cy="${lastPt.y.toFixed(1)}" r="4.8" fill="${theme.sage}" fill-opacity="0.35" class="st-live-ring"/>
  <circle cx="${lastPt.x.toFixed(1)}" cy="${lastPt.y.toFixed(1)}" r="3.6" fill="${theme.sage}"/>
  ${monthLabels}

  <!-- BOTTOM-LEFT BENTO PANEL: Language Craft -->
  <rect x="28" y="250" width="462" height="198" rx="14" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
  <rect x="52" y="250.5" width="48" height="2" rx="1" fill="${theme.terracotta}"/>
  <text x="52" y="278" font-family="${FONT_MONO}" font-size="10.5" font-weight="700" letter-spacing="1.4" fill="${theme.ink}">02 / LANGUAGE FOOTPRINT</text>
  <text x="466" y="278" text-anchor="end" font-family="${FONT_MONO}" font-size="9.2" fill="${theme.inkMuted}">PUBLIC + PRIVATE</text>

  <g transform="translate(52, 294)">
    ${segs}
  </g>
  ${langRows}

  <!-- BOTTOM-RIGHT BENTO PANEL: Live Activity Feed -->
  <rect x="506" y="250" width="426" height="198" rx="14" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
  <rect x="524" y="250.5" width="48" height="2" rx="1" fill="${theme.sage}"/>
  <text x="524" y="278" font-family="${FONT_MONO}" font-size="10.5" font-weight="700" letter-spacing="1.4" fill="${theme.ink}">03 / LIVE ACTIVITY LOG</text>
  <text x="910" y="278" text-anchor="end" font-family="${FONT_MONO}" font-size="9.2" fill="${theme.inkMuted}">SYNCED ${escapeXml(syncedDate)}</text>

  <!-- Architectural Timeline Rail with Flowing Gold Signal -->
  <line x1="530" y1="318" x2="530" y2="412" stroke="${theme.border}" stroke-width="1.2"/>
  <line x1="530" y1="318" x2="530" y2="412" stroke="${theme.gold}" stroke-width="1.6" stroke-opacity="0.8" class="st-rail-flow"/>
  ${timelineRows}
</svg>
`;
}

function renderArchitectureSvg(theme) {
  const node = (x, y, w, h, title, sub, color, iconSvg, leftPort, rightPort) => `
    <g transform="translate(${x}, ${y})">
      <rect width="${w}" height="${h}" rx="12" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
      <rect x="0.5" y="12" width="2.6" height="${h - 24}" rx="1.3" fill="${color}"/>
      <rect x="12" y="${Math.round((h - 28) / 2)}" width="28" height="28" rx="8" fill="${theme.pillBg}" stroke="${theme.borderSubtle}" stroke-width="1"/>
      <g transform="translate(18, ${Math.round((h - 16) / 2)})">${iconSvg(color)}</g>
      <text x="50" y="${Math.round(h / 2) - 2}" font-family="${FONT_SANS}" font-size="12.4" font-weight="700" fill="${theme.ink}">${escapeXml(title)}</text>
      <text x="50" y="${Math.round(h / 2) + 13}" font-family="${FONT_MONO}" font-size="9.1" fill="${theme.inkMuted}">${escapeXml(sub)}</text>
      ${leftPort ? `<circle cx="0" cy="${Math.round(h / 2)}" r="3.2" fill="${theme.cardBg}" stroke="${color}" stroke-width="1.6"/>` : ""}
      ${rightPort ? `<circle cx="${w}" cy="${Math.round(h / 2)}" r="3.2" fill="${theme.cardBg}" stroke="${color}" stroke-width="1.6"/>` : ""}
    </g>`;

  const iconMobile = (c) =>
    `<rect x="3" y="1" width="10" height="14" rx="2" stroke="${c}" stroke-width="1.4" fill="none"/><circle cx="8" cy="12" r="1" fill="${c}"/>`;
  const iconWeb = (c) =>
    `<circle cx="8" cy="8" r="6" stroke="${c}" stroke-width="1.4" fill="none"/><ellipse cx="8" cy="8" rx="2.8" ry="6" stroke="${c}" stroke-width="1.2" fill="none"/><line x1="2" y1="8" x2="14" y2="8" stroke="${c}" stroke-width="1.2"/>`;
  const iconApi = (c) =>
    `<path d="M 3 5 L 8 2 L 13 5 L 13 11 L 8 14 L 3 11 Z" stroke="${c}" stroke-width="1.4" fill="none"/><circle cx="8" cy="8" r="2" fill="${c}"/>`;
  const iconNode = (c) =>
    `<path d="M 4 4 L 8 8 L 4 12 M 9 12 L 13 12" stroke="${c}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  const iconAi = (c) =>
    `<path d="M 8 1 L 9.8 6.2 L 15 8 L 9.8 9.8 L 8 15 L 6.2 9.8 L 1 8 L 6.2 6.2 Z" stroke="${c}" stroke-width="1.3" fill="${c}" fill-opacity="0.22"/>`;
  const iconDb = (c) =>
    `<ellipse cx="8" cy="4" rx="5.5" ry="2.2" stroke="${c}" stroke-width="1.4" fill="none"/><path d="M 2.5 4 L 2.5 12 C 2.5 13.3 5 14.2 8 14.2 C 11 14.2 13.5 13.3 13.5 12 L 13.5 4" stroke="${c}" stroke-width="1.4" fill="none"/><path d="M 2.5 8 C 2.5 9.3 5 10.2 8 10.2 C 11 10.2 13.5 9.3 13.5 8" stroke="${c}" stroke-width="1.2" fill="none"/>`;
  const iconCloud = (c) =>
    `<path d="M 4.5 12.5 L 12 12.5 C 13.7 12.5 14.8 11.4 14.8 9.9 C 14.8 8.5 13.8 7.5 12.4 7.4 C 12 5 10 3.5 7.8 3.5 C 5.5 3.5 3.8 5.2 3.5 7.5 C 2.2 7.8 1.2 8.9 1.2 10.2 C 1.2 11.5 2.5 12.5 4.5 12.5 Z" stroke="${c}" stroke-width="1.4" fill="none"/>`;
  const iconCi = (c) =>
    `<circle cx="4" cy="4" r="2.2" stroke="${c}" stroke-width="1.4" fill="none"/><circle cx="12" cy="12" r="2.2" stroke="${c}" stroke-width="1.4" fill="none"/><path d="M 4 6.2 L 4 10 C 4 11.2 5 12 6.5 12 L 9.8 12" stroke="${c}" stroke-width="1.4" fill="none"/>`;

  const trace = (d, color, cls) => `
    <path d="${d}" stroke="${theme.border}" stroke-width="1.3" fill="none"/>
    <path d="${d}" stroke="${color}" stroke-width="1.75" stroke-linecap="round" fill="none" class="${cls}"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="354" viewBox="0 0 960 354" fill="none" role="img" aria-label="Systems Architecture and Live Signal Topology">
  <defs>
    <linearGradient id="a4-bg-${theme.id}" x1="0" y1="0" x2="960" y2="354" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.bgTop}"/>
      <stop offset="100%" stop-color="${theme.bgBot}"/>
    </linearGradient>
    <pattern id="a4-dots-${theme.id}" width="22" height="22" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="0.85" fill="${theme.inkMuted}" fill-opacity="0.14"/>
    </pattern>
  </defs>

  <style>
    @keyframes a4FlowFast {
      from { stroke-dashoffset: 64; }
      to { stroke-dashoffset: 0; }
    }
    @keyframes a4FlowMed {
      from { stroke-dashoffset: 72; }
      to { stroke-dashoffset: 0; }
    }
    @keyframes a4FlowRev {
      from { stroke-dashoffset: 0; }
      to { stroke-dashoffset: 64; }
    }
    .a4-fast {
      stroke-dasharray: 7 11;
      animation: a4FlowFast 2.2s linear infinite;
    }
    .a4-med {
      stroke-dasharray: 5 11;
      animation: a4FlowMed 3.0s linear infinite;
    }
    .a4-bus {
      stroke-dasharray: 6 10;
      animation: a4FlowFast 2.8s linear infinite;
    }
    @media (prefers-reduced-motion: reduce) {
      .a4-fast, .a4-med, .a4-bus { animation: none; }
    }
  </style>

  <!-- Outer Frame -->
  <rect x="1" y="1" width="958" height="352" rx="18" fill="url(#a4-bg-${theme.id})"/>
  <rect x="1" y="1" width="958" height="352" rx="18" fill="url(#a4-dots-${theme.id})" stroke="${theme.border}" stroke-width="1"/>

  <!-- Section Header -->
  <rect x="28" y="24" width="8" height="8" rx="2" fill="${theme.terracotta}"/>
  <text x="44" y="32" font-family="${FONT_MONO}" font-size="11" font-weight="700" letter-spacing="1.6" fill="${theme.ink}">04 / SYSTEMS ARCHITECTURE &amp; TECHNOLOGY TOPOLOGY</text>
  <text x="932" y="32" text-anchor="end" font-family="${FONT_MONO}" font-size="9.8" letter-spacing="0.8" fill="${theme.inkMuted}">END-TO-END PRODUCTION STACK</text>

  <!-- Tier Zone Frames -->
  <rect x="28" y="52" width="238" height="236" rx="14" fill="${theme.cardBgAlt}" fill-opacity="0.72" stroke="${theme.borderSubtle}" stroke-width="1" stroke-dasharray="4 4"/>
  <text x="44" y="72" font-family="${FONT_MONO}" font-size="9.1" font-weight="700" letter-spacing="1.2" fill="${theme.gold}">TIER 01 // CLIENTS &amp; EDGE</text>

  <rect x="348" y="52" width="264" height="236" rx="14" fill="${theme.cardBgAlt}" fill-opacity="0.72" stroke="${theme.borderSubtle}" stroke-width="1" stroke-dasharray="4 4"/>
  <text x="364" y="72" font-family="${FONT_MONO}" font-size="9.1" font-weight="700" letter-spacing="1.2" fill="${theme.terracotta}">TIER 02 // SERVICES &amp; AI CORE</text>

  <rect x="694" y="52" width="238" height="236" rx="14" fill="${theme.cardBgAlt}" fill-opacity="0.72" stroke="${theme.borderSubtle}" stroke-width="1" stroke-dasharray="4 4"/>
  <text x="710" y="72" font-family="${FONT_MONO}" font-size="9.1" font-weight="700" letter-spacing="1.2" fill="${theme.sage}">TIER 03 // DATA &amp; CLOUD</text>

  <!-- Animated Curved Bezier Traces: Tier 01 -> Tier 02 -->
  ${trace("M 252 128 C 300 128, 314 114, 362 114", theme.gold, "a4-fast")}
  ${trace("M 252 128 C 304 128, 314 178, 362 178", theme.terracotta, "a4-med")}
  ${trace("M 252 222 C 300 222, 314 178, 362 178", theme.gold, "a4-fast")}
  ${trace("M 252 222 C 300 222, 314 242, 362 242", "#648DC4", "a4-med")}

  <!-- Protocol Callout T1 -> T2 -->
  <rect x="275" y="164" width="66" height="19" rx="6" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
  <text x="308" y="176.5" text-anchor="middle" font-family="${FONT_MONO}" font-size="8.2" font-weight="700" fill="${theme.gold}">REST/GQL</text>

  <!-- Animated Curved Bezier Traces: Tier 02 -> Tier 03 -->
  ${trace("M 598 114 C 646 114, 658 114, 708 114", theme.sage, "a4-fast")}
  ${trace("M 598 178 C 646 178, 658 178, 708 178", theme.gold, "a4-fast")}
  ${trace("M 598 242 C 646 242, 658 114, 708 114", "#648DC4", "a4-med")}
  ${trace("M 598 242 C 646 242, 658 242, 708 242", theme.terracotta, "a4-med")}

  <!-- Protocol Callout T2 -> T3 -->
  <rect x="619" y="164" width="66" height="19" rx="6" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
  <text x="652" y="176.5" text-anchor="middle" font-family="${FONT_MONO}" font-size="8.2" font-weight="700" fill="${theme.sage}">SQL/OCI</text>

  <!-- TIER 01 NODES -->
  ${node(42, 94, 210, 68, "Flutter · Dart", "iOS · Android · Cross-Platform", "#3EB5A3", iconMobile, false, true)}
  ${node(42, 188, 210, 68, "React · TypeScript", "Modern Web UI · JS / TS", theme.gold, iconWeb, false, true)}

  <!-- TIER 02 NODES -->
  ${node(362, 86, 236, 56, "C# · .NET Core", "Clean Architecture · APIs", "#5DB075", iconApi, true, true)}
  ${node(362, 150, 236, 56, "Node.js · Java · C++", "Runtime · Systems · Tooling", theme.terracotta, iconNode, true, true)}
  ${node(362, 214, 236, 56, "Python · RAG Engine", "Applied AI · Retrieval Pipelines", "#648DC4", iconAi, true, true)}

  <!-- TIER 03 NODES -->
  ${node(708, 86, 210, 56, "PostgreSQL · MySQL", "Relational Modeling · Indexing", "#648DC4", iconDb, true, false)}
  ${node(708, 150, 210, 56, "Docker · Multi-Cloud", "AWS · Azure · Google Cloud", theme.sage, iconCloud, true, false)}
  ${node(708, 214, 210, 56, "GitHub Actions", "Automated CI/CD · Telemetry", theme.gold, iconCi, true, false)}

  <!-- Bottom Live Bus Line -->
  <line x1="28" y1="308" x2="932" y2="308" stroke="${theme.borderSubtle}" stroke-width="1"/>
  <line x1="28" y1="308" x2="932" y2="308" stroke="${theme.gold}" stroke-width="1.2" stroke-opacity="0.45" class="a4-bus"/>
  <text x="28" y="331" font-family="${FONT_MONO}" font-size="9.4" font-weight="600" letter-spacing="0.8" fill="${theme.inkMuted}">CORE LANGUAGES: DART · C# · PYTHON · TYPESCRIPT · JAVASCRIPT · JAVA · C++</text>
  <text x="932" y="331" text-anchor="end" font-family="${FONT_MONO}" font-size="9.4" font-weight="700" letter-spacing="1" fill="${theme.gold}">DESIGN → BUILD → OBSERVE → SHIP</text>
</svg>
`;
}

function renderGallerySvg(config, data, theme) {
  const langCountMap = new Map(
    (data.languages ?? []).map((l) => [l.name.toLowerCase(), l.count]),
  );
  const tracks = (data.featuredTracks ?? config.engineeringTracks)
    .slice(0, 4)
    .map((track) => {
      const liveCount = langCountMap.get(String(track.language).toLowerCase());
      if (
        liveCount &&
        track.visibility === "PRIVATE LAB" &&
        String(track.metric).includes("commits")
      ) {
        return { ...track, metric: `${formatNumber(liveCount)}+ commits` };
      }
      return track;
    });

  const icons = [
    (c) =>
      `<rect x="3" y="1" width="10" height="14" rx="2" stroke="${c}" stroke-width="1.4" fill="none"/><circle cx="8" cy="12" r="1" fill="${c}"/>`,
    (c) =>
      `<path d="M 3 5 L 8 2 L 13 5 L 13 11 L 8 14 L 3 11 Z" stroke="${c}" stroke-width="1.4" fill="none"/><circle cx="8" cy="8" r="2" fill="${c}"/>`,
    (c) =>
      `<path d="M 8 1 L 9.8 6.2 L 15 8 L 9.8 9.8 L 8 15 L 6.2 9.8 L 1 8 L 6.2 6.2 Z" stroke="${c}" stroke-width="1.3" fill="${c}" fill-opacity="0.22"/>`,
    (c) =>
      `<path d="M 3.5 4.5 L 7.5 8 L 3.5 11.5 M 8.5 11.5 L 12.5 11.5" stroke="${c}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
  ];

  const cards = tracks
    .map((item, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 28 + col * 460;
      const y = 62 + row * 118;
      const lines = wrapText(item.summary, 54, 2);
      const color = LANGUAGE_COLORS.get(item.language) ?? theme.gold;
      const repoX = Math.round(58 + Math.max(30, item.language.length * 6.5 + 10));

      const badgeColor =
        item.visibility === "OPEN SOURCE" || item.visibility === "PUBLIC REPO"
          ? theme.sage
          : item.visibility === "COLLAB"
            ? theme.gold
            : theme.inkSecondary;

      return `
      <g transform="translate(${x}, ${y})">
        <rect width="444" height="104" rx="14" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
        <rect x="20" y="0.5" width="44" height="1.8" rx="0.9" fill="${color}"/>

        <!-- Tactile Domain Icon Tile -->
        <rect x="16" y="16" width="28" height="28" rx="8" fill="${theme.pillBg}" stroke="${theme.borderSubtle}" stroke-width="1"/>
        <g transform="translate(22, 22)">${icons[idx % icons.length](color)}</g>

        <text x="54" y="31" font-family="${FONT_SANS}" font-size="13.8" font-weight="700" fill="${theme.ink}">${escapeXml(truncate(item.name, 29))}</text>
        <rect x="336" y="16" width="92" height="20" rx="6" fill="${theme.pillBg}" stroke="${theme.borderSubtle}" stroke-width="1"/>
        <text x="382" y="29.5" text-anchor="middle" font-family="${FONT_MONO}" font-size="8.6" font-weight="700" letter-spacing="0.6" fill="${badgeColor}">${escapeXml(item.visibility)}</text>

        <text x="54" y="52" font-family="${FONT_SANS}" font-size="11.4" fill="${theme.inkSecondary}">${escapeXml(lines[0] ?? "")}</text>
        <text x="54" y="68" font-family="${FONT_SANS}" font-size="11.4" fill="${theme.inkSecondary}">${escapeXml(lines[1] ?? "")}</text>

        <circle cx="58" cy="87" r="3.4" fill="${color}"/>
        <text x="67" y="90.5" font-family="${FONT_MONO}" font-size="10" font-weight="700" fill="${theme.ink}">${escapeXml(item.language)}</text>
        <text x="${repoX + 12}" y="90.5" font-family="${FONT_MONO}" font-size="10" fill="${theme.inkMuted}">· ${escapeXml(truncate(item.repo, 22))}</text>
        <text x="426" y="90.5" text-anchor="end" font-family="${FONT_MONO}" font-size="10" font-weight="700" fill="${theme.gold}">${escapeXml(item.metric)}</text>
      </g>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="302" viewBox="0 0 960 302" fill="none" role="img" aria-label="Selected Work and Engineering Tracks">
  <defs>
    <linearGradient id="g4-bg-${theme.id}" x1="0" y1="0" x2="960" y2="302" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.bgTop}"/>
      <stop offset="100%" stop-color="${theme.bgBot}"/>
    </linearGradient>
  </defs>

  <style>
    @keyframes g4LinkFlow {
      from { stroke-dashoffset: 40; }
      to { stroke-dashoffset: 0; }
    }
    .g4-link {
      stroke-dasharray: 4 7;
      animation: g4LinkFlow 2.6s linear infinite;
    }
    @media (prefers-reduced-motion: reduce) {
      .g4-link { animation: none; }
    }
  </style>

  <rect x="1" y="1" width="958" height="300" rx="18" fill="url(#g4-bg-${theme.id})" stroke="${theme.border}" stroke-width="1"/>

  <rect x="28" y="25" width="8" height="8" rx="2" fill="${theme.gold}"/>
  <text x="44" y="33" font-family="${FONT_MONO}" font-size="11" font-weight="700" letter-spacing="1.6" fill="${theme.ink}">05 / SELECTED WORK &amp; ENGINEERING TRACKS</text>
  <text x="932" y="33" text-anchor="end" font-family="${FONT_MONO}" font-size="9.8" letter-spacing="0.8" fill="${theme.inkMuted}">PINNED REPOSITORIES  ·  PRIVATE ENGINEERING LABS</text>

  <!-- Subtle Animated Connector Bridge Between Cards -->
  <line x1="472" y1="114" x2="488" y2="114" stroke="${theme.gold}" stroke-width="1.3" stroke-opacity="0.6" class="g4-link"/>
  <line x1="472" y1="232" x2="488" y2="232" stroke="${theme.terracotta}" stroke-width="1.3" stroke-opacity="0.6" class="g4-link"/>
  <line x1="480" y1="114" x2="480" y2="232" stroke="${theme.border}" stroke-width="1" stroke-dasharray="3 4"/>

  ${cards}
</svg>
`;
}

function renderContribHeaderSvg(theme) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="44" viewBox="0 0 960 44" fill="none" role="img" aria-label="3D Contribution Skyline Header">
  <rect x="1" y="1" width="958" height="42" rx="12" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
  <rect x="20" y="18" width="8" height="8" rx="2" fill="${theme.terracotta}"/>
  <text x="36" y="26" font-family="${FONT_MONO}" font-size="11" font-weight="700" letter-spacing="1.6" fill="${theme.ink}">06 / 3D CONTRIBUTION SKYLINE</text>
  <text x="940" y="26" text-anchor="end" font-family="${FONT_MONO}" font-size="9.8" letter-spacing="0.8" fill="${theme.inkMuted}">AUTOMATED DAILY RENDER · ADAPTIVE THEME</text>
</svg>
`;
}

function renderFooterSvg(config, theme, syncedDate) {
  const { identity } = config;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="66" viewBox="0 0 960 66" fill="none" role="img" aria-label="Profile Closing Signature">
  <defs>
    <linearGradient id="f4-wave-${theme.id}" x1="470" y1="0" x2="730" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.gold}" stop-opacity="0"/>
      <stop offset="48%" stop-color="${theme.gold}" stop-opacity="0.9"/>
      <stop offset="78%" stop-color="${theme.terracotta}" stop-opacity="0.8"/>
      <stop offset="100%" stop-color="${theme.terracotta}" stop-opacity="0"/>
    </linearGradient>
  </defs>

  <style>
    @keyframes f4Shift {
      from { stroke-dashoffset: 52; }
      to { stroke-dashoffset: 0; }
    }
    .f4-sig {
      stroke-dasharray: 8 8;
      animation: f4Shift 3s linear infinite;
    }
    @media (prefers-reduced-motion: reduce) {
      .f4-sig { animation: none; }
    }
  </style>

  <rect x="1" y="1" width="958" height="64" rx="14" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
  <circle cx="28" cy="27" r="3" fill="${theme.gold}"/>
  <text x="41" y="31" font-family="${FONT_MONO}" font-size="10.8" font-weight="700" letter-spacing="1.2" fill="${theme.ink}">${escapeXml(identity.name.toUpperCase())}  ·  @${escapeXml(identity.handle.toUpperCase())}</text>
  <text x="41" y="48" font-family="${FONT_SERIF}" font-size="11.5" font-style="italic" fill="${theme.inkMuted}">Built with Node.js, GitHub GraphQL API &amp; adaptive vector pipelines</text>

  <path d="M 480 33 L 544 33 L 556 20 L 568 46 L 580 24 L 592 39 L 604 33 L 728 33" stroke="url(#f4-wave-${theme.id})" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none" class="f4-sig"/>

  <text x="932" y="30" text-anchor="end" font-family="${FONT_MONO}" font-size="10.2" font-weight="700" fill="${theme.gold}">${escapeXml(identity.location.toUpperCase())} · ${escapeXml(identity.utcOffset)}</text>
  <text x="932" y="47" text-anchor="end" font-family="${FONT_MONO}" font-size="9.4" fill="${theme.inkMuted}">SYNCED ${escapeXml(syncedDate)}</text>
</svg>
`;
}

function getActionButtonSpecs(theme) {
  return [
    {
      id: "linkedin",
      label: "LinkedIn",
      title: "LinkedIn",
      sub: "Connect",
      width: 170,
      accent: theme.gold,
      icon: (c) =>
        `<rect x="1" y="1" width="14" height="14" rx="2.5" stroke="${c}" stroke-width="1.4" fill="none"/><circle cx="4.8" cy="4.8" r="1.1" fill="${c}"/><line x1="4.8" y1="7.2" x2="4.8" y2="11.8" stroke="${c}" stroke-width="1.5" stroke-linecap="round"/><path d="M 7.8 11.8 L 7.8 7.5 C 7.8 6.8 8.4 6.5 9.2 6.5 C 10.2 6.5 11.2 7.1 11.2 8.4 L 11.2 11.8" stroke="${c}" stroke-width="1.5" stroke-linecap="round" fill="none"/>`,
    },
    {
      id: "email",
      label: "Email",
      title: "Email",
      sub: "trungnamnguyen456",
      width: 222,
      accent: theme.sage,
      icon: (c) =>
        `<rect x="1" y="2.5" width="14" height="11" rx="2" stroke="${c}" stroke-width="1.4" fill="none"/><path d="M 2 4 L 8 8.5 L 14 4" stroke="${c}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
    },
    {
      id: "discord",
      label: "Discord",
      title: "Discord",
      sub: "Community",
      width: 180,
      accent: theme.terracotta,
      icon: (c) =>
        `<path d="M 3 4.2 C 5.8 2.8 10.2 2.8 13 4.2 L 14.4 11.2 C 12.6 12.6 10.8 13 9.8 13 L 9 11.6 M 3 4.2 L 1.6 11.2 C 3.4 12.6 5.2 13 6.2 13 L 7 11.6" stroke="${c}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="5.8" cy="8.4" r="1.1" fill="${c}"/><circle cx="10.2" cy="8.4" r="1.1" fill="${c}"/>`,
    },
    {
      id: "instagram",
      label: "Instagram",
      title: "Instagram",
      sub: "@apirl._s1xteen_",
      width: 220,
      accent: theme.stone,
      icon: (c) =>
        `<rect x="1.5" y="1.5" width="13" height="13" rx="3.5" stroke="${c}" stroke-width="1.4" fill="none"/><circle cx="8" cy="8" r="3" stroke="${c}" stroke-width="1.4" fill="none"/><circle cx="11.6" cy="4.4" r="0.9" fill="${c}"/>`,
    },
  ];
}

async function main() {
  const config = JSON.parse(await readFile(CONFIG_PATH, "utf8"));
  const token = process.env.PROFILE_STATS_TOKEN || process.env.GITHUB_TOKEN || "";
  const syncedDate = getSyncedDate(config.identity.timezone);

  const [darkCoverBuf, lightCoverBuf] = await Promise.all([
    readFile(path.join(ART_DIR, "cover-dark.jpg")),
    readFile(path.join(ART_DIR, "cover-light.jpg")),
  ]);
  const covers = {
    dark: `data:image/jpeg;base64,${darkCoverBuf.toString("base64")}`,
    light: `data:image/jpeg;base64,${lightCoverBuf.toString("base64")}`,
  };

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
        ...(await parseLocalSnapshot(config)),
      };
    }
  } else {
    telemetry = {
      source: "local-verified-snapshot",
      ...(await parseLocalSnapshot(config)),
    };
    console.log(
      `[profile] Generated from verified local snapshot (${telemetry.annualContributions} contributions).`,
    );
  }

  await mkdir(OUTPUT_DIR, { recursive: true });

  for (const theme of [THEMES.dark, THEMES.light]) {
    const buttonWrites = getActionButtonSpecs(theme).map((spec) =>
      writeFile(
        path.join(OUTPUT_DIR, `btn-${spec.id}-${theme.id}.svg`),
        renderActionButtonSvg(spec, theme),
        "utf8",
      ),
    );

    await Promise.all([
      writeFile(
        path.join(OUTPUT_DIR, `hero-${theme.id}.svg`),
        renderHeroSvg(config, telemetry, theme, syncedDate, covers[theme.id]),
        "utf8",
      ),
      writeFile(
        path.join(OUTPUT_DIR, `studio-${theme.id}.svg`),
        renderStudioSvg(config, telemetry, theme, syncedDate),
        "utf8",
      ),
      writeFile(
        path.join(OUTPUT_DIR, `architecture-${theme.id}.svg`),
        renderArchitectureSvg(theme),
        "utf8",
      ),
      writeFile(
        path.join(OUTPUT_DIR, `gallery-${theme.id}.svg`),
        renderGallerySvg(config, telemetry, theme),
        "utf8",
      ),
      writeFile(
        path.join(OUTPUT_DIR, `section-contrib-${theme.id}.svg`),
        renderContribHeaderSvg(theme),
        "utf8",
      ),
      writeFile(
        path.join(OUTPUT_DIR, `footer-${theme.id}.svg`),
        renderFooterSvg(config, theme, syncedDate),
        "utf8",
      ),
      ...buttonWrites,
    ]);
  }

  await writeFile(
    path.join(OUTPUT_DIR, "telemetry-snapshot.json"),
    `${JSON.stringify({ syncedDate, ...telemetry }, null, 2)}\n`,
    "utf8",
  );

  console.log(`[profile] Rendered 20 v4.6 Obsidian & Gold Kinetic SVGs into ${OUTPUT_DIR}`);
}

main().catch((error) => {
  console.error("[profile] Fatal error:", error);
  process.exit(1);
});
