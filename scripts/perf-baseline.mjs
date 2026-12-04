#!/usr/bin/env node
/**
 * Phase 0 HTTP baseline.
 *
 * Measures repeated request TTFB, total time, payload size and Server-Timing
 * for a running app. Uses Node built-ins only.
 *
 * Usage:
 *   node scripts/perf-baseline.mjs --base-url http://127.0.0.1:3100
 *
 * Authenticated routes redirect to /login without a signed-in browser session,
 * which is reported as a redirect — never as a successful authenticated
 * measurement. This harness never accepts, stores or forwards credentials.
 *
 * The optional Supabase probe measures network round-trips only. It is not a
 * substitute for an authenticated page or query measurement.
 */

import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";

const args = process.argv.slice(2);
const has = (name) => args.includes(`--${name}`);
const arg = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : fallback;
};

function loadEnv(file) {
  if (!fs.existsSync(file)) return {};
  const out = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[match[1]] = value;
  }
  return out;
}

const env = { ...loadEnv(".env.local"), ...process.env };

const baseUrl = (arg("base-url", "http://127.0.0.1:3100")).replace(/\/$/, "");
const sampleCount = Number(arg("samples", "7"));
const outFile = arg("out", "docs/verification/perf-phase0.json");
const routes = (
  arg(
    "routes",
    "/login,/offline,/,/purchases,/ledger,/payments,/stores,/reports,/purchases/new,/settings",
  ) || ""
)
  .split(",")
  .map((route) => route.trim())
  .filter(Boolean);

const round = (value) => Math.round(value * 10) / 10;

function stats(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const sum = sorted.reduce((total, value) => total + value, 0);
  const at = (p) => sorted[Math.min(n - 1, Math.max(0, Math.ceil(p * n) - 1))];
  const median =
    n % 2 === 0
      ? (sorted[n / 2 - 1] + sorted[n / 2]) / 2
      : sorted[(n - 1) / 2];
  return {
    n,
    min: round(sorted[0]),
    median: round(median),
    p95: round(at(0.95)),
    max: round(sorted[n - 1]),
    mean: round(sum / n),
  };
}

function parseServerTiming(value) {
  if (!value) return {};
  const out = {};
  for (const part of value.split(",")) {
    const [rawName, ...params] = part.trim().split(";");
    const dur = params.find((param) => param.trim().startsWith("dur="));
    if (dur) out[rawName.trim()] = Number(dur.split("=")[1]);
  }
  return out;
}

async function probe(url) {
  const startedAt = performance.now();
  const response = await fetch(url, {
    redirect: "manual",
    cache: "no-store",
    headers: {
      "user-agent": "gt-perf-baseline/1.0",
    },
  });
  const ttfb = performance.now() - startedAt;
  const body = await response.arrayBuffer();
  const total = performance.now() - startedAt;

  return {
    status: response.status,
    location: response.headers.get("location"),
    bytes: body.byteLength,
    ttfb: round(ttfb),
    total: round(total),
    serverTiming: parseServerTiming(response.headers.get("server-timing")),
  };
}

async function runRoute(route) {
  const samples = [];
  for (let index = 0; index < sampleCount; index += 1) {
    samples.push({
      ...(await probe(`${baseUrl}${route}`)),
      phase: index === 0 ? "first" : "warm",
    });
  }

  const warm = samples.filter((sample) => sample.phase === "warm");
  return {
    route,
    status: samples[0].status,
    location: samples[0].location,
    bytes: samples[0].bytes,
    first: {
      ttfb: samples[0].ttfb,
      total: samples[0].total,
      serverTiming: samples[0].serverTiming,
    },
    warm: {
      ttfb: stats(warm.map((sample) => sample.ttfb)),
      total: stats(warm.map((sample) => sample.total)),
      serverTiming: samples[samples.length - 1].serverTiming,
    },
    samples,
  };
}

async function runSupabaseProbe() {
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;

  const endpoints = [
    { label: "auth_health", url: `${url.replace(/\/$/, "")}/auth/v1/health` },
    {
      label: "rest_stores_head",
      url: `${url.replace(/\/$/, "")}/rest/v1/stores?select=id&limit=1`,
    },
  ];

  const results = [];
  for (const endpoint of endpoints) {
    const durations = [];
    let status = null;
    for (let index = 0; index < sampleCount; index += 1) {
      const startedAt = performance.now();
      try {
        const response = await fetch(endpoint.url, {
          headers: {
            apikey: key,
            authorization: `Bearer ${key}`,
          },
        });
        await response.arrayBuffer();
        status = response.status;
      } catch (error) {
        status = `error:${error instanceof Error ? error.message : "unknown"}`;
      }
      durations.push(performance.now() - startedAt);
    }
    results.push({ label: endpoint.label, status, rtt: stats(durations) });
  }
  return results;
}

const report = {
  generatedAt: new Date().toISOString(),
  environment: {
    node: process.version,
    platform: `${process.platform} ${process.arch}`,
    baseUrl,
    samplesPerRoute: sampleCount,
    perfInstrumentationEnabled: env.PERF_INSTRUMENTATION === "1",
  },
  routes: [],
  supabase: null,
};

for (const route of routes) {
  const result = await runRoute(route);
  report.routes.push(result);
  const first = result.first.ttfb;
  const warm = result.warm.ttfb;
  console.log(
    `${route.padEnd(18)} status=${String(result.status).padEnd(3)} ` +
      `first=${String(first).padStart(7)}ms warm(med/p95/max)=` +
      `${String(warm.median).padStart(7)}/${String(warm.p95).padStart(7)}/${String(warm.max).padStart(7)}ms ` +
      `bytes=${result.bytes}` +
      (result.location ? ` -> ${result.location}` : ""),
  );
}

if (!has("no-supabase")) {
  report.supabase = await runSupabaseProbe();
  if (report.supabase) {
    for (const probeResult of report.supabase) {
      console.log(
        `supabase ${probeResult.label.padEnd(18)} status=${probeResult.status} ` +
          `rtt(med/p95)=${probeResult.rtt.median}/${probeResult.rtt.p95}ms`,
      );
    }
  }
}

const outputPath = path.resolve(outFile);
fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
console.log(`\nWrote ${path.relative(process.cwd(), outputPath)}`);
