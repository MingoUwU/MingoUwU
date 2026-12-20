#!/usr/bin/env node
/**
 * Flagship Adaptive GitHub Profile Telemetry & Systems Visualization Engine (v2)
 * Zero external dependencies — native Node.js 20+ ESM.
 *
 * Generates:
 *  - hero-{dark,light}.svg          : Editorial identity + animated 3D isometric architecture sculpture & orbital HUD
 *  - telemetry-{dark,light}.svg     : Radial consistency gauge, dual-layer 12m spline velocity, donut polyglot chart & 5-axis radar
 *  - architecture-{dark,light}.svg  : Living distributed-systems topology diagram with animated data-flow traces & custom vector icons
 *  - showcase-{dark,light}.svg      : Specular glassmorphic engineering tracks & live pinned repo cards
 *  - section-contrib-{dark,light}.svg : Crisp vector section divider for the 3D contribution skyline
 *  - footer-{dark,light}.svg        : Architectural signature with animated telemetry wave
 *  - btn-{linkedin,email,discord,instagram}-{dark,light}.svg : Bespoke crisp vector action dock pills (zero Shields.io)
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
  ["Dart", "#00C4B8"],
  ["C#", "#22C55E"],
  ["Python", "#3B82F6"],
  ["JavaScript", "#EAB308"],
  ["TypeScript", "#38BDF8"],
  ["Java", "#F97316"],
  ["C++", "#F43F5E"],
  ["C", "#94A3B8"],
  ["Go", "#06B6D4"],
  ["Rust", "#FB923C"],
  ["Other", "#64748B"],
]);

const THEMES = {
  dark: {
    id: "dark",
    bgTop: "#0F141E",
    bgMid: "#0B1018",
    bgBot: "#080C12",
    cardBg: "#121823",
    cardBgAlt: "#0D121B",
    cardTopLight: "#334155",
    pillBg: "#172030",
    border: "#232F42",
    borderBright: "#33445E",
    borderSubtle: "#1A2332",
    gridLine: "#1C2636",
    gridDot: "#94A3B8",
    gridDotOpacity: "0.10",
    textPrimary: "#F8FAFC",
    textTitleEnd: "#CBD5E1",
    textSecondary: "#94A3B8",
    textMuted: "#7E8FA6",
    accent: "#38BDF8",
    accentGlow: "#0EA5E9",
    emerald: "#34D399",
    indigo: "#818CF8",
    violet: "#A78BFA",
    amber: "#FBBF24",
    trackBg: "#1E293B",
    isoTop: "#1B283C",
    isoLeft: "#121B2B",
    isoRight: "#0D1522",
    isoStroke: "#38BDF8",
    isoStrokeSoft: "#334155",
    orbOpacity: "0.18",
    radarFill: "rgba(56, 189, 248, 0.20)",
  },
  light: {
    id: "light",
    bgTop: "#FFFFFF",
    bgMid: "#F8FAFC",
    bgBot: "#F1F5F9",
    cardBg: "#FFFFFF",
    cardBgAlt: "#F8FAFC",
    cardTopLight: "#CBD5E1",
    pillBg: "#EFF4FA",
    border: "#D5DEE8",
    borderBright: "#B6C6D9",
    borderSubtle: "#E2E8F0",
    gridLine: "#E2E8F0",
    gridDot: "#64748B",
    gridDotOpacity: "0.14",
    textPrimary: "#0F172A",
    textTitleEnd: "#334155",
    textSecondary: "#475569",
    textMuted: "#64748B",
    accent: "#0284C7",
    accentGlow: "#0369A1",
    emerald: "#059669",
    indigo: "#4F46E5",
    violet: "#7C3AED",
    amber: "#D97706",
    trackBg: "#E2E8F0",
    isoTop: "#E0F2FE",
    isoLeft: "#F1F5F9",
    isoRight: "#E2E8F0",
    isoStroke: "#0284C7",
    isoStrokeSoft: "#CBD5E1",
    orbOpacity: "0.12",
    radarFill: "rgba(2, 132, 199, 0.16)",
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
      const parsed = [];
      for (const m of svg
        .slice(s, e)
        .matchAll(/<title>([^<]+) (\d+)<\/title>/g)) {
        const name = m[1] === "other" ? "Other" : m[1];
        parsed.push({
          name,
          count: Number(m[2]),
          color: LANGUAGE_COLORS.get(name) ?? "#64748B",
        });
      }
      if (parsed.length > 0) snapshot.languages = parsed;
    }
  } catch {
    // Use fallback snapshot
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
      "User-Agent": "MingoUwU-telemetry-engine",
    },
    body: JSON.stringify({
      query,
      variables: { login: owner, from: from.toISOString(), to: to.toISOString() },
    }),
  });

  if (!response.ok) {
    throw new Error(`GraphQL HTTP ${response.status}`);
  }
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
      color: LANGUAGE_COLORS.get(name) ?? "#64748B",
    }))
    .sort((a, b) => b.count - a.count);

  const topLanguages = sortedLangs.slice(0, 5);
  const otherCount = sortedLangs.slice(5).reduce((sum, l) => sum + l.count, 0);
  if (otherCount > 0) {
    topLanguages.push({ name: "Other", count: otherCount, color: "#64748B" });
  }

  const annualCommits =
    (collection.totalCommitContributions ?? 0) +
    (collection.restrictedContributionsCount ?? 0);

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
        LANGUAGE_COLORS.get(r.primaryLanguage?.name) ??
        r.primaryLanguage?.color ??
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
    featuredTracks: [...pinnedPublic, ...(config.engineeringTracks ?? [])].slice(0, 4),
  };
}

// ---------- SVG Renderers (v2 Flagship) ----------

function renderHeroSvg(config, data, theme, syncedDate) {
  const { identity } = config;
  const taglineLines = wrapText(identity.tagline, 60, 2);

  // Orbital compass ticks around cx=726, cy=182, r=104
  const ox = 726;
  const oy = 182;
  const ticks = Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2;
    const isMajor = i % 6 === 0;
    const r1 = isMajor ? 100 : 104;
    const r2 = 110;
    const p1 = polar(ox, oy, r1, a);
    const p2 = polar(ox, oy, r2, a);
    return `<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="${isMajor ? theme.accent : theme.borderBright}" stroke-width="${isMajor ? "1.4" : "0.9"}" stroke-opacity="${isMajor ? "0.7" : "0.45"}"/>`;
  }).join("");

  // 3 stacked isometric glass planes (center x=726) with clean exterior callouts
  const isoPlane = (cy, label, accentColor, cls) => `
    <g class="${cls}">
      <polygon points="${ox},${cy - 28} ${ox + 68},${cy} ${ox},${cy + 28} ${ox - 68},${cy}" fill="${theme.isoTop}" fill-opacity="0.86" stroke="${accentColor}" stroke-width="1.25"/>
      <polygon points="${ox - 68},${cy} ${ox},${cy + 28} ${ox},${cy + 36} ${ox - 68},${cy + 8}" fill="${theme.isoLeft}" stroke="${theme.border}" stroke-width="0.9"/>
      <polygon points="${ox + 68},${cy} ${ox},${cy + 28} ${ox},${cy + 36} ${ox + 68},${cy + 8}" fill="${theme.isoRight}" stroke="${theme.border}" stroke-width="0.9"/>
      <path d="M ${ox - 34} ${cy} L ${ox} ${cy - 14} L ${ox + 34} ${cy} L ${ox} ${cy + 14} Z" stroke="${accentColor}" stroke-width="0.8" stroke-opacity="0.48" fill="none"/>
      <circle cx="${ox}" cy="${cy}" r="3.2" fill="${accentColor}"/>
      <line x1="${ox + 68}" y1="${cy}" x2="848" y2="${cy}" stroke="${accentColor}" stroke-width="1" stroke-opacity="0.55" stroke-dasharray="2 3"/>
      <circle cx="848" cy="${cy}" r="2.2" fill="${accentColor}"/>
      <text x="856" y="${cy + 3.5}" font-family="${FONT_MONO}" font-size="9.2" font-weight="700" letter-spacing="1" fill="${accentColor}">${label}</text>
    </g>`;

  const quickStats = [
    { val: formatNumber(data.annualContributions), lbl: "CONTRIBS / 12M", color: theme.accent },
    { val: formatNumber(data.totalCommits), lbl: "TOTAL COMMITS", color: theme.emerald },
    { val: `${data.activeDays}d`, lbl: "ACTIVE DAYS", color: theme.indigo },
    { val: `${data.longestStreak}d`, lbl: "PEAK STREAK", color: theme.amber },
  ];

  const statsStrip = quickStats
    .map((s, i) => {
      const x = 44 + i * 124;
      return `
      <g transform="translate(${x}, 250)">
        ${i > 0 ? `<line x1="-14" y1="6" x2="-14" y2="38" stroke="${theme.borderSubtle}" stroke-width="1"/>` : ""}
        <rect x="0" y="2" width="18" height="2" rx="1" fill="${s.color}"/>
        <text x="0" y="25" font-family="${FONT_SANS}" font-size="20" font-weight="700" letter-spacing="-0.4" fill="${theme.textPrimary}">${escapeXml(s.val)}</text>
        <text x="0" y="40" font-family="${FONT_MONO}" font-size="8.6" font-weight="600" letter-spacing="0.8" fill="${theme.textMuted}">${escapeXml(s.lbl)}</text>
      </g>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="332" viewBox="0 0 960 332" fill="none" role="img" aria-label="${escapeXml(identity.name)} — ${escapeXml(identity.role)}">
  <defs>
    <linearGradient id="h2-bg-${theme.id}" x1="0" y1="0" x2="960" y2="332" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.bgTop}"/>
      <stop offset="55%" stop-color="${theme.bgMid}"/>
      <stop offset="100%" stop-color="${theme.bgBot}"/>
    </linearGradient>
    <radialGradient id="h2-orb1-${theme.id}" cx="78%" cy="48%" r="42%">
      <stop offset="0%" stop-color="${theme.accent}" stop-opacity="${theme.orbOpacity}"/>
      <stop offset="55%" stop-color="${theme.indigo}" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="${theme.bgBot}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="h2-orb2-${theme.id}" cx="14%" cy="15%" r="36%">
      <stop offset="0%" stop-color="${theme.indigo}" stop-opacity="0.10"/>
      <stop offset="100%" stop-color="${theme.bgTop}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="h2-title-${theme.id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${theme.textPrimary}"/>
      <stop offset="100%" stop-color="${theme.textTitleEnd}"/>
    </linearGradient>
    <linearGradient id="h2-border-${theme.id}" x1="0" y1="0" x2="960" y2="332" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.borderBright}"/>
      <stop offset="40%" stop-color="${theme.border}"/>
      <stop offset="100%" stop-color="${theme.borderBright}"/>
    </linearGradient>
    <linearGradient id="h2-spec-${theme.id}" x1="120" y1="0" x2="840" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.accent}" stop-opacity="0"/>
      <stop offset="30%" stop-color="${theme.accent}" stop-opacity="0.85"/>
      <stop offset="70%" stop-color="${theme.indigo}" stop-opacity="0.85"/>
      <stop offset="100%" stop-color="${theme.emerald}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="h2-accent-${theme.id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${theme.accent}"/>
      <stop offset="100%" stop-color="${theme.indigo}"/>
    </linearGradient>
    <pattern id="h2-grid-${theme.id}" width="32" height="32" patternUnits="userSpaceOnUse">
      <path d="M 32 0 L 0 0 0 32" fill="none" stroke="${theme.gridLine}" stroke-width="0.6" stroke-opacity="0.45"/>
    </pattern>
    <clipPath id="h2-clip-${theme.id}">
      <rect x="1" y="1" width="958" height="330" rx="18"/>
    </clipPath>
  </defs>

  <style>
    @keyframes spinSlow {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    @keyframes spinRev {
      from { transform: rotate(360deg); }
      to { transform: rotate(0deg); }
    }
    @keyframes float1 {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-5px); }
    }
    @keyframes float2 {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-3px); }
    }
    @keyframes float3 {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(3px); }
    }
    @keyframes beacon {
      0% { transform: scale(1); opacity: 0.75; }
      75% { transform: scale(2.6); opacity: 0; }
      100% { transform: scale(2.6); opacity: 0; }
    }
    @keyframes dashRun {
      from { stroke-dashoffset: 56; }
      to { stroke-dashoffset: 0; }
    }
    .ring-cw {
      transform-origin: 726px 182px;
      animation: spinSlow 60s linear infinite;
    }
    .ring-ccw {
      transform-origin: 726px 182px;
      animation: spinRev 42s linear infinite;
    }
    .iso-top { animation: float1 5.2s ease-in-out infinite; }
    .iso-mid { animation: float2 5.2s ease-in-out infinite 0.5s; }
    .iso-bot { animation: float3 5.2s ease-in-out infinite 1s; }
    .beacon-ring {
      transform-box: fill-box;
      transform-origin: center;
      animation: beacon 2.6s ease-out infinite;
    }
    .spine-pulse {
      stroke-dasharray: 5 9;
      animation: dashRun 2.8s linear infinite;
    }
    @media (prefers-reduced-motion: reduce) {
      .ring-cw, .ring-ccw, .iso-top, .iso-mid, .iso-bot, .beacon-ring, .spine-pulse { animation: none; }
    }
  </style>

  <g clip-path="url(#h2-clip-${theme.id})">
    <!-- Layered Background -->
    <rect x="1" y="1" width="958" height="330" fill="url(#h2-bg-${theme.id})"/>
    <rect x="1" y="1" width="958" height="330" fill="url(#h2-grid-${theme.id})"/>
    <rect x="1" y="1" width="958" height="330" fill="url(#h2-orb1-${theme.id})"/>
    <rect x="1" y="1" width="958" height="330" fill="url(#h2-orb2-${theme.id})"/>

    <!-- Top Specular Highlight Line -->
    <rect x="120" y="1" width="720" height="1.8" fill="url(#h2-spec-${theme.id})"/>

    <!-- Top Telemetry Chrome Bar -->
    <circle cx="48" cy="30" r="4" fill="${theme.emerald}" fill-opacity="0.38" class="beacon-ring"/>
    <circle cx="48" cy="30" r="3.2" fill="${theme.emerald}"/>
    <text x="62" y="34" font-family="${FONT_MONO}" font-size="10.2" font-weight="600" letter-spacing="1.4" fill="${theme.textSecondary}">AVAILABLE FOR ENGINEERING ROLES  ·  ${escapeXml(identity.location.toUpperCase())} (${escapeXml(identity.utcOffset)})</text>

    <rect x="762" y="19" width="156" height="22" rx="6" fill="${theme.pillBg}" stroke="${theme.border}" stroke-width="1"/>
    <circle cx="775" cy="30" r="2.6" fill="${theme.accent}"/>
    <text x="785" y="33.5" font-family="${FONT_MONO}" font-size="9.5" font-weight="600" letter-spacing="0.6" fill="${theme.textSecondary}">SYNCED ${escapeXml(syncedDate)}</text>

    <line x1="44" y1="54" x2="918" y2="54" stroke="${theme.borderSubtle}" stroke-width="1"/>

    <!-- Left Editorial Brand Identity -->
    <g transform="translate(44, 72)">
      <!-- Precision Monogram Emblem -->
      <rect width="42" height="42" rx="10" fill="${theme.cardBg}" stroke="${theme.borderBright}" stroke-width="1.2"/>
      <path d="M 11 30 L 11 12 L 21 22 L 31 12 L 31 30" stroke="url(#h2-accent-${theme.id})" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <path d="M 15 28 L 21 22 L 27 28" stroke="${theme.emerald}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-opacity="0.9"/>

      <text x="56" y="17" font-family="${FONT_MONO}" font-size="11" font-weight="700" letter-spacing="1.8" fill="${theme.accent}">SOFTWARE ENGINEER  //  @${escapeXml(identity.handle.toUpperCase())}</text>
      <text x="56" y="36" font-family="${FONT_SANS}" font-size="13" font-weight="500" fill="${theme.textSecondary}">${escapeXml(identity.headline)}</text>
    </g>

    <!-- Commanding Display Name -->
    <text x="44" y="166" font-family="${FONT_SANS}" font-size="42" font-weight="800" letter-spacing="-1.1" fill="url(#h2-title-${theme.id})">${escapeXml(identity.name)}</text>

    <!-- Engineering Thesis -->
    <text x="44" y="198" font-family="${FONT_SANS}" font-size="14" fill="${theme.textSecondary}">${escapeXml(taglineLines[0] ?? "")}</text>
    <text x="44" y="219" font-family="${FONT_SANS}" font-size="14" fill="${theme.textSecondary}">${escapeXml(taglineLines[1] ?? "")}</text>

    <!-- Subtle Rule Above Stats -->
    <line x1="44" y1="238" x2="538" y2="238" stroke="${theme.borderSubtle}" stroke-width="1"/>

    <!-- Live Executive KPI Strip inside Hero -->
    ${statsStrip}

    <!-- Right Architectural Centerpiece: Orbital Compass & 3D Isometric Systems Stack -->
    <g>
      <!-- Outer Rotating Telemetry Ring -->
      <g class="ring-cw">
        <circle cx="${ox}" cy="${oy}" r="104" stroke="${theme.border}" stroke-width="1" stroke-dasharray="6 6"/>
        ${ticks}
      </g>
      <!-- Inner Counter-Rotating Arc Ring -->
      <g class="ring-ccw">
        <path d="${describeArc(ox, oy, 88, -0.7, 1.0)}" stroke="${theme.accent}" stroke-width="1.4" stroke-opacity="0.55" stroke-linecap="round" fill="none"/>
        <path d="${describeArc(ox, oy, 88, 2.3, 4.0)}" stroke="${theme.indigo}" stroke-width="1.4" stroke-opacity="0.55" stroke-linecap="round" fill="none"/>
        <circle cx="${polar(ox, oy, 88, 1.0).x.toFixed(1)}" cy="${polar(ox, oy, 88, 1.0).y.toFixed(1)}" r="3" fill="${theme.accent}"/>
        <circle cx="${polar(ox, oy, 88, 4.0).x.toFixed(1)}" cy="${polar(ox, oy, 88, 4.0).y.toFixed(1)}" r="3" fill="${theme.emerald}"/>
      </g>

      <!-- Vertical Animated Data Spine -->
      <line x1="${ox}" y1="112" x2="${ox}" y2="254" stroke="${theme.border}" stroke-width="1.2"/>
      <line x1="${ox}" y1="112" x2="${ox}" y2="254" stroke="${theme.accent}" stroke-width="1.6" class="spine-pulse"/>

      <!-- 3 Levitating Isometric Architectural Planes (Bottom to Top) -->
      ${isoPlane(224, "CLOUD", theme.emerald, "iso-bot")}
      ${isoPlane(182, "CORE / AI", theme.indigo, "iso-mid")}
      ${isoPlane(140, "CLIENTS", theme.accent, "iso-top")}

      <!-- Left Anchor Readout Tag -->
      <text x="604" y="185.5" text-anchor="end" font-family="${FONT_MONO}" font-size="8.8" font-weight="600" letter-spacing="1" fill="${theme.textMuted}">3-TIER STACK</text>
      <line x1="610" y1="182" x2="646" y2="182" stroke="${theme.borderBright}" stroke-width="1" stroke-dasharray="2 3"/>
    </g>

    <!-- Bottom Specular Hairline -->
    <rect x="1" y="329" width="958" height="2" fill="url(#h2-spec-${theme.id})" fill-opacity="0.5"/>
  </g>

  <rect x="1" y="1" width="958" height="330" rx="18" stroke="url(#h2-border-${theme.id})" stroke-width="1"/>
</svg>
`;
}

function renderActionButtonSvg(spec, theme) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${spec.width}" height="38" viewBox="0 0 ${spec.width} 38" fill="none" role="img" aria-label="${escapeXml(spec.label)}">
  <defs>
    <linearGradient id="btn-bg-${spec.id}-${theme.id}" x1="0" y1="0" x2="0" y2="38" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.cardBg}"/>
      <stop offset="100%" stop-color="${theme.cardBgAlt}"/>
    </linearGradient>
  </defs>
  <rect x="0.75" y="0.75" width="${spec.width - 1.5}" height="36.5" rx="9" fill="url(#btn-bg-${spec.id}-${theme.id})" stroke="${theme.border}" stroke-width="1"/>
  <rect x="14" y="0.75" width="${spec.width - 28}" height="1" fill="${spec.accent}" fill-opacity="0.45"/>
  <g transform="translate(13, 11)">
    ${spec.icon(spec.accent)}
  </g>
  <text x="36" y="23" font-family="${FONT_SANS}" font-size="12" font-weight="600" fill="${theme.textPrimary}">${escapeXml(spec.title)}</text>
  <text x="${spec.width - 13}" y="22.5" text-anchor="end" font-family="${FONT_MONO}" font-size="10" fill="${theme.textMuted}">${escapeXml(spec.sub)}</text>
</svg>
`;
}

function renderTelemetrySvg(config, data, theme) {
  const dailyAvg = (data.annualContributions / 365).toFixed(1);
  const activeRatio = Math.min(1, data.activeDays / 365);
  const activePct = Math.round(activeRatio * 100);

  // Radial gauge math (r=44, circumference = 276.46)
  const rGauge = 44;
  const circ = 2 * Math.PI * rGauge;
  const dashLen = (activeRatio * circ).toFixed(1);

  // Velocity spline math
  const velocity = data.monthlyVelocity;
  const maxVal = Math.max(...velocity.map((m) => m.value), 10);
  const niceMax = Math.ceil(maxVal / 25) * 25;
  const peakMonth = velocity.reduce(
    (best, cur) => (cur.value > best.value ? cur : best),
    velocity[0],
  );

  const chartLeft = 368;
  const chartRight = 906;
  const chartTop = 104;
  const chartBottom = 214;
  const chartW = chartRight - chartLeft;
  const chartH = chartBottom - chartTop;

  const points = velocity.map((m, i) => ({
    x:
      chartLeft +
      (velocity.length > 1 ? (i / (velocity.length - 1)) * chartW : chartW / 2),
    y: chartBottom - (m.value / niceMax) * chartH,
    ...m,
  }));

  const peakPt =
    points.find(
      (p) => p.label === peakMonth.label && p.value === peakMonth.value,
    ) ?? points[0];
  const lastPt = points[points.length - 1];
  const { line: splineLine, area: splineArea } = buildMonotoneSpline(
    points,
    chartBottom,
  );

  const barUndertones = points
    .map((p) => {
      const h = Math.max(3, chartBottom - p.y);
      return `<rect x="${(p.x - 7).toFixed(1)}" y="${p.y.toFixed(1)}" width="14" height="${h.toFixed(1)}" rx="3" fill="${p === peakPt ? theme.accent : theme.borderBright}" fill-opacity="${p === peakPt ? "0.22" : "0.14"}"/>`;
    })
    .join("");

  const gridLines = [0, 0.5, 1]
    .map((ratio) => {
      const y = chartBottom - ratio * chartH;
      const tick = Math.round(niceMax * ratio);
      return `
      <line x1="${chartLeft}" y1="${y.toFixed(1)}" x2="${chartRight}" y2="${y.toFixed(1)}" stroke="${theme.gridLine}" stroke-width="1" ${ratio > 0 ? 'stroke-dasharray="3 4"' : ""}/>
      <text x="${chartLeft - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-family="${FONT_MONO}" font-size="9.2" fill="${theme.textMuted}">${tick}</text>`;
    })
    .join("");

  const monthLabels = points
    .map((p) => {
      const isPeak = p === peakPt;
      return `<text x="${p.x.toFixed(1)}" y="232" text-anchor="middle" font-family="${FONT_MONO}" font-size="9.5" font-weight="${isPeak ? "700" : "400"}" fill="${isPeak ? theme.accent : theme.textMuted}">${escapeXml(p.label)}</text>`;
    })
    .join("");

  // Bottom-Left: Polyglot Donut Chart + Legend
  const langs = data.languages.slice(0, 6);
  const totalLang = langs.reduce((sum, l) => sum + l.count, 0) || 1;
  const donutCx = 114;
  const donutCy = 354;
  const donutR = 56;
  let angle = -Math.PI / 2;
  const donutSegments = langs
    .map((l) => {
      const sweep = (l.count / totalLang) * Math.PI * 2;
      const gap = Math.min(0.05, sweep * 0.25);
      const pathD = describeArc(
        donutCx,
        donutCy,
        donutR,
        angle + gap / 2,
        angle + sweep - gap / 2,
      );
      angle += sweep;
      return `<path d="${pathD}" stroke="${l.color}" stroke-width="13" stroke-linecap="round" fill="none"/>`;
    })
    .join("");

  const langLegend = langs
    .map((l, idx) => {
      const y = 302 + idx * 21;
      const pct = ((l.count / totalLang) * 100).toFixed(1);
      return `
      <g transform="translate(204, ${y})">
        <circle cx="4" cy="0" r="3.8" fill="${l.color}"/>
        <text x="16" y="3.8" font-family="${FONT_SANS}" font-size="11.8" font-weight="500" fill="${theme.textPrimary}">${escapeXml(l.name)}</text>
        <text x="234" y="3.8" text-anchor="end" font-family="${FONT_MONO}" font-size="11" font-weight="700" fill="${theme.textPrimary}">${pct}%</text>
        <text x="284" y="3.8" text-anchor="end" font-family="${FONT_MONO}" font-size="10.2" fill="${theme.textMuted}">${formatNumber(l.count)}</text>
      </g>`;
    })
    .join("");

  // Bottom-Right: 5-Axis Engineering Competency Radar Chart
  const langMap = new Map(langs.map((l) => [l.name.toLowerCase(), l.count]));
  const maxL = Math.max(...langs.map((l) => l.count), 1);
  const score = (val, floor = 0.55) =>
    Math.min(0.96, Math.max(floor, floor + (val / maxL) * (0.96 - floor)));

  const radarAxes = [
    { label: "MOBILE", sub: "Flutter/Dart", val: score(langMap.get("dart") ?? 0, 0.72) },
    { label: "BACKEND", sub: "C# / .NET", val: score(langMap.get("c#") ?? 0, 0.70) },
    { label: "APPLIED AI", sub: "Python/RAG", val: score(langMap.get("python") ?? 0, 0.65) },
    { label: "WEB / TS", sub: "React/Node", val: score((langMap.get("javascript") ?? 0) + (langMap.get("typescript") ?? 0), 0.68) },
    { label: "CLOUD / CI", sub: "Docker/Ops", val: 0.78 },
  ];

  const rCx = 730;
  const rCy = 366;
  const rMax = 52;

  const radarRings = [0.33, 0.66, 1]
    .map((scale) => {
      const pts = radarAxes
        .map((_, idx) => {
          const a = -Math.PI / 2 + (idx / radarAxes.length) * Math.PI * 2;
          const p = polar(rCx, rCy, rMax * scale, a);
          return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
        })
        .join(" ");
      return `<polygon points="${pts}" fill="none" stroke="${theme.gridLine}" stroke-width="1"/>`;
    })
    .join("");

  const radarSpokes = radarAxes
    .map((ax, idx) => {
      const a = -Math.PI / 2 + (idx / radarAxes.length) * Math.PI * 2;
      const outer = polar(rCx, rCy, rMax, a);
      const lbl = polar(rCx, rCy, rMax + 20, a);
      const anchor =
        Math.abs(Math.cos(a)) < 0.25
          ? "middle"
          : Math.cos(a) > 0
            ? "start"
            : "end";
      const dy = Math.sin(a) > 0.5 ? 4 : Math.sin(a) < -0.5 ? -2 : 2;
      return `
      <line x1="${rCx}" y1="${rCy}" x2="${outer.x.toFixed(1)}" y2="${outer.y.toFixed(1)}" stroke="${theme.gridLine}" stroke-width="1"/>
      <text x="${lbl.x.toFixed(1)}" y="${(lbl.y + dy).toFixed(1)}" text-anchor="${anchor}" font-family="${FONT_MONO}" font-size="9" font-weight="700" letter-spacing="0.6" fill="${theme.textSecondary}">${ax.label}</text>`;
    })
    .join("");

  const radarPolyPts = radarAxes.map((ax, idx) => {
    const a = -Math.PI / 2 + (idx / radarAxes.length) * Math.PI * 2;
    return polar(rCx, rCy, rMax * ax.val, a);
  });
  const radarPolyStr = radarPolyPts
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
  const radarNodes = radarPolyPts
    .map(
      (p) =>
        `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.2" fill="${theme.cardBg}" stroke="${theme.accent}" stroke-width="1.8"/>`,
    )
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="468" viewBox="0 0 960 468" fill="none" role="img" aria-label="Live Engineering Intelligence Dashboard">
  <defs>
    <linearGradient id="t2-bg-${theme.id}" x1="0" y1="0" x2="960" y2="468" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.bgTop}"/>
      <stop offset="100%" stop-color="${theme.bgBot}"/>
    </linearGradient>
    <linearGradient id="t2-area-${theme.id}" x1="0" y1="${chartTop}" x2="0" y2="${chartBottom}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.accent}" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="${theme.accent}" stop-opacity="0.01"/>
    </linearGradient>
    <linearGradient id="t2-gauge-${theme.id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${theme.accent}"/>
      <stop offset="100%" stop-color="${theme.emerald}"/>
    </linearGradient>
    <linearGradient id="t2-line-${theme.id}" x1="${chartLeft}" y1="0" x2="${chartRight}" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.indigo}"/>
      <stop offset="50%" stop-color="${theme.accent}"/>
      <stop offset="100%" stop-color="${theme.emerald}"/>
    </linearGradient>
  </defs>

  <style>
    @keyframes pulsePt {
      0% { transform: scale(1); opacity: 0.75; }
      75% { transform: scale(2.4); opacity: 0; }
      100% { transform: scale(2.4); opacity: 0; }
    }
    .live-dot-ring {
      transform-box: fill-box;
      transform-origin: center;
      animation: pulsePt 2.8s ease-out infinite;
    }
    @media (prefers-reduced-motion: reduce) {
      .live-dot-ring { animation: none; }
    }
  </style>

  <!-- Outer Frame -->
  <rect x="1" y="1" width="958" height="466" rx="18" fill="url(#t2-bg-${theme.id})" stroke="${theme.border}" stroke-width="1"/>

  <!-- Section Header -->
  <rect x="32" y="23" width="8" height="8" rx="2" fill="${theme.accent}"/>
  <text x="48" y="31" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.6" fill="${theme.textPrimary}">01 / ENGINEERING TELEMETRY &amp; VELOCITY</text>
  <text x="928" y="31" text-anchor="end" font-family="${FONT_MONO}" font-size="10" letter-spacing="0.8" fill="${theme.textMuted}">GITHUB GRAPHQL v4  ·  PUBLIC &amp; PRIVATE REPOSITORIES</text>

  <!-- TOP-LEFT CARD: Consistency Gauge + Key Metrics -->
  <rect x="32" y="50" width="280" height="196" rx="14" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
  <rect x="50" y="50.5" width="48" height="2" rx="1" fill="${theme.emerald}"/>
  <text x="50" y="75" font-family="${FONT_MONO}" font-size="10" font-weight="700" letter-spacing="1.1" fill="${theme.textSecondary}">CONSISTENCY INDEX</text>

  <!-- Radial Consistency Ring -->
  <g transform="translate(106, 150)">
    <circle cx="0" cy="0" r="${rGauge}" stroke="${theme.trackBg}" stroke-width="9" fill="none"/>
    <circle cx="0" cy="0" r="${rGauge}" stroke="url(#t2-gauge-${theme.id})" stroke-width="9" stroke-linecap="round" stroke-dasharray="${dashLen} ${circ.toFixed(1)}" transform="rotate(-90)" fill="none"/>
    <text x="0" y="4" text-anchor="middle" font-family="${FONT_SANS}" font-size="22" font-weight="800" fill="${theme.textPrimary}">${activePct}%</text>
    <text x="0" y="19" text-anchor="middle" font-family="${FONT_MONO}" font-size="8.5" font-weight="600" letter-spacing="0.6" fill="${theme.textMuted}">ACTIVE YEAR</text>
  </g>

  <!-- Right Mini Stats inside Consistency Card -->
  <g transform="translate(174, 100)">
    <text x="0" y="12" font-family="${FONT_MONO}" font-size="8.6" fill="${theme.textMuted}">DAILY AVERAGE</text>
    <text x="0" y="29" font-family="${FONT_SANS}" font-size="16" font-weight="700" fill="${theme.textPrimary}">~${dailyAvg} / day</text>

    <line x1="0" y1="40" x2="116" y2="40" stroke="${theme.borderSubtle}" stroke-width="1"/>
    <text x="0" y="56" font-family="${FONT_MONO}" font-size="8.6" fill="${theme.textMuted}">PEAK SINGLE DAY</text>
    <text x="0" y="73" font-family="${FONT_SANS}" font-size="16" font-weight="700" fill="${theme.accent}">${data.bestDay} commits</text>

    <line x1="0" y1="84" x2="116" y2="84" stroke="${theme.borderSubtle}" stroke-width="1"/>
    <text x="0" y="100" font-family="${FONT_MONO}" font-size="8.6" fill="${theme.textMuted}">PULL REQUESTS</text>
    <text x="0" y="117" font-family="${FONT_SANS}" font-size="16" font-weight="700" fill="${theme.emerald}">${data.pullRequests} shipped</text>
  </g>

  <!-- TOP-RIGHT CARD: 12-Month Dual-Layer Velocity Spline -->
  <rect x="328" y="50" width="600" height="196" rx="14" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
  <rect x="348" y="50.5" width="54" height="2" rx="1" fill="${theme.accent}"/>
  <text x="348" y="75" font-family="${FONT_MONO}" font-size="10" font-weight="700" letter-spacing="1.1" fill="${theme.textSecondary}">12-MONTH CONTRIBUTION VELOCITY</text>
  <rect x="782" y="61" width="128" height="21" rx="6" fill="${theme.pillBg}" stroke="${theme.borderSubtle}" stroke-width="1"/>
  <text x="846" y="75" text-anchor="middle" font-family="${FONT_MONO}" font-size="9.5" font-weight="700" fill="${theme.accent}">PEAK: ${escapeXml(peakMonth.label.toUpperCase())} (${peakMonth.value})</text>

  ${gridLines}
  ${barUndertones}
  <path d="${splineArea}" fill="url(#t2-area-${theme.id})"/>
  <path d="${splineLine}" stroke="url(#t2-line-${theme.id})" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>

  <circle cx="${peakPt.x.toFixed(1)}" cy="${peakPt.y.toFixed(1)}" r="4" fill="${theme.cardBg}" stroke="${theme.accent}" stroke-width="2.2"/>
  <circle cx="${lastPt.x.toFixed(1)}" cy="${lastPt.y.toFixed(1)}" r="4.8" fill="${theme.emerald}" fill-opacity="0.35" class="live-dot-ring"/>
  <circle cx="${lastPt.x.toFixed(1)}" cy="${lastPt.y.toFixed(1)}" r="3.6" fill="${theme.emerald}"/>
  ${monthLabels}

  <!-- BOTTOM-LEFT CARD: Polyglot Donut Chart & Weighted Breakdown -->
  <rect x="32" y="262" width="484" height="184" rx="14" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
  <rect x="50" y="262.5" width="48" height="2" rx="1" fill="${theme.indigo}"/>
  <text x="50" y="286" font-family="${FONT_MONO}" font-size="10" font-weight="700" letter-spacing="1.1" fill="${theme.textSecondary}">POLYGLOT FOOTPRINT</text>
  <text x="496" y="286" text-anchor="end" font-family="${FONT_MONO}" font-size="9.2" fill="${theme.textMuted}">COMMITS · PUBLIC + PRIVATE</text>

  <!-- Donut Ring -->
  <circle cx="${donutCx}" cy="${donutCy}" r="${donutR}" stroke="${theme.trackBg}" stroke-width="13" fill="none"/>
  ${donutSegments}
  <text x="${donutCx}" y="${donutCy - 2}" text-anchor="middle" font-family="${FONT_SANS}" font-size="19" font-weight="800" fill="${theme.textPrimary}">${langs.length}</text>
  <text x="${donutCx}" y="${donutCy + 13}" text-anchor="middle" font-family="${FONT_MONO}" font-size="8.2" font-weight="600" letter-spacing="0.6" fill="${theme.textMuted}">LANGUAGES</text>

  ${langLegend}

  <!-- BOTTOM-RIGHT CARD: 5-Axis Engineering Radar -->
  <rect x="532" y="262" width="396" height="184" rx="14" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
  <rect x="552" y="262.5" width="48" height="2" rx="1" fill="${theme.violet}"/>
  <text x="552" y="286" font-family="${FONT_MONO}" font-size="10" font-weight="700" letter-spacing="1.1" fill="${theme.textSecondary}">ENGINEERING RADAR</text>
  <text x="908" y="286" text-anchor="end" font-family="${FONT_MONO}" font-size="9.2" fill="${theme.textMuted}">5-DOMAIN VECTOR</text>

  ${radarRings}
  ${radarSpokes}
  <polygon points="${radarPolyStr}" fill="${theme.radarFill}" stroke="${theme.accent}" stroke-width="2" stroke-linejoin="round"/>
  ${radarNodes}
</svg>
`;
}

function renderArchitectureSvg(theme) {
  // Living 3-Tier Distributed Systems Topology Diagram with Animated Data Flows
  const node = (x, y, w, h, title, sub, color, iconSvg) => `
    <g transform="translate(${x}, ${y})">
      <rect width="${w}" height="${h}" rx="11" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
      <rect x="0.5" y="12" width="2.8" height="${h - 24}" rx="1.4" fill="${color}"/>
      <rect x="12" y="${Math.round((h - 28) / 2)}" width="28" height="28" rx="7" fill="${theme.pillBg}" stroke="${theme.borderSubtle}" stroke-width="1"/>
      <g transform="translate(18, ${Math.round((h - 16) / 2)})">${iconSvg(color)}</g>
      <text x="50" y="${Math.round(h / 2) - 2}" font-family="${FONT_SANS}" font-size="12.5" font-weight="700" fill="${theme.textPrimary}">${escapeXml(title)}</text>
      <text x="50" y="${Math.round(h / 2) + 13}" font-family="${FONT_MONO}" font-size="9.2" fill="${theme.textMuted}">${escapeXml(sub)}</text>
    </g>`;

  const iconMobile = (c) =>
    `<rect x="3" y="1" width="10" height="14" rx="2" stroke="${c}" stroke-width="1.5" fill="none"/><circle cx="8" cy="12" r="1" fill="${c}"/>`;
  const iconWeb = (c) =>
    `<circle cx="8" cy="8" r="6" stroke="${c}" stroke-width="1.4" fill="none"/><ellipse cx="8" cy="8" rx="2.8" ry="6" stroke="${c}" stroke-width="1.2" fill="none"/><line x1="2" y1="8" x2="14" y2="8" stroke="${c}" stroke-width="1.2"/>`;
  const iconApi = (c) =>
    `<path d="M 3 5 L 8 2 L 13 5 L 13 11 L 8 14 L 3 11 Z" stroke="${c}" stroke-width="1.4" fill="none"/><circle cx="8" cy="8" r="2" fill="${c}"/>`;
  const iconNode = (c) =>
    `<path d="M 4 4 L 8 8 L 4 12 M 9 12 L 13 12" stroke="${c}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  const iconAi = (c) =>
    `<path d="M 8 1 L 9.8 6.2 L 15 8 L 9.8 9.8 L 8 15 L 6.2 9.8 L 1 8 L 6.2 6.2 Z" stroke="${c}" stroke-width="1.3" fill="${c}" fill-opacity="0.22"/>`;
  const iconDb = (c) =>
    `<ellipse cx="8" cy="4" rx="5.5" ry="2.2" stroke="${c}" stroke-width="1.4" fill="none"/><path d="M 2.5 4 L 2.5 12 C 2.5 13.3 5 14.2 8 14.2 C 11 14.2 13.5 13.3 13.5 12 L 13.5 4" stroke="${c}" stroke-width="1.4" fill="none"/><path d="M 2.5 8 C 2.5 9.3 5 10.2 8 10.2 C 11 10.2 13.5 9.3 13.5 8" stroke="${c}" stroke-width="1.2" fill="none"/>`;
  const iconCloud = (c) =>
    `<path d="M 4.5 12.5 L 12 12.5 C 13.7 12.5 14.8 11.4 14.8 9.9 C 14.8 8.5 13.8 7.5 12.4 7.4 C 12 5 10 3.5 7.8 3.5 C 5.5 3.5 3.8 5.2 3.5 7.5 C 2.2 7.8 1.2 8.9 1.2 10.2 C 1.2 11.5 2.5 12.5 4.5 12.5 Z" stroke="${c}" stroke-width="1.4" fill="none"/>`;
  const iconCi = (c) =>
    `<circle cx="4" cy="4" r="2.2" stroke="${c}" stroke-width="1.4" fill="none"/><circle cx="12" cy="12" r="2.2" stroke="${c}" stroke-width="1.4" fill="none"/><path d="M 4 6.2 L 4 10 C 4 11.2 5 12 6.5 12 L 9.8 12" stroke="${c}" stroke-width="1.4" fill="none"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="352" viewBox="0 0 960 352" fill="none" role="img" aria-label="Distributed Systems Architecture Blueprint">
  <defs>
    <linearGradient id="a2-bg-${theme.id}" x1="0" y1="0" x2="960" y2="352" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.bgTop}"/>
      <stop offset="100%" stop-color="${theme.bgBot}"/>
    </linearGradient>
    <pattern id="a2-dots-${theme.id}" width="22" height="22" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="0.9" fill="${theme.gridDot}" fill-opacity="${theme.gridDotOpacity}"/>
    </pattern>
  </defs>

  <style>
    @keyframes flowPacket {
      from { stroke-dashoffset: 64; }
      to { stroke-dashoffset: 0; }
    }
    .flow-fast {
      stroke-dasharray: 6 10;
      animation: flowPacket 2.4s linear infinite;
    }
    .flow-med {
      stroke-dasharray: 5 11;
      animation: flowPacket 3.2s linear infinite;
    }
    @media (prefers-reduced-motion: reduce) {
      .flow-fast, .flow-med { animation: none; }
    }
  </style>

  <!-- Outer Architectural Frame -->
  <rect x="1" y="1" width="958" height="350" rx="18" fill="url(#a2-bg-${theme.id})"/>
  <rect x="1" y="1" width="958" height="350" rx="18" fill="url(#a2-dots-${theme.id})" stroke="${theme.border}" stroke-width="1"/>

  <!-- Section Header -->
  <rect x="32" y="23" width="8" height="8" rx="2" fill="${theme.indigo}"/>
  <text x="48" y="31" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.6" fill="${theme.textPrimary}">02 / SYSTEMS ARCHITECTURE &amp; TECHNOLOGY TOPOLOGY</text>
  <text x="928" y="31" text-anchor="end" font-family="${FONT_MONO}" font-size="10" letter-spacing="0.8" fill="${theme.textMuted}">END-TO-END PRODUCTION STACK</text>

  <!-- Tier Zone Backgrounds -->
  <rect x="32" y="52" width="236" height="234" rx="14" fill="${theme.cardBgAlt}" fill-opacity="0.72" stroke="${theme.borderSubtle}" stroke-width="1" stroke-dasharray="4 4"/>
  <text x="48" y="72" font-family="${FONT_MONO}" font-size="9.2" font-weight="700" letter-spacing="1.2" fill="${theme.accent}">TIER 01 // CLIENTS &amp; EDGE</text>

  <rect x="348" y="52" width="264" height="234" rx="14" fill="${theme.cardBgAlt}" fill-opacity="0.72" stroke="${theme.borderSubtle}" stroke-width="1" stroke-dasharray="4 4"/>
  <text x="364" y="72" font-family="${FONT_MONO}" font-size="9.2" font-weight="700" letter-spacing="1.2" fill="${theme.indigo}">TIER 02 // SERVICES &amp; AI CORE</text>

  <rect x="692" y="52" width="236" height="234" rx="14" fill="${theme.cardBgAlt}" fill-opacity="0.72" stroke="${theme.borderSubtle}" stroke-width="1" stroke-dasharray="4 4"/>
  <text x="708" y="72" font-family="${FONT_MONO}" font-size="9.2" font-weight="700" letter-spacing="1.2" fill="${theme.emerald}">TIER 03 // DATA &amp; CLOUD</text>

  <!-- Animated Inter-Tier Signal Paths (Tier 1 -> Tier 2) -->
  <path d="M 254 128 C 300 128, 314 114, 362 114" stroke="${theme.border}" stroke-width="1.3" fill="none"/>
  <path d="M 254 128 C 300 128, 314 114, 362 114" stroke="${theme.accent}" stroke-width="1.6" fill="none" class="flow-fast"/>

  <path d="M 254 128 C 304 128, 314 178, 362 178" stroke="${theme.border}" stroke-width="1.2" fill="none"/>
  <path d="M 254 128 C 304 128, 314 178, 362 178" stroke="${theme.indigo}" stroke-width="1.4" stroke-opacity="0.8" fill="none" class="flow-med"/>

  <path d="M 254 222 C 300 222, 314 178, 362 178" stroke="${theme.border}" stroke-width="1.3" fill="none"/>
  <path d="M 254 222 C 300 222, 314 178, 362 178" stroke="${theme.accent}" stroke-width="1.6" fill="none" class="flow-fast"/>

  <path d="M 254 222 C 300 222, 314 242, 362 242" stroke="${theme.border}" stroke-width="1.3" fill="none"/>
  <path d="M 254 222 C 300 222, 314 242, 362 242" stroke="${theme.violet}" stroke-width="1.5" fill="none" class="flow-med"/>

  <!-- Protocol Callout Pill T1->T2 -->
  <rect x="275" y="164" width="66" height="18" rx="5" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
  <text x="308" y="176" text-anchor="middle" font-family="${FONT_MONO}" font-size="8.2" font-weight="700" fill="${theme.textMuted}">REST/GQL</text>

  <!-- Animated Inter-Tier Signal Paths (Tier 2 -> Tier 3) -->
  <path d="M 598 114 C 646 114, 658 114, 706 114" stroke="${theme.border}" stroke-width="1.3" fill="none"/>
  <path d="M 598 114 C 646 114, 658 114, 706 114" stroke="${theme.emerald}" stroke-width="1.6" fill="none" class="flow-fast"/>

  <path d="M 598 178 C 646 178, 658 178, 706 178" stroke="${theme.border}" stroke-width="1.3" fill="none"/>
  <path d="M 598 178 C 646 178, 658 178, 706 178" stroke="${theme.accent}" stroke-width="1.6" fill="none" class="flow-fast"/>

  <path d="M 598 242 C 646 242, 658 114, 706 114" stroke="${theme.border}" stroke-width="1.2" fill="none"/>
  <path d="M 598 242 C 646 242, 658 114, 706 114" stroke="${theme.violet}" stroke-width="1.4" stroke-opacity="0.8" fill="none" class="flow-med"/>

  <path d="M 598 242 C 646 242, 658 242, 706 242" stroke="${theme.border}" stroke-width="1.3" fill="none"/>
  <path d="M 598 242 C 646 242, 658 242, 706 242" stroke="${theme.amber}" stroke-width="1.5" fill="none" class="flow-med"/>

  <!-- Protocol Callout Pill T2->T3 -->
  <rect x="619" y="164" width="66" height="18" rx="5" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
  <text x="652" y="176" text-anchor="middle" font-family="${FONT_MONO}" font-size="8.2" font-weight="700" fill="${theme.textMuted}">SQL/OCI</text>

  <!-- TIER 01 NODES -->
  ${node(46, 94, 208, 68, "Flutter · Dart", "iOS · Android · Cross-Platform", "#00C4B8", iconMobile)}
  ${node(46, 188, 208, 68, "React · TypeScript", "Modern Web UI · JS/TS", "#38BDF8", iconWeb)}

  <!-- TIER 02 NODES -->
  ${node(362, 86, 236, 56, "C# · .NET Core", "Clean Architecture · APIs", "#22C55E", iconApi)}
  ${node(362, 150, 236, 56, "Node.js · Java · C++", "Runtime · Systems · Tooling", "#818CF8", iconNode)}
  ${node(362, 214, 236, 56, "Python · RAG Engine", "Applied AI · Retrieval Pipelines", "#A78BFA", iconAi)}

  <!-- TIER 03 NODES -->
  ${node(706, 86, 208, 56, "PostgreSQL · MySQL", "Relational Modeling · Indexing", "#3B82F6", iconDb)}
  ${node(706, 150, 208, 56, "Docker · Multi-Cloud", "AWS · Azure · Google Cloud", "#34D399", iconCloud)}
  ${node(706, 214, 208, 56, "GitHub Actions", "Automated CI/CD · Telemetry", "#FBBF24", iconCi)}

  <!-- Bottom Language / Foundation Ribbon -->
  <line x1="32" y1="306" x2="928" y2="306" stroke="${theme.borderSubtle}" stroke-width="1"/>
  <text x="32" y="328" font-family="${FONT_MONO}" font-size="9.5" font-weight="600" letter-spacing="0.8" fill="${theme.textMuted}">CORE LANGUAGES: DART · C# · PYTHON · TYPESCRIPT · JAVASCRIPT · JAVA · C++</text>
  <text x="928" y="328" text-anchor="end" font-family="${FONT_MONO}" font-size="9.5" font-weight="700" letter-spacing="1" fill="${theme.accent}">DESIGN → BUILD → OBSERVE → SHIP</text>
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

  const cards = tracks
    .map((item, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 32 + col * 456;
      const y = 54 + row * 120;
      const lines = wrapText(item.summary, 56, 2);
      const repoX = Math.round(34 + Math.max(30, item.language.length * 6.5 + 10));

      const badgeColor =
        item.visibility === "OPEN SOURCE" || item.visibility === "PUBLIC REPO"
          ? theme.emerald
          : item.visibility === "COLLAB"
            ? theme.violet
            : theme.textSecondary;

      return `
      <g transform="translate(${x}, ${y})">
        <rect width="440" height="106" rx="14" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
        <rect x="20" y="0.5" width="46" height="2" rx="1" fill="${item.color}"/>
        <text x="20" y="30" font-family="${FONT_SANS}" font-size="14" font-weight="700" fill="${theme.textPrimary}">${escapeXml(truncate(item.name, 34))}</text>
        <rect x="330" y="14" width="92" height="21" rx="6" fill="${theme.pillBg}" stroke="${theme.borderSubtle}" stroke-width="1"/>
        <text x="376" y="28" text-anchor="middle" font-family="${FONT_MONO}" font-size="8.6" font-weight="700" letter-spacing="0.6" fill="${badgeColor}">${escapeXml(item.visibility)}</text>

        <text x="20" y="52" font-family="${FONT_SANS}" font-size="11.8" fill="${theme.textSecondary}">${escapeXml(lines[0] ?? "")}</text>
        <text x="20" y="69" font-family="${FONT_SANS}" font-size="11.8" fill="${theme.textSecondary}">${escapeXml(lines[1] ?? "")}</text>

        <circle cx="24" cy="89" r="3.6" fill="${item.color}"/>
        <text x="34" y="92.5" font-family="${FONT_MONO}" font-size="10.2" font-weight="700" fill="${theme.textPrimary}">${escapeXml(item.language)}</text>
        <text x="${repoX}" y="92.5" font-family="${FONT_MONO}" font-size="10.2" fill="${theme.textMuted}">· ${escapeXml(truncate(item.repo, 24))}</text>
        <text x="422" y="92.5" text-anchor="end" font-family="${FONT_MONO}" font-size="10.2" font-weight="700" fill="${theme.accent}">${escapeXml(item.metric)}</text>
      </g>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="300" viewBox="0 0 960 300" fill="none" role="img" aria-label="Selected Engineering Tracks and Systems">
  <defs>
    <linearGradient id="s2-bg-${theme.id}" x1="0" y1="0" x2="960" y2="300" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.bgTop}"/>
      <stop offset="100%" stop-color="${theme.bgBot}"/>
    </linearGradient>
  </defs>

  <rect x="1" y="1" width="958" height="298" rx="18" fill="url(#s2-bg-${theme.id})" stroke="${theme.border}" stroke-width="1"/>
  <rect x="32" y="23" width="8" height="8" rx="2" fill="${theme.emerald}"/>
  <text x="48" y="31" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.6" fill="${theme.textPrimary}">03 / SELECTED ENGINEERING TRACKS &amp; SYSTEMS</text>
  <text x="928" y="31" text-anchor="end" font-family="${FONT_MONO}" font-size="10" letter-spacing="0.8" fill="${theme.textMuted}">PINNED REPOSITORIES  ·  PRIVATE ENGINEERING LABS</text>

  ${cards}
</svg>
`;
}

function renderContribHeaderSvg(theme) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="44" viewBox="0 0 960 44" fill="none" role="img" aria-label="Contribution Skyline Section Header">
  <rect x="1" y="1" width="958" height="42" rx="12" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
  <rect x="20" y="18" width="8" height="8" rx="2" fill="${theme.amber}"/>
  <text x="36" y="26" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.6" fill="${theme.textPrimary}">04 / 3D CONTRIBUTION SKYLINE &amp; ACTIVITY TRACE</text>
  <text x="940" y="26" text-anchor="end" font-family="${FONT_MONO}" font-size="10" letter-spacing="0.8" fill="${theme.textMuted}">DAILY AUTOMATED RENDER · ADAPTIVE THEME</text>
</svg>
`;
}

function renderFooterSvg(config, theme, syncedDate) {
  const { identity } = config;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="72" viewBox="0 0 960 72" fill="none" role="img" aria-label="Profile Engineering Signature">
  <defs>
    <linearGradient id="f2-bg-${theme.id}" x1="0" y1="0" x2="960" y2="72" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.bgTop}"/>
      <stop offset="100%" stop-color="${theme.bgBot}"/>
    </linearGradient>
    <linearGradient id="f2-wave-${theme.id}" x1="470" y1="0" x2="730" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.accent}" stop-opacity="0"/>
      <stop offset="45%" stop-color="${theme.accent}" stop-opacity="0.9"/>
      <stop offset="75%" stop-color="${theme.emerald}" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="${theme.emerald}" stop-opacity="0"/>
    </linearGradient>
  </defs>

  <style>
    @keyframes waveFlow {
      from { stroke-dashoffset: 52; }
      to { stroke-dashoffset: 0; }
    }
    .f2-signal {
      stroke-dasharray: 8 8;
      animation: waveFlow 2.8s linear infinite;
    }
    @media (prefers-reduced-motion: reduce) {
      .f2-signal { animation: none; }
    }
  </style>

  <rect x="1" y="1" width="958" height="70" rx="14" fill="url(#f2-bg-${theme.id})" stroke="${theme.border}" stroke-width="1"/>
  <circle cx="28" cy="29" r="3.2" fill="${theme.emerald}"/>
  <text x="42" y="33" font-family="${FONT_MONO}" font-size="11" font-weight="700" letter-spacing="1.2" fill="${theme.textPrimary}">${escapeXml(identity.name.toUpperCase())}  ·  @${escapeXml(identity.handle.toUpperCase())}</text>
  <text x="42" y="51" font-family="${FONT_SANS}" font-size="11.2" fill="${theme.textMuted}">Self-hosted vector telemetry rendered deterministically via Node.js &amp; GitHub Actions</text>

  <path d="M 480 36 L 544 36 L 556 22 L 568 50 L 580 26 L 592 42 L 604 36 L 728 36" stroke="url(#f2-wave-${theme.id})" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none" class="f2-signal"/>

  <text x="932" y="32" text-anchor="end" font-family="${FONT_MONO}" font-size="10.5" font-weight="700" fill="${theme.accent}">${escapeXml(identity.location.toUpperCase())} · ${escapeXml(identity.utcOffset)}</text>
  <text x="932" y="50" text-anchor="end" font-family="${FONT_MONO}" font-size="9.6" fill="${theme.textMuted}">BUILD ${escapeXml(syncedDate)}</text>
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
      width: 168,
      accent: theme.accent,
      icon: (c) =>
        `<rect x="1" y="1" width="14" height="14" rx="2.5" stroke="${c}" stroke-width="1.4" fill="none"/><circle cx="4.8" cy="4.8" r="1.1" fill="${c}"/><line x1="4.8" y1="7.2" x2="4.8" y2="11.8" stroke="${c}" stroke-width="1.5" stroke-linecap="round"/><path d="M 7.8 11.8 L 7.8 7.5 C 7.8 6.8 8.4 6.5 9.2 6.5 C 10.2 6.5 11.2 7.1 11.2 8.4 L 11.2 11.8" stroke="${c}" stroke-width="1.5" stroke-linecap="round" fill="none"/>`,
    },
    {
      id: "email",
      label: "Email",
      title: "Email",
      sub: "trungnamnguyen456",
      width: 218,
      accent: theme.emerald,
      icon: (c) =>
        `<rect x="1" y="2.5" width="14" height="11" rx="2" stroke="${c}" stroke-width="1.4" fill="none"/><path d="M 2 4 L 8 8.5 L 14 4" stroke="${c}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
    },
    {
      id: "discord",
      label: "Discord",
      title: "Discord",
      sub: "Community",
      width: 178,
      accent: theme.indigo,
      icon: (c) =>
        `<path d="M 3 4.2 C 5.8 2.8 10.2 2.8 13 4.2 L 14.4 11.2 C 12.6 12.6 10.8 13 9.8 13 L 9 11.6 M 13 4.2 M 3 4.2 L 1.6 11.2 C 3.4 12.6 5.2 13 6.2 13 L 7 11.6" stroke="${c}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="5.8" cy="8.4" r="1.1" fill="${c}"/><circle cx="10.2" cy="8.4" r="1.1" fill="${c}"/>`,
    },
    {
      id: "instagram",
      label: "Instagram",
      title: "Instagram",
      sub: "@apirl._s1xteen_",
      width: 218,
      accent: theme.violet,
      icon: (c) =>
        `<rect x="1.5" y="1.5" width="13" height="13" rx="3.5" stroke="${c}" stroke-width="1.4" fill="none"/><circle cx="8" cy="8" r="3" stroke="${c}" stroke-width="1.4" fill="none"/><circle cx="11.6" cy="4.4" r="0.9" fill="${c}"/>`,
    },
  ];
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
        `[telemetry] Live GraphQL sync succeeded (${telemetry.annualContributions} contributions).`,
      );
    } catch (err) {
      console.warn(
        `[telemetry] Live GraphQL sync failed (${err.message}); using verified local snapshot.`,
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
        renderArchitectureSvg(theme),
        "utf8",
      ),
      writeFile(
        path.join(OUTPUT_DIR, `showcase-${theme.id}.svg`),
        renderShowcaseSvg(config, telemetry, theme),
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

  console.log(`[telemetry] Rendered 20 v2 dual-theme SVGs into ${OUTPUT_DIR}`);
}

main().catch((error) => {
  console.error("[telemetry] Fatal error:", error);
  process.exit(1);
});
