#!/usr/bin/env node
/**
 * Deterministic GitHub Profile Telemetry & Adaptive SVG Engine
 * Zero external dependencies — runs natively on Node.js 20+.
 *
 * Data priority:
 *  1. Live GitHub GraphQL v4 + REST private lab collector (when PROFILE_STATS_TOKEN or GITHUB_TOKEN is set)
 *  2. Local verified baseline parsed from existing profile-3d-contrib SVGs + profile.config.json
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

const LANGUAGE_COLORS = new Map([
  ["Dart", "#00B4AB"],
  ["C#", "#178600"],
  ["Python", "#3572A5"],
  ["JavaScript", "#F1E05A"],
  ["TypeScript", "#3178C6"],
  ["Java", "#B07219"],
  ["C++", "#F34B7D"],
  ["C", "#555555"],
  ["Go", "#00ADD8"],
  ["Rust", "#DEA584"],
  ["Shell", "#89E051"],
  ["SQL", "#E38C00"],
  ["Kotlin", "#A97BFF"],
  ["Swift", "#F05138"],
  ["Other", "#6E7681"],
]);

const THEMES = {
  dark: {
    id: "dark",
    canvasBg: "#0D1117",
    canvasTop: "#131924",
    canvasBottom: "#0D1117",
    surface: "#151B23",
    surfaceAlt: "#0B1017",
    surfacePill: "#1B2330",
    border: "#263040",
    borderSubtle: "#1E2633",
    gridDot: "#8B949E",
    gridDotOpacity: "0.10",
    textPrimary: "#F0F6FC",
    textSecondary: "#9BA7B4",
    textMuted: "#7D8998",
    accent: "#38BDF8",
    accentSoft: "#0EA5E9",
    emerald: "#34D399",
    indigo: "#818CF8",
    amber: "#FBBF24",
    trackBg: "#1F2937",
    glowOpacity: "0.12",
    chartGrid: "#222C3A",
    syntaxKey: "#79C0FF",
    syntaxStr: "#A5D6FF",
    syntaxNum: "#34D399",
    syntaxKw: "#C084FC",
    syntaxPunct: "#6E7A88",
  },
  light: {
    id: "light",
    canvasBg: "#FFFFFF",
    canvasTop: "#FAFCFF",
    canvasBottom: "#F4F7FB",
    surface: "#FFFFFF",
    surfaceAlt: "#F6F8FA",
    surfacePill: "#EEF2F7",
    border: "#D0D7DE",
    borderSubtle: "#E2E8F0",
    gridDot: "#64748B",
    gridDotOpacity: "0.14",
    textPrimary: "#0F172A",
    textSecondary: "#475569",
    textMuted: "#64748B",
    accent: "#0369A1",
    accentSoft: "#075985",
    emerald: "#059669",
    indigo: "#4F46E5",
    amber: "#D97706",
    trackBg: "#E2E8F0",
    glowOpacity: "0.09",
    chartGrid: "#E2E8F0",
    syntaxKey: "#0369A1",
    syntaxStr: "#0F766E",
    syntaxNum: "#059669",
    syntaxKw: "#7C3AED",
    syntaxPunct: "#64748B",
  },
};

const FONT_SANS =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
const FONT_MONO =
  "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace";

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
      if (lines.length === maxLines - 1) {
        break;
      }
    }
  }

  if (lines.length < maxLines && current) {
    const remainingStart = lines.join(" ").length;
    const consumed = lines.reduce((acc, l) => acc + l.split(/\s+/).length, 0);
    const rest = words.slice(consumed).join(" ");
    lines.push(truncate(rest || current, maxChars));
  }

  return lines.slice(0, maxLines);
}

function formatNumber(n) {
  return new Intl.NumberFormat("en-US").format(Math.round(Number(n) || 0));
}

function formatTsNumber(n) {
  return formatNumber(n).replaceAll(",", "_");
}

function shortLangName(name) {
  const aliases = {
    JavaScript: "JS",
    TypeScript: "TS",
    "Objective-C": "ObjC",
  };
  return aliases[name] ?? name;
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
  if (points.length === 1) {
    const p = points[0];
    return {
      line: `M ${p.x.toFixed(1)} ${p.y.toFixed(1)}`,
      area: `M ${p.x.toFixed(1)} ${baselineY.toFixed(1)} L ${p.x.toFixed(1)} ${p.y.toFixed(1)} L ${p.x.toFixed(1)} ${baselineY.toFixed(1)} Z`,
    };
  }

  const n = points.length;
  const dx = [];
  const dy = [];
  const slopes = [];

  for (let i = 0; i < n - 1; i += 1) {
    const dxi = points[i + 1].x - points[i].x;
    const dyi = points[i + 1].y - points[i].y;
    dx.push(dxi);
    dy.push(dyi);
    slopes.push(dyi / (dxi || 1));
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
  const maxY = baselineY;
  const clampY = (y) => Math.max(minY, Math.min(maxY, y));

  let line = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i += 1) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const step = dx[i] / 3;
    const cp1x = p0.x + step;
    const cp1y = clampY(p0.y + tangents[i] * step);
    const cp2x = p1.x - step;
    const cp2y = clampY(p1.y - tangents[i + 1] * step);
    line += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }

  const first = points[0];
  const last = points[n - 1];
  const area = `${line} L ${last.x.toFixed(1)} ${baselineY.toFixed(1)} L ${first.x.toFixed(1)} ${baselineY.toFixed(1)} Z`;

  return { line, area };
}

async function parseLocal3DSnapshot(fallback) {
  const snapshot = structuredClone(fallback);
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
      const langChunk = svg.slice(s, e);
      const parsed = [];
      for (const m of langChunk.matchAll(/<title>([^<]+) (\d+)<\/title>/g)) {
        const name = m[1] === "other" ? "Other" : m[1];
        parsed.push({
          name,
          count: Number(m[2]),
          color: LANGUAGE_COLORS.get(name) ?? "#6E7681",
        });
      }
      if (parsed.length > 0) {
        snapshot.languages = parsed;
      }
    }
  } catch {
    // Keep config fallback snapshot
  }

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
        "User-Agent": "MingoUwU-telemetry-engine",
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
        repositories(ownerAffiliations: OWNER, first: 100, orderBy: { field: PUSHED_AT, direction: DESC }) {
          totalCount
          nodes {
            name
            nameWithOwner
            description
            isPrivate
            isFork
            stargazerCount
            url
            primaryLanguage {
              name
              color
            }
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
              url
              primaryLanguage {
                name
                color
              }
            }
          }
        }
        pullRequests(first: 1) {
          totalCount
        }
        contributionsCollection(from: $from, to: $to) {
          totalCommitContributions
          restrictedContributionsCount
          totalPullRequestContributions
          totalRepositoryContributions
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
              }
            }
          }
          commitContributionsByRepository(maxRepositories: 100) {
            contributions {
              totalCount
            }
            repository {
              name
              isPrivate
              primaryLanguage {
                name
                color
              }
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
      "User-Agent": "MingoUwU-telemetry-engine",
    },
    body: JSON.stringify({
      query,
      variables: {
        login: owner,
        from: from.toISOString(),
        to: to.toISOString(),
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`GitHub GraphQL error: ${response.status} ${response.statusText}`);
  }

  const payload = await response.json();
  if (payload.errors?.length) {
    throw new Error(`GraphQL errors: ${payload.errors.map((e) => e.message).join("; ")}`);
  }

  const user = payload.data?.user;
  if (!user) throw new Error(`GitHub user "${owner}" not found`);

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

  // Current streak (allow today = 0 if user hasn't committed yet today)
  let currentStreak = 0;
  for (let i = allDays.length - 1; i >= 0; i -= 1) {
    const count = allDays[i].contributionCount;
    if (count > 0) {
      currentStreak += 1;
    } else if (i === allDays.length - 1) {
      continue;
    } else {
      break;
    }
  }

  // Group into trailing 12 calendar months
  const monthNames = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const monthMap = new Map();
  for (const day of allDays) {
    const ym = day.date.slice(0, 7);
    monthMap.set(ym, (monthMap.get(ym) ?? 0) + day.contributionCount);
  }
  const sortedMonths = [...monthMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-12);

  const monthlyVelocity = sortedMonths.map(([ym, value]) => {
    const monthIndex = Math.max(0, Math.min(11, Number(ym.slice(5, 7)) - 1));
    return { label: monthNames[monthIndex], value };
  });

  // Aggregate languages from repository commit contributions + private lab boost
  const langTotals = new Map();
  const seenRepos = new Set();

  for (const entry of collection.commitContributionsByRepository ?? []) {
    const repoName = entry.repository?.name;
    const lang = entry.repository?.primaryLanguage?.name;
    const count = entry.contributions?.totalCount ?? 0;
    if (repoName) seenRepos.add(repoName.toLowerCase());
    if (!lang || lang === "HTML" || lang === "CSS") continue;
    langTotals.set(lang, (langTotals.get(lang) ?? 0) + count);
    if (entry.repository?.primaryLanguage?.color && !LANGUAGE_COLORS.has(lang)) {
      LANGUAGE_COLORS.set(lang, entry.repository.primaryLanguage.color);
    }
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
      color: LANGUAGE_COLORS.get(name) ?? "#6E7681",
    }))
    .sort((a, b) => b.count - a.count);

  const topLanguages = sortedLangs.slice(0, 5);
  const otherCount = sortedLangs.slice(5).reduce((sum, l) => sum + l.count, 0);
  if (otherCount > 0) {
    topLanguages.push({ name: "Other", count: otherCount, color: "#6E7681" });
  }

  const annualCommits =
    (collection.totalCommitContributions ?? 0) +
    (collection.restrictedContributionsCount ?? 0);

  // Merge pinned non-profile public repos with curated engineering tracks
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
      color:
        r.primaryLanguage?.color ??
        LANGUAGE_COLORS.get(r.primaryLanguage?.name) ??
        "#38BDF8",
      metric: r.stargazerCount > 0 ? `★ ${r.stargazerCount}` : "PINNED",
      summary: r.description,
    }));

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
    featuredTracks: [
      ...pinnedPublic,
      ...(config.engineeringTracks ?? []),
    ].slice(0, 4),
  };
}

function renderHeroSvg(config, data, theme, syncedDate) {
  const { identity } = config;
  const topStack = data.languages
    .filter((l) => l.name !== "Other")
    .slice(0, 4)
    .map((l) => `"${shortLangName(l.name)}"`)
    .join(", ");

  const taglineLines = wrapText(identity.tagline, 62, 2);
  const pills = [
    { label: "Full-Stack", w: 84 },
    { label: "Flutter / Dart", w: 104 },
    { label: "C# / .NET", w: 86 },
    { label: "Applied AI / RAG", w: 122 },
  ];

  let pillX = 36;
  const pillMarkup = pills
    .map((p) => {
      const x = pillX;
      pillX += p.w + 8;
      return `
      <g transform="translate(${x}, 226)">
        <rect width="${p.w}" height="26" rx="6" fill="${theme.surfacePill}" stroke="${theme.border}" stroke-width="1"/>
        <text x="${p.w / 2}" y="17" text-anchor="middle" font-family="${FONT_MONO}" font-size="10.5" font-weight="500" fill="${theme.textSecondary}">${escapeXml(p.label)}</text>
      </g>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="288" viewBox="0 0 960 288" fill="none" role="img" aria-label="${escapeXml(identity.name)} — ${escapeXml(identity.role)}">
  <defs>
    <linearGradient id="hero-bg-${theme.id}" x1="0" y1="0" x2="960" y2="288" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.canvasTop}"/>
      <stop offset="100%" stop-color="${theme.canvasBottom}"/>
    </linearGradient>
    <radialGradient id="hero-glow-${theme.id}" cx="82%" cy="18%" r="55%">
      <stop offset="0%" stop-color="${theme.accent}" stop-opacity="${theme.glowOpacity}"/>
      <stop offset="60%" stop-color="${theme.indigo}" stop-opacity="0.03"/>
      <stop offset="100%" stop-color="${theme.canvasBottom}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="hero-accent-${theme.id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${theme.accent}"/>
      <stop offset="100%" stop-color="${theme.indigo}"/>
    </linearGradient>
    <linearGradient id="hero-sweep-${theme.id}" x1="0" y1="0" x2="960" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.accent}" stop-opacity="0"/>
      <stop offset="35%" stop-color="${theme.accent}" stop-opacity="0.75"/>
      <stop offset="65%" stop-color="${theme.emerald}" stop-opacity="0.75"/>
      <stop offset="100%" stop-color="${theme.indigo}" stop-opacity="0"/>
    </linearGradient>
    <pattern id="hero-dots-${theme.id}" width="24" height="24" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1" fill="${theme.gridDot}" fill-opacity="${theme.gridDotOpacity}"/>
    </pattern>
    <clipPath id="hero-clip-${theme.id}">
      <rect x="1" y="1" width="958" height="286" rx="16"/>
    </clipPath>
  </defs>

  <style>
    @keyframes beaconPulse {
      0% { transform: scale(1); opacity: 0.7; }
      70% { transform: scale(2.4); opacity: 0; }
      100% { transform: scale(2.4); opacity: 0; }
    }
    @keyframes cursorBlink {
      0%, 49% { opacity: 1; }
      50%, 100% { opacity: 0; }
    }
    @keyframes traceFlow {
      from { stroke-dashoffset: 64; }
      to { stroke-dashoffset: 0; }
    }
    .beacon-ring {
      transform-box: fill-box;
      transform-origin: center;
      animation: beaconPulse 2.6s cubic-bezier(0.2, 0.8, 0.2, 1) infinite;
    }
    .term-cursor {
      animation: cursorBlink 1.15s steps(1) infinite;
    }
    .circuit-trace {
      stroke-dasharray: 6 10;
      animation: traceFlow 3.6s linear infinite;
    }
    @media (prefers-reduced-motion: reduce) {
      .beacon-ring, .term-cursor, .circuit-trace { animation: none; }
    }
  </style>

  <g clip-path="url(#hero-clip-${theme.id})">
    <!-- Architectural Surface -->
    <rect x="1" y="1" width="958" height="286" rx="16" fill="url(#hero-bg-${theme.id})"/>
    <rect x="1" y="1" width="958" height="286" fill="url(#hero-dots-${theme.id})"/>
    <rect x="1" y="1" width="958" height="286" fill="url(#hero-glow-${theme.id})"/>

    <!-- Subtle Architectural Traces -->
    <path d="M 548 52 L 548 286" stroke="${theme.borderSubtle}" stroke-width="1" stroke-dasharray="3 4"/>
    <path d="M 548 168 L 584 168" stroke="${theme.accent}" stroke-width="1.2" stroke-opacity="0.55" class="circuit-trace"/>
    <circle cx="548" cy="168" r="2.5" fill="${theme.accent}"/>

    <!-- Top Status Metadata Bar -->
    <circle cx="42" cy="31" r="4" fill="${theme.emerald}" fill-opacity="0.35" class="beacon-ring"/>
    <circle cx="42" cy="31" r="3.5" fill="${theme.emerald}"/>
    <text x="56" y="35" font-family="${FONT_MONO}" font-size="10.5" font-weight="600" letter-spacing="1.2" fill="${theme.textSecondary}">SYSTEM ONLINE  ·  ${escapeXml(identity.location.toUpperCase())} (${escapeXml(identity.utcOffset)})</text>

    <text x="924" y="35" text-anchor="end" font-family="${FONT_MONO}" font-size="10.5" letter-spacing="0.8" fill="${theme.textMuted}">TELEMETRY SYNCED  ·  ${escapeXml(syncedDate)}</text>
    <line x1="36" y1="52" x2="924" y2="52" stroke="${theme.borderSubtle}" stroke-width="1"/>

    <!-- Left Editorial Identity Block -->
    <g transform="translate(36, 70)">
      <!-- Custom Architectural Monogram Mark -->
      <rect width="38" height="38" rx="9" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1.2"/>
      <path d="M 10 27 L 10 11 L 19 20 L 28 11 L 28 27" stroke="url(#hero-accent-${theme.id})" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <circle cx="19" cy="25.5" r="1.8" fill="${theme.emerald}"/>

      <text x="50" y="15" font-family="${FONT_MONO}" font-size="11" font-weight="600" letter-spacing="1.4" fill="${theme.accent}">${escapeXml(identity.role.toUpperCase())}  ·  @${escapeXml(identity.handle.toUpperCase())}</text>
      <text x="50" y="33" font-family="${FONT_SANS}" font-size="12.5" font-weight="500" fill="${theme.textSecondary}">${escapeXml(identity.headline)}</text>
    </g>

    <!-- Display Name -->
    <text x="36" y="152" font-family="${FONT_SANS}" font-size="33" font-weight="700" letter-spacing="-0.6" fill="${theme.textPrimary}">${escapeXml(identity.name)}</text>

    <!-- Concise Engineering Thesis -->
    <text x="36" y="182" font-family="${FONT_SANS}" font-size="13.5" fill="${theme.textSecondary}">${escapeXml(taglineLines[0] ?? "")}</text>
    <text x="36" y="202" font-family="${FONT_SANS}" font-size="13.5" fill="${theme.textSecondary}">${escapeXml(taglineLines[1] ?? "")}</text>

    <!-- Capability Pills -->
    ${pillMarkup}

    <!-- Right Engineering Spec Terminal Panel -->
    <g transform="translate(584, 70)">
      <rect width="340" height="190" rx="12" fill="${theme.surfaceAlt}" stroke="${theme.border}" stroke-width="1"/>
      <!-- Window Header -->
      <circle cx="18" cy="17" r="3.5" fill="${theme.border}"/>
      <circle cx="30" cy="17" r="3.5" fill="${theme.border}"/>
      <circle cx="42" cy="17" r="3.5" fill="${theme.border}"/>
      <text x="56" y="21" font-family="${FONT_MONO}" font-size="10.5" fill="${theme.textMuted}">~/mingo/profile.ts</text>
      <rect x="282" y="8" width="44" height="18" rx="4" fill="${theme.surfacePill}" stroke="${theme.borderSubtle}" stroke-width="1"/>
      <text x="304" y="20" text-anchor="middle" font-family="${FONT_MONO}" font-size="9.5" font-weight="600" fill="${theme.accent}">LIVE</text>
      <line x1="0" y1="33" x2="340" y2="33" stroke="${theme.borderSubtle}" stroke-width="1"/>

      <!-- Code Spec Readout -->
      <text x="16" y="57" font-family="${FONT_MONO}" font-size="11.2">
        <tspan fill="${theme.syntaxKw}">export const</tspan><tspan fill="${theme.textPrimary}"> profile </tspan><tspan fill="${theme.syntaxPunct}">= {</tspan>
      </text>
      <text x="16" y="78" font-family="${FONT_MONO}" font-size="11.2">
        <tspan fill="${theme.syntaxKey}">  stack</tspan><tspan fill="${theme.syntaxPunct}">:  [</tspan><tspan fill="${theme.syntaxStr}">${escapeXml(topStack)}</tspan><tspan fill="${theme.syntaxPunct}">],</tspan>
      </text>
      <text x="16" y="99" font-family="${FONT_MONO}" font-size="11.2">
        <tspan fill="${theme.syntaxKey}">  output</tspan><tspan fill="${theme.syntaxPunct}">: </tspan><tspan fill="${theme.syntaxNum}">${formatTsNumber(data.annualContributions)}</tspan><tspan fill="${theme.textMuted}">, // 12m contribs</tspan>
      </text>
      <text x="16" y="120" font-family="${FONT_MONO}" font-size="11.2">
        <tspan fill="${theme.syntaxKey}">  active</tspan><tspan fill="${theme.syntaxPunct}">: </tspan><tspan fill="${theme.syntaxStr}">"${data.activeDays}d · ${data.longestStreak}d best"</tspan><tspan fill="${theme.syntaxPunct}">,</tspan>
      </text>
      <text x="16" y="141" font-family="${FONT_MONO}" font-size="11.2">
        <tspan fill="${theme.syntaxKey}">  repos</tspan><tspan fill="${theme.syntaxPunct}">:  </tspan><tspan fill="${theme.syntaxNum}">${data.totalRepositories}</tspan><tspan fill="${theme.textMuted}">, // public + private</tspan>
      </text>
      <text x="16" y="162" font-family="${FONT_MONO}" font-size="11.2">
        <tspan fill="${theme.syntaxKey}">  mode</tspan><tspan fill="${theme.syntaxPunct}">:   </tspan><tspan fill="${theme.emerald}">"building"</tspan>
      </text>
      <rect x="155" y="152" width="6.5" height="12" rx="1" fill="${theme.accent}" class="term-cursor"/>
      <text x="16" y="180" font-family="${FONT_MONO}" font-size="11.2" fill="${theme.syntaxPunct}">};</text>
    </g>

    <!-- Bottom Precision Accent Hairline -->
    <rect x="1" y="285" width="958" height="2" fill="url(#hero-sweep-${theme.id})"/>
  </g>

  <!-- Crisp Outer Frame -->
  <rect x="1" y="1" width="958" height="286" rx="16" stroke="${theme.border}" stroke-width="1"/>
</svg>
`;
}

function renderTelemetrySvg(config, data, theme) {
  const dailyAvg = (data.annualContributions / 365).toFixed(1);
  const activePct = Math.round((data.activeDays / 365) * 100);

  const kpis = [
    {
      label: "CONTRIBUTIONS (12M)",
      value: formatNumber(data.annualContributions),
      sub: `~${dailyAvg} / day · peak ${data.bestDay}`,
      accent: theme.accent,
    },
    {
      label: "TOTAL COMMITS",
      value: formatNumber(data.totalCommits),
      sub: `${data.pullRequests} PRs · ${data.totalRepositories} repositories`,
      accent: theme.emerald,
    },
    {
      label: "ACTIVE CADENCE",
      value: `${data.activeDays}d`,
      sub: `${activePct}% of calendar year`,
      accent: theme.indigo,
    },
    {
      label: "LONGEST STREAK",
      value: `${data.longestStreak}d`,
      sub: `current streak · ${data.currentStreak}d`,
      accent: theme.amber,
    },
  ];

  const kpiCards = kpis
    .map((kpi, idx) => {
      const x = 32 + idx * 228;
      return `
      <g transform="translate(${x}, 54)">
        <rect width="212" height="84" rx="12" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
        <rect x="16" y="0.5" width="32" height="2.5" rx="1.25" fill="${kpi.accent}"/>
        <text x="16" y="24" font-family="${FONT_MONO}" font-size="9.5" font-weight="600" letter-spacing="0.9" fill="${theme.textMuted}">${escapeXml(kpi.label)}</text>
        <text x="16" y="55" font-family="${FONT_SANS}" font-size="26" font-weight="700" letter-spacing="-0.6" fill="${theme.textPrimary}">${escapeXml(kpi.value)}</text>
        <text x="16" y="73" font-family="${FONT_MONO}" font-size="10.2" fill="${theme.textSecondary}">${escapeXml(kpi.sub)}</text>
      </g>`;
    })
    .join("");

  // Contribution Velocity 12-Month Spline Chart
  const velocity = data.monthlyVelocity;
  const maxVal = Math.max(...velocity.map((m) => m.value), 10);
  const niceMax = Math.ceil(maxVal / 25) * 25;
  const peakMonth = velocity.reduce(
    (best, cur) => (cur.value > best.value ? cur : best),
    velocity[0],
  );

  const chartLeft = 68;
  const chartRight = 516;
  const chartTop = 204;
  const chartBottom = 328;
  const chartW = chartRight - chartLeft;
  const chartH = chartBottom - chartTop;

  const points = velocity.map((m, i) => {
    const x =
      chartLeft +
      (velocity.length > 1 ? (i / (velocity.length - 1)) * chartW : chartW / 2);
    const y = chartBottom - (m.value / niceMax) * chartH;
    return { x, y, ...m };
  });

  const { line: splineLine, area: splineArea } = buildMonotoneSpline(
    points,
    chartBottom,
  );

  const gridLevels = [0, 0.5, 1];
  const chartGridMarkup = gridLevels
    .map((ratio) => {
      const y = chartBottom - ratio * chartH;
      const tick = Math.round(niceMax * ratio);
      return `
      <line x1="${chartLeft}" y1="${y.toFixed(1)}" x2="${chartRight}" y2="${y.toFixed(1)}" stroke="${theme.chartGrid}" stroke-width="1" ${ratio > 0 ? 'stroke-dasharray="3 4"' : ""}/>
      <text x="${chartLeft - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-family="${FONT_MONO}" font-size="9.5" fill="${theme.textMuted}">${tick}</text>`;
    })
    .join("");

  const peakPt =
    points.find(
      (p) => p.label === peakMonth.label && p.value === peakMonth.value,
    ) ?? points[0];
  const lastPt = points[points.length - 1];

  const monthLabelsMarkup = points
    .map((p) => {
      const isPeak = p === peakPt;
      return `<text x="${p.x.toFixed(1)}" y="348" text-anchor="middle" font-family="${FONT_MONO}" font-size="9.5" fill="${isPeak ? theme.accent : theme.textMuted}" font-weight="${isPeak ? "700" : "400"}">${escapeXml(p.label)}</text>`;
    })
    .join("");

  // Language Distribution
  const langs = data.languages.slice(0, 6);
  const totalLang = langs.reduce((sum, l) => sum + l.count, 0) || 1;
  const maxLang = Math.max(...langs.map((l) => l.count), 1);

  const barTotalW = 330;
  let barOffset = 0;
  const stackedSegments = langs
    .map((l, idx) => {
      const share = l.count / totalLang;
      const w =
        idx === langs.length - 1
          ? Math.max(4, barTotalW - barOffset)
          : Math.max(4, Math.round(share * barTotalW));
      const x = barOffset;
      barOffset += w;
      return `<rect x="${x}" y="0" width="${Math.max(2, w - 1.5)}" height="9" fill="${l.color}"/>`;
    })
    .join("");

  const langRows = langs
    .map((l, idx) => {
      const y = 224 + idx * 23;
      const pct = ((l.count / totalLang) * 100).toFixed(1);
      const microW = Math.max(6, Math.round((l.count / maxLang) * 104));
      return `
      <g transform="translate(578, ${y})">
        <circle cx="5" cy="0" r="4" fill="${l.color}"/>
        <text x="17" y="4" font-family="${FONT_SANS}" font-size="12" font-weight="500" fill="${theme.textPrimary}">${escapeXml(l.name)}</text>
        <rect x="122" y="-3" width="104" height="5.5" rx="2.75" fill="${theme.trackBg}"/>
        <rect x="122" y="-3" width="${microW}" height="5.5" rx="2.75" fill="${l.color}"/>
        <text x="278" y="4" text-anchor="end" font-family="${FONT_MONO}" font-size="11" font-weight="600" fill="${theme.textPrimary}">${pct}%</text>
        <text x="330" y="4" text-anchor="end" font-family="${FONT_MONO}" font-size="10.5" fill="${theme.textMuted}">${formatNumber(l.count)}</text>
      </g>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="412" viewBox="0 0 960 412" fill="none" role="img" aria-label="Engineering Telemetry Dashboard">
  <defs>
    <linearGradient id="tel-bg-${theme.id}" x1="0" y1="0" x2="960" y2="412" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.canvasTop}"/>
      <stop offset="100%" stop-color="${theme.canvasBottom}"/>
    </linearGradient>
    <linearGradient id="tel-area-${theme.id}" x1="0" y1="${chartTop}" x2="0" y2="${chartBottom}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.accent}" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="${theme.accent}" stop-opacity="0.01"/>
    </linearGradient>
    <clipPath id="tel-bar-clip-${theme.id}">
      <rect x="0" y="0" width="${barTotalW}" height="9" rx="4.5"/>
    </clipPath>
  </defs>

  <style>
    @keyframes dotPulse {
      0% { transform: scale(1); opacity: 0.75; }
      75% { transform: scale(2.3); opacity: 0; }
      100% { transform: scale(2.3); opacity: 0; }
    }
    .live-pt-ring {
      transform-box: fill-box;
      transform-origin: center;
      animation: dotPulse 2.8s ease-out infinite;
    }
    @media (prefers-reduced-motion: reduce) {
      .live-pt-ring { animation: none; }
    }
  </style>

  <!-- Outer Canvas -->
  <rect x="1" y="1" width="958" height="410" rx="16" fill="url(#tel-bg-${theme.id})" stroke="${theme.border}" stroke-width="1"/>

  <!-- Section Header -->
  <rect x="32" y="25" width="7" height="7" rx="1.5" fill="${theme.accent}"/>
  <text x="47" y="33" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.4" fill="${theme.textPrimary}">01 / ENGINEERING TELEMETRY</text>
  <text x="928" y="33" text-anchor="end" font-family="${FONT_MONO}" font-size="10.5" letter-spacing="0.8" fill="${theme.textMuted}">TRAILING 12 MONTHS  ·  PUBLIC &amp; PRIVATE ACTIVITY</text>

  <!-- KPI Row -->
  ${kpiCards}

  <!-- Left Panel: Contribution Velocity -->
  <rect x="32" y="152" width="510" height="214" rx="12" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
  <text x="52" y="178" font-family="${FONT_MONO}" font-size="10.5" font-weight="600" letter-spacing="1" fill="${theme.textSecondary}">CONTRIBUTION VELOCITY</text>
  <rect x="406" y="164" width="116" height="20" rx="5" fill="${theme.surfacePill}" stroke="${theme.borderSubtle}" stroke-width="1"/>
  <text x="464" y="177.5" text-anchor="middle" font-family="${FONT_MONO}" font-size="9.5" font-weight="600" fill="${theme.accent}">PEAK: ${escapeXml(peakMonth.label.toUpperCase())} (${peakMonth.value})</text>

  ${chartGridMarkup}
  <path d="${splineArea}" fill="url(#tel-area-${theme.id})"/>
  <path d="${splineLine}" stroke="${theme.accent}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>

  <!-- Peak & Latest Markers -->
  <circle cx="${peakPt.x.toFixed(1)}" cy="${peakPt.y.toFixed(1)}" r="3.5" fill="${theme.surface}" stroke="${theme.accent}" stroke-width="2"/>
  <circle cx="${lastPt.x.toFixed(1)}" cy="${lastPt.y.toFixed(1)}" r="4.5" fill="${theme.emerald}" fill-opacity="0.35" class="live-pt-ring"/>
  <circle cx="${lastPt.x.toFixed(1)}" cy="${lastPt.y.toFixed(1)}" r="3.5" fill="${theme.emerald}"/>

  ${monthLabelsMarkup}

  <!-- Right Panel: Language Telemetry -->
  <rect x="558" y="152" width="370" height="214" rx="12" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
  <text x="578" y="178" font-family="${FONT_MONO}" font-size="10.5" font-weight="600" letter-spacing="1" fill="${theme.textSecondary}">LANGUAGE DISTRIBUTION</text>
  <text x="908" y="178" text-anchor="end" font-family="${FONT_MONO}" font-size="9.5" fill="${theme.textMuted}">COMMITS · WEIGHTED</text>

  <g transform="translate(578, 193)" clip-path="url(#tel-bar-clip-${theme.id})">
    <rect x="0" y="0" width="${barTotalW}" height="9" fill="${theme.trackBg}"/>
    ${stackedSegments}
  </g>

  ${langRows}

  <!-- Footer Micro-Bar -->
  <line x1="32" y1="380" x2="928" y2="380" stroke="${theme.borderSubtle}" stroke-width="1"/>
  <text x="32" y="397" font-family="${FONT_MONO}" font-size="9.8" letter-spacing="0.5" fill="${theme.textMuted}">PIPELINE: GITHUB GRAPHQL v4 + PRIVATE LAB AGGREGATOR</text>
  <text x="928" y="397" text-anchor="end" font-family="${FONT_MONO}" font-size="9.8" letter-spacing="0.5" fill="${theme.textMuted}">SELF-HOSTED SVG · ZERO 3RD-PARTY WIDGET DEPENDENCIES</text>
</svg>
`;
}

function renderArchitectureSvg(config, theme) {
  const layers = config.architecture.slice(0, 4);
  const accents = [theme.accent, theme.indigo, theme.emerald, theme.amber];

  const columnsMarkup = layers
    .map((col, idx) => {
      const x = 32 + idx * 228;
      const accent = accents[idx % accents.length];
      const itemsMarkup = col.items
        .slice(0, 6)
        .map((item, rowIdx) => {
          const y = 76 + rowIdx * 23;
          return `
          <g transform="translate(14, ${y})">
            <circle cx="5" cy="-3.5" r="3.2" fill="${item.color}"/>
            <text x="16" y="0" font-family="${FONT_SANS}" font-size="11.8" font-weight="500" fill="${theme.textPrimary}">${escapeXml(item.name)}</text>
            <text x="184" y="0" text-anchor="end" font-family="${FONT_MONO}" font-size="9.2" fill="${theme.textMuted}">${escapeXml(item.tag)}</text>
          </g>`;
        })
        .join("");

      const connector =
        idx < layers.length - 1
          ? `
        <g transform="translate(${x + 212}, 152)">
          <line x1="0" y1="0" x2="16" y2="0" stroke="${theme.border}" stroke-width="1.2"/>
          <line x1="0" y1="0" x2="16" y2="0" stroke="${theme.accent}" stroke-width="1.4" class="bus-flow"/>
          <path d="M 11 -3 L 15 0 L 11 3" stroke="${theme.accent}" stroke-width="1.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        </g>`
          : "";

      return `
      <g transform="translate(${x}, 54)">
        <rect width="212" height="194" rx="12" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
        <rect x="14" y="14" width="24" height="18" rx="4" fill="${theme.surfacePill}" stroke="${theme.borderSubtle}" stroke-width="1"/>
        <text x="26" y="26.5" text-anchor="middle" font-family="${FONT_MONO}" font-size="9.5" font-weight="700" fill="${accent}">${escapeXml(col.index)}</text>
        <text x="45" y="26.5" font-family="${FONT_MONO}" font-size="10.2" font-weight="700" letter-spacing="0.6" fill="${theme.textPrimary}">${escapeXml(col.layer)}</text>
        <text x="14" y="47" font-family="${FONT_SANS}" font-size="10.5" fill="${theme.textMuted}">${escapeXml(col.subtitle)}</text>
        <line x1="14" y1="57" x2="198" y2="57" stroke="${theme.borderSubtle}" stroke-width="1"/>
        ${itemsMarkup}
      </g>
      ${connector}`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="292" viewBox="0 0 960 292" fill="none" role="img" aria-label="Technical Architecture and Stack">
  <defs>
    <linearGradient id="arch-bg-${theme.id}" x1="0" y1="0" x2="960" y2="292" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.canvasTop}"/>
      <stop offset="100%" stop-color="${theme.canvasBottom}"/>
    </linearGradient>
    <pattern id="arch-dots-${theme.id}" width="24" height="24" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="0.9" fill="${theme.gridDot}" fill-opacity="${theme.gridDotOpacity}"/>
    </pattern>
  </defs>

  <style>
    @keyframes busFlow {
      from { stroke-dashoffset: 32; }
      to { stroke-dashoffset: 0; }
    }
    .bus-flow {
      stroke-dasharray: 4 6;
      animation: busFlow 2.2s linear infinite;
    }
    @media (prefers-reduced-motion: reduce) {
      .bus-flow { animation: none; }
    }
  </style>

  <rect x="1" y="1" width="958" height="290" rx="16" fill="url(#arch-bg-${theme.id})"/>
  <rect x="1" y="1" width="958" height="290" rx="16" fill="url(#arch-dots-${theme.id})" stroke="${theme.border}" stroke-width="1"/>

  <!-- Header -->
  <rect x="32" y="25" width="7" height="7" rx="1.5" fill="${theme.indigo}"/>
  <text x="47" y="33" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.4" fill="${theme.textPrimary}">02 / TECHNICAL ARCHITECTURE &amp; STACK</text>
  <text x="928" y="33" text-anchor="end" font-family="${FONT_MONO}" font-size="10.5" letter-spacing="0.8" fill="${theme.textMuted}">END-TO-END SYSTEMS TOPOLOGY</text>

  <!-- 4 Architectural Columns -->
  ${columnsMarkup}

  <!-- Bottom Data Bus -->
  <line x1="32" y1="268" x2="928" y2="268" stroke="${theme.borderSubtle}" stroke-width="1"/>
  <line x1="32" y1="268" x2="928" y2="268" stroke="${theme.accent}" stroke-width="1.2" stroke-opacity="0.55" class="bus-flow"/>
  <rect x="322" y="258" width="316" height="20" rx="6" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
  <text x="480" y="271.5" text-anchor="middle" font-family="${FONT_MONO}" font-size="9.5" font-weight="600" letter-spacing="1.4" fill="${theme.textSecondary}">ARCHITECT  ·  ENGINEER  ·  AUTOMATE  ·  SHIP</text>
</svg>
`;
}

function renderShowcaseSvg(config, data, theme) {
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

  const cardsMarkup = tracks
    .map((item, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 32 + col * 456;
      const y = 54 + row * 114;
      const lines = wrapText(item.summary, 58, 2);
      const repoX = Math.round(32 + Math.max(28, item.language.length * 6.5 + 10));

      const badgeColor =
        item.visibility === "OPEN SOURCE" || item.visibility === "PUBLIC REPO"
          ? theme.emerald
          : item.visibility === "COLLAB"
            ? theme.indigo
            : theme.textMuted;

      return `
      <g transform="translate(${x}, ${y})">
        <rect width="440" height="100" rx="12" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
        <!-- Accent vertical indicator -->
        <rect x="0.5" y="16" width="2.5" height="22" rx="1.25" fill="${item.color}"/>

        <!-- Title & Visibility Pill -->
        <text x="18" y="28" font-family="${FONT_SANS}" font-size="13.5" font-weight="600" fill="${theme.textPrimary}">${escapeXml(truncate(item.name, 36))}</text>
        <rect x="336" y="13" width="88" height="20" rx="5" fill="${theme.surfacePill}" stroke="${theme.borderSubtle}" stroke-width="1"/>
        <text x="380" y="26.5" text-anchor="middle" font-family="${FONT_MONO}" font-size="8.8" font-weight="600" letter-spacing="0.6" fill="${badgeColor}">${escapeXml(item.visibility)}</text>

        <!-- Summary -->
        <text x="18" y="49" font-family="${FONT_SANS}" font-size="11.5" fill="${theme.textSecondary}">${escapeXml(lines[0] ?? "")}</text>
        <text x="18" y="65" font-family="${FONT_SANS}" font-size="11.5" fill="${theme.textSecondary}">${escapeXml(lines[1] ?? "")}</text>

        <!-- Footer Metadata -->
        <circle cx="22" cy="84" r="3.5" fill="${item.color}"/>
        <text x="32" y="87.5" font-family="${FONT_MONO}" font-size="10.2" font-weight="600" fill="${theme.textPrimary}">${escapeXml(item.language)}</text>
        <text x="${repoX}" y="87.5" font-family="${FONT_MONO}" font-size="10.2" fill="${theme.textMuted}">· ${escapeXml(truncate(item.repo, 24))}</text>
        <text x="424" y="87.5" text-anchor="end" font-family="${FONT_MONO}" font-size="10.2" font-weight="600" fill="${theme.accent}">${escapeXml(item.metric)}</text>
      </g>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="286" viewBox="0 0 960 286" fill="none" role="img" aria-label="Selected Engineering Tracks and Systems">
  <defs>
    <linearGradient id="show-bg-${theme.id}" x1="0" y1="0" x2="960" y2="286" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.canvasTop}"/>
      <stop offset="100%" stop-color="${theme.canvasBottom}"/>
    </linearGradient>
  </defs>

  <rect x="1" y="1" width="958" height="284" rx="16" fill="url(#show-bg-${theme.id})" stroke="${theme.border}" stroke-width="1"/>

  <!-- Section Header -->
  <rect x="32" y="25" width="7" height="7" rx="1.5" fill="${theme.emerald}"/>
  <text x="47" y="33" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.4" fill="${theme.textPrimary}">03 / SELECTED ENGINEERING TRACKS &amp; SYSTEMS</text>
  <text x="928" y="33" text-anchor="end" font-family="${FONT_MONO}" font-size="10.5" letter-spacing="0.8" fill="${theme.textMuted}">PRODUCTION FOCUS  ·  PUBLIC &amp; PRIVATE LABS</text>

  ${cardsMarkup}
</svg>
`;
}

function renderFooterSvg(config, theme, syncedDate) {
  const { identity } = config;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="68" viewBox="0 0 960 68" fill="none" role="img" aria-label="Profile Engineering Signature">
  <defs>
    <linearGradient id="foot-bg-${theme.id}" x1="0" y1="0" x2="960" y2="68" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.canvasTop}"/>
      <stop offset="100%" stop-color="${theme.canvasBottom}"/>
    </linearGradient>
    <linearGradient id="foot-wave-${theme.id}" x1="480" y1="0" x2="730" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.accent}" stop-opacity="0"/>
      <stop offset="50%" stop-color="${theme.accent}" stop-opacity="0.85"/>
      <stop offset="100%" stop-color="${theme.emerald}" stop-opacity="0"/>
    </linearGradient>
  </defs>

  <style>
    @keyframes waveShift {
      from { stroke-dashoffset: 48; }
      to { stroke-dashoffset: 0; }
    }
    .foot-signal {
      stroke-dasharray: 8 8;
      animation: waveShift 3s linear infinite;
    }
    @media (prefers-reduced-motion: reduce) {
      .foot-signal { animation: none; }
    }
  </style>

  <rect x="1" y="1" width="958" height="66" rx="12" fill="url(#foot-bg-${theme.id})" stroke="${theme.border}" stroke-width="1"/>
  <circle cx="28" cy="27" r="3" fill="${theme.emerald}"/>
  <text x="40" y="31" font-family="${FONT_MONO}" font-size="11" font-weight="700" letter-spacing="1.1" fill="${theme.textPrimary}">${escapeXml(identity.name.toUpperCase())}  ·  @${escapeXml(identity.handle.toUpperCase())}</text>
  <text x="40" y="49" font-family="${FONT_SANS}" font-size="11" fill="${theme.textMuted}">Deterministic vector telemetry rendered via Node.js &amp; GitHub Actions</text>

  <!-- Minimal Signal Line -->
  <path d="M 488 34 L 548 34 L 560 22 L 572 46 L 584 26 L 596 38 L 608 34 L 724 34" stroke="url(#foot-wave-${theme.id})" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none" class="foot-signal"/>

  <text x="932" y="31" text-anchor="end" font-family="${FONT_MONO}" font-size="10.5" font-weight="600" fill="${theme.accent}">${escapeXml(identity.location.toUpperCase())} · ${escapeXml(identity.utcOffset)}</text>
  <text x="932" y="49" text-anchor="end" font-family="${FONT_MONO}" font-size="9.8" fill="${theme.textMuted}">BUILD ${escapeXml(syncedDate)}</text>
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
        `[telemetry] Live GraphQL sync succeeded (${telemetry.annualContributions} contributions, ${telemetry.languages.length} languages).`,
      );
    } catch (err) {
      console.warn(
        `[telemetry] Live GraphQL sync failed (${err.message}); falling back to verified local snapshot.`,
      );
      telemetry = {
        source: "local-verified-snapshot",
        ...(await parseLocal3DSnapshot(config.fallbackSnapshot)),
        featuredTracks: config.engineeringTracks,
      };
    }
  } else {
    telemetry = {
      source: "local-verified-snapshot",
      ...(await parseLocal3DSnapshot(config.fallbackSnapshot)),
      featuredTracks: config.engineeringTracks,
    };
    console.log(
      `[telemetry] Generated from verified local snapshot (${telemetry.annualContributions} contributions).`,
    );
  }

  await mkdir(OUTPUT_DIR, { recursive: true });

  for (const theme of [THEMES.dark, THEMES.light]) {
    await Promise.all([
      writeFile(
        path.join(OUTPUT_DIR, `hero-${theme.id}.svg`),
        renderHeroSvg(config, telemetry, theme, syncedDate),
        "utf8",
      ),
      writeFile(
        path.join(OUTPUT_DIR, `telemetry-${theme.id}.svg`),
        renderTelemetrySvg(config, telemetry, theme),
        "utf8",
      ),
      writeFile(
        path.join(OUTPUT_DIR, `architecture-${theme.id}.svg`),
        renderArchitectureSvg(config, theme),
        "utf8",
      ),
      writeFile(
        path.join(OUTPUT_DIR, `showcase-${theme.id}.svg`),
        renderShowcaseSvg(config, telemetry, theme),
        "utf8",
      ),
      writeFile(
        path.join(OUTPUT_DIR, `footer-${theme.id}.svg`),
        renderFooterSvg(config, theme, syncedDate),
        "utf8",
      ),
    ]);
  }

  await writeFile(
    path.join(OUTPUT_DIR, "telemetry-snapshot.json"),
    `${JSON.stringify({ syncedDate, ...telemetry }, null, 2)}\n`,
    "utf8",
  );

  console.log(`[telemetry] Rendered 10 dual-theme SVGs into ${OUTPUT_DIR}`);
}

main().catch((error) => {
  console.error("[telemetry] Fatal error:", error);
  process.exit(1);
});
