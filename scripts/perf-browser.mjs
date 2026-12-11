#!/usr/bin/env node
/**
 * Phase 0 browser baseline (raw Chrome DevTools Protocol, no dependencies).
 *
 * Read-only: it navigates, clicks in-app links and types into the search box.
 * It never submits a form, creates, edits or deletes data.
 *
 * Auth:
 *   --interactive  opens a visible browser with a fresh temporary profile at
 *                  /login, waits for you to sign in manually, then measures in
 *                  that same live context. It never reads or exports cookies.
 *                  At the end it signs out through the app UI and deletes the
 *                  temporary profile.
 *   --no-auth      public routes only; no sign-in.
 *
 * Examples:
 *   node scripts/perf-browser.mjs --interactive \
 *     --base-url http://localhost:3000 \
 *     --runs 5 --out /tmp/grocery-perf.json
 *
 * Nothing here prints cookie values, tokens, user ids or row data.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const CHROME =
  process.env.GT_CHROME ||
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const args = process.argv.slice(2);
const has = (name) => args.includes(`--${name}`);
const arg = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : fallback;
};

const rawBaseUrl = arg("base-url");
if (!rawBaseUrl) {
  console.error(
    "Missing --base-url. Example: node scripts/perf-browser.mjs --interactive --base-url http://localhost:3000",
  );
  process.exit(1);
}

const baseUrl = rawBaseUrl.replace(/\/$/, "");
const runs = Number(arg("runs", "5"));
const outFile = arg("out", "perf-browser.json");
const interactive = has("interactive");
const headed = interactive || has("headed");
const viewport = arg("viewport", "mobile");
const port = Number(arg("port", "9336"));
const loginTimeoutMs = Number(arg("login-timeout", "300")) * 1000;

const round = (value) => Math.round(value * 10) / 10;

function stats(values) {
  const clean = values.filter((value) => Number.isFinite(value));
  if (!clean.length) return null;
  const sorted = [...clean].sort((a, b) => a - b);
  const n = sorted.length;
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
    mean: round(clean.reduce((total, value) => total + value, 0) / n),
  };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function connect(url) {
  const socket = new WebSocket(url);
  let id = 0;
  const pending = new Map();
  const listeners = new Map();
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
      return;
    }
    const handlers = listeners.get(message.method);
    if (handlers) for (const handler of handlers) handler(message.params);
  });
  return new Promise((resolve, reject) => {
    socket.addEventListener("open", () => {
      resolve({
        send(method, params = {}) {
          id += 1;
          const current = id;
          socket.send(JSON.stringify({ id: current, method, params }));
          return new Promise((res, rej) =>
            pending.set(current, { resolve: res, reject: rej }),
          );
        },
        on(method, handler) {
          const list = listeners.get(method) ?? [];
          list.push(handler);
          listeners.set(method, list);
        },
        close() {
          socket.close();
        },
      });
    });
    socket.addEventListener("error", reject);
  });
}

async function json(url, attempts = 60) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return await response.json();
    } catch {
      // still starting
    }
    await sleep(250);
  }
  throw new Error(`CDP endpoint unavailable: ${url}`);
}

const INIT_SCRIPT = `
(() => {
  const lab = window.__GT_LAB__ = {
    lcp: 0, cls: 0, longtasks: [], clicks: [], route: [],
    skeleton: { first: 0, last: 0, visible: 0 },
    dcl: 0, load: 0
  };
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        lab.lcp = Math.max(lab.lcp, entry.startTime);
      }
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) lab.cls += entry.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.duration > 50) {
          lab.longtasks.push({ start: entry.startTime, duration: entry.duration });
        }
      }
    }).observe({ type: "longtask", buffered: true });
  } catch {}

  const scanSkeleton = () => {
    const nodes = document.querySelectorAll("[data-perf-loading], .animate-pulse");
    if (!nodes.length) return;
    const now = performance.now();
    lab.skeleton.visible += 1;
    if (!lab.skeleton.first) lab.skeleton.first = now;
    lab.skeleton.last = now;
  };
  new MutationObserver(scanSkeleton).observe(document.documentElement, {
    childList: true, subtree: true,
    attributes: true, attributeFilter: ["class", "data-perf-loading"]
  });

  const push = (kind) => lab.route.push({ kind, at: performance.now(), path: location.pathname });
  for (const name of ["pushState", "replaceState"]) {
    const original = history[name];
    history[name] = function (...rest) {
      const result = original.apply(this, rest);
      push(name);
      return result;
    };
  }
  addEventListener("popstate", () => push("popstate"));
  addEventListener("click", (event) => {
    const anchor = event.target && event.target.closest && event.target.closest("a[href]");
    if (!anchor) return;
    try {
      lab.clicks.push({ at: performance.now(), path: new URL(anchor.href, location.origin).pathname });
    } catch {}
  }, true);
  document.addEventListener("DOMContentLoaded", () => { lab.dcl = performance.now(); });
  addEventListener("load", () => { lab.load = performance.now(); });
})();
`;

async function launch() {
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), "gt-perf-chrome-"));
  const child = spawn(
    CHROME,
    [
      ...(headed ? [] : ["--headless=new"]),
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profileDir}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-background-networking",
      "--disable-sync",
      "--disable-extensions",
      "--disable-component-update",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  return { child, profileDir };
}

let browser;
let client;
let profileDir;
let lastLoadSnapshot = null;

try {
  const launched = await launch();
  browser = launched.child;
  profileDir = launched.profileDir;

  await json(`http://127.0.0.1:${port}/json/version`);
  const list = await json(`http://127.0.0.1:${port}/json/list`);
  const page = list.find((item) => item.type === "page") ?? list[0];
  client = await connect(page.webSocketDebuggerUrl);

  await client.send("Page.enable");
  await client.send("Network.enable");
  await client.send("Runtime.enable");
  await client.send("Performance.enable");
  await client.send("Page.addScriptToEvaluateOnNewDocument", {
    source: INIT_SCRIPT,
  });

  if (viewport === "mobile") {
    await client.send("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 3,
      mobile: true,
    });
    await client.send("Emulation.setTouchEmulationEnabled", {
      enabled: true,
      maxTouchPoints: 5,
    });
  } else {
    await client.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
  }

  const throttle = arg("throttle", viewport === "mobile" ? "fast4g" : "none");
  const cpuRate = Number(arg("cpu", viewport === "mobile" ? "4" : "1"));

  if (throttle !== "none") {
    const profiles = {
      fast4g: {
        downloadThroughput: 1_125_000,
        uploadThroughput: 187_500,
        latency: 170,
      },
      slow4g: {
        downloadThroughput: 200_000,
        uploadThroughput: 93_750,
        latency: 150,
      },
    };
    if (profiles[throttle]) {
      await client.send("Network.emulateNetworkConditions", {
        offline: false,
        ...profiles[throttle],
      });
    }
  }
  if (cpuRate > 1) {
    await client.send("Emulation.setCPUThrottlingRate", { rate: cpuRate });
  }

  if (interactive) {
    await client.send("Page.navigate", { url: `${baseUrl}/` });
    console.log(
      "A Chrome window is open at the app. Complete Google sign-in there.",
    );
    console.log(
      "Automation is paused; it resumes when the signed-in app shell appears.",
    );
    const deadline = Date.now() + loginTimeoutMs;
    let where = "/login";
    let blocked = false;
    while (Date.now() < deadline) {
      await sleep(2000);
      const snapshot = await evaluate(
        `JSON.stringify({
          path: location.pathname,
          shell: Boolean(document.querySelector('nav[aria-label="Primary"]'))
        })`,
      );
      const parsed = JSON.parse(snapshot);
      where = parsed.path;
      if (where === "/blocked") {
        blocked = true;
        break;
      }
      if (where !== "/login" && parsed.shell) break;
    }
    if (blocked) {
      throw new Error(
        "Signed in but this account is not on the app allowlist (/blocked).",
      );
    }
    if (where === "/login") {
      throw new Error("Sign-in did not complete before the timeout.");
    }
    console.log(`Signed in; measuring from ${where}.`);
  } else {
    console.log(
      "Not in --interactive mode: authenticated routes may redirect to /login.",
    );
  }

  async function evaluate(expression) {
    const { result, exceptionDetails } = await client.send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (exceptionDetails) {
      throw new Error(exceptionDetails.text || "Evaluation failed");
    }
    return result.value;
  }

  async function waitForLoad(timeout = 30000) {
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, timeout);
      const handler = () => {
        clearTimeout(timer);
        resolve();
      };
      client.on("Page.loadEventFired", handler);
    });
  }

  async function navigate(url, { cold = false } = {}) {
    await client.send("Network.setCacheDisabled", { cacheDisabled: cold });
    if (cold) await client.send("Network.clearBrowserCache");
    const loaded = waitForLoad();
    await client.send("Page.navigate", { url });
    await loaded;
    lastLoadSnapshot = JSON.parse(
      await evaluate(`(async () => {
        const navStart = performance.getEntriesByType("navigation")[0]?.startTime || 0;
        const deadline = performance.now() + 12000;
        let contentAt = null;
        while (performance.now() < deadline) {
          const main = document.querySelector("main");
          const text = main ? main.innerText.trim() : "";
          const busy = document.querySelector("[data-perf-loading], .animate-pulse");
          if (text.length > 40 && !busy) {
            contentAt = Math.round((performance.now() - navStart) * 10) / 10;
            break;
          }
          await new Promise((resolve) => setTimeout(resolve, 50));
        }
        const main = document.querySelector("main");
        return JSON.stringify({
          at: Math.round(performance.now() * 10) / 10,
          path: location.pathname,
          loading: Boolean(document.querySelector("[data-perf-loading]")),
          pulse: Boolean(document.querySelector(".animate-pulse")),
          mainChars: main ? main.innerText.trim().length : 0,
          contentAt
        });
      })()`),
    );
    await sleep(300);
    return evaluate("location.pathname");
  }

  async function collect() {
    const lab = await evaluate("JSON.stringify(window.__GT_LAB__ || null)");
    const navigation = await evaluate(
      `JSON.stringify((performance.getEntriesByType("navigation")[0]) || null)`,
    );
    const resources = await evaluate(
      `JSON.stringify(performance.getEntriesByType("resource").map((entry) => ({
        name: entry.name, initiatorType: entry.initiatorType,
        duration: entry.duration, transferSize: entry.transferSize,
        encodedBodySize: entry.encodedBodySize, decodedBodySize: entry.decodedBodySize,
        startTime: entry.startTime
      })))`,
    );
    const metrics = await client.send("Performance.getMetrics");
    const metricMap = Object.fromEntries(
      metrics.metrics.map((metric) => [metric.name, metric.value]),
    );
    const nav = navigation ? JSON.parse(navigation) : null;
    const list = resources ? JSON.parse(resources) : [];
    const labData = lab ? JSON.parse(lab) : null;

    const sum = (items, key) =>
      items.reduce((total, item) => total + (item[key] || 0), 0);
    const byType = (type) =>
      list.filter((item) => item.initiatorType === type);
    const scripts = list.filter(
      (item) =>
        item.initiatorType === "script" ||
        /\.js(\?|$)/.test(item.name),
    );
    const styles = list.filter(
      (item) =>
        item.initiatorType === "link" || /\.css(\?|$)/.test(item.name),
    );
    const supabase = list.filter((item) =>
      /supabase\.(co|in)/.test(item.name),
    );
    const rsc = list.filter((item) => item.name.includes("_rsc="));

    const longtasks = labData?.longtasks ?? [];
    const tbt = longtasks.reduce(
      (total, task) => total + Math.max(0, task.duration - 50),
      0,
    );

    return {
      path: await evaluate("location.pathname"),
      firstPaint: lastLoadSnapshot,
      contentMs: lastLoadSnapshot?.contentAt ?? null,
      fcp: round(
        (await evaluate(
          `(performance.getEntriesByName("first-contentful-paint")[0]?.startTime) || 0`,
        )) ?? 0,
      ),
      navigation: nav
        ? {
            ttfb: round(nav.responseStart),
            dcl: round(nav.domContentLoadedEventEnd),
            load: round(nav.loadEventEnd),
            transferSize: nav.transferSize,
            encodedBodySize: nav.encodedBodySize,
            decodedBodySize: nav.decodedBodySize,
          }
        : null,
      lcp: round(labData?.lcp ?? 0),
      cls: Math.round((labData?.cls ?? 0) * 1000) / 1000,
      tbt: round(tbt),
      longTaskCount: longtasks.length,
      skeleton: labData?.skeleton ?? null,
      resources: {
        count: list.length,
        transferBytes: sum(list, "transferSize"),
        scriptCount: scripts.length,
        scriptTransferBytes: sum(scripts, "transferSize"),
        styleTransferBytes: sum(styles, "transferSize"),
        supabaseCount: supabase.length,
        supabaseDurationMs: round(sum(supabase, "duration")),
        rscCount: rsc.length,
        rscTransferBytes: sum(rsc, "transferSize"),
        rscDurationMs: round(sum(rsc, "duration")),
        slowest: [...list]
          .sort((a, b) => b.duration - a.duration)
          .slice(0, 6)
          .map((item) => ({
            url: item.name.replace(/^https?:\/\/[^/]+/, "").slice(0, 90),
            type: item.initiatorType,
            duration: round(item.duration),
            bytes: item.transferSize,
          })),
      },
      cpu: {
        taskMs: round((metricMap.TaskDuration ?? 0) * 1000),
        scriptMs: round((metricMap.ScriptDuration ?? 0) * 1000),
        layoutMs: round((metricMap.LayoutDuration ?? 0) * 1000),
        styleMs: round((metricMap.RecalcStyleDuration ?? 0) * 1000),
        heapBytes: Math.round(metricMap.JSHeapUsedSize ?? 0),
      },
      lab: labData
        ? {
            route: labData.route,
            clicks: labData.clicks,
            dcl: round(labData.dcl),
            load: round(labData.load),
          }
        : null,
    };
  }

  const report = {
    generatedAt: new Date().toISOString(),
    baseUrl,
    environment: {
      chrome: (await json(`http://127.0.0.1:${port}/json/version`)).Browser,
      viewport,
      throttle,
      cpuRate,
      runs,
      hasSession: interactive,
    },
    routes: {},
    navigation: {},
    search: null,
    pwa: null,
  };

  function summarise(valid, landed, requested) {
    return {
      requested,
      landed,
      redirect: valid.length === 0,
      n: valid.length,
      ttfb: stats(valid.map((sample) => sample.navigation.ttfb)),
      dcl: stats(valid.map((sample) => sample.navigation.dcl)),
      load: stats(valid.map((sample) => sample.navigation.load)),
      lcp: stats(valid.map((sample) => sample.lcp)),
      fcp: stats(valid.map((sample) => sample.fcp)),
      contentMs: stats(valid.map((sample) => sample.contentMs)),
      loadingAtLoad: valid.filter((sample) => sample.firstPaint?.loading).length,
      cls: stats(valid.map((sample) => sample.cls)),
      tbt: stats(valid.map((sample) => sample.tbt)),
      skeletonMs: stats(
        valid
          .map((sample) =>
            sample.skeleton?.first
              ? sample.skeleton.last - sample.skeleton.first
              : 0,
          )
          .filter((value) => value > 0),
      ),
      scriptTransferBytes: stats(
        valid.map((sample) => sample.resources.scriptTransferBytes),
      ),
      resourceTransferBytes: stats(
        valid.map((sample) => sample.resources.transferBytes),
      ),
      supabaseCount: stats(
        valid.map((sample) => sample.resources.supabaseCount),
      ),
      supabaseDurationMs: stats(
        valid.map((sample) => sample.resources.supabaseDurationMs),
      ),
      cpuTaskMs: stats(valid.map((sample) => sample.cpu.taskMs)),
      samples: valid,
    };
  }

  const routes = [
    "/",
    "/purchases",
    "/ledger",
    "/purchases/new",
    "/settings",
    "/payments",
    "/stores",
    "/reports",
  ];
  const samples = Object.fromEntries(routes.map((route) => [route, []]));

  for (const route of routes) {
    for (let run = 0; run < runs; run += 1) {
      const landed = await navigate(`${baseUrl}${route}`, { cold: run === 0 });
      await sleep(900);
      const collected = await collect();
      collected.requested = route;
      collected.landed = landed;
      samples[route].push(collected);
      console.log(
        `${route.padEnd(11)} run ${run + 1}/${runs} landed=${landed} ` +
          `ttfb=${collected.navigation?.ttfb ?? "-"} lcp=${collected.lcp} ` +
          `js=${collected.resources.scriptTransferBytes}B ` +
          `sb=${collected.resources.supabaseCount}/${collected.resources.supabaseDurationMs}ms`,
      );
      await sleep(300);
    }
    const valid = samples[route].filter(
      (sample) => sample.landed === route && sample.navigation,
    );
    report.routes[route] = summarise(valid, samples[route][0].landed, route);
  }

  // Purchase detail: use the first real row link (read-only).
  try {
    await navigate(`${baseUrl}/purchases`);
    await sleep(900);
    const detailHref = await evaluate(`(() => {
      const links = [...document.querySelectorAll('a[href^="/purchases/"]')];
      const link = links.find((item) => !item.getAttribute("href").endsWith("/new"));
      return link ? link.getAttribute("href") : null;
    })()`);
    if (detailHref) {
      const detailSamples = [];
      for (let run = 0; run < runs; run += 1) {
        const landed = await navigate(`${baseUrl}${detailHref}`, {
          cold: run === 0,
        });
        await sleep(900);
        const collected = await collect();
        collected.requested = detailHref;
        collected.landed = landed;
        detailSamples.push(collected);
        console.log(
          `detail ${run + 1}/${runs} landed=${landed} ` +
            `ttfb=${collected.navigation?.ttfb ?? "-"} lcp=${collected.lcp} ` +
            `sb=${collected.resources.supabaseCount}/${collected.resources.supabaseDurationMs}ms`,
        );
        await sleep(300);
      }
      const valid = detailSamples.filter(
        (sample) => sample.landed === detailHref && sample.navigation,
      );
      report.routes["/purchases/:id"] = summarise(
        valid,
        detailSamples[0]?.landed,
        "/purchases/:id",
      );
    } else {
      report.routes["/purchases/:id"] = {
        requested: "/purchases/:id",
        error: "no purchase row link found",
      };
      console.log("detail: no purchase row link found (empty list or redirect).");
    }
  } catch (error) {
    report.routes["/purchases/:id"] = {
      requested: "/purchases/:id",
      error: String(error.message || error),
    };
  }

  // Warm in-app navigation: dock links, no full reload.
  const navPairs = [
    ["/", "/purchases"],
    ["/purchases", "/ledger"],
    ["/ledger", "/purchases/new"],
    ["/purchases/new", "/settings"],
    ["/settings", "/"],
    ["/", "/ledger"],
  ];
  const transitions = [];
  for (let run = 0; run < runs; run += 1) {
    for (const [from, to] of navPairs) {
      await navigate(`${baseUrl}${from}`);
      await sleep(700);
      const result = await evaluate(`(async () => {
        const before = performance.now();
        const lab = window.__GT_LAB__;
        lab.route.length = 0;
        lab.clicks.length = 0;
        const link = document.querySelector('a[href="${to}"]');
        if (!link) return { error: "link not found" };
        link.click();
        const deadline = performance.now() + 15000;
        let routeAt = 0, contentAt = 0;
        while (performance.now() < deadline) {
          await new Promise((resolve) => setTimeout(resolve, 40));
          if (!routeAt && location.pathname === "${to}") routeAt = performance.now();
          const main = document.querySelector("main");
          const text = main ? main.innerText.trim() : "";
          const loading = document.querySelector("[data-perf-loading], .animate-pulse");
          if (!contentAt && routeAt && text.length > 40 && !loading) contentAt = performance.now();
          if (routeAt && contentAt) break;
        }
        return {
          from: "${from}", to: "${to}",
          firstFeedbackMs: routeAt ? Math.round((routeAt - before) * 10) / 10 : null,
          contentMs: contentAt ? Math.round((contentAt - before) * 10) / 10 : null,
          skeletonMs: lab.skeleton.first ? Math.round((lab.skeleton.last - lab.skeleton.first) * 10) / 10 : 0,
          landed: location.pathname
        };
      })()`);
      if (!result.error) transitions.push(result);
      console.log(
        `nav ${from} -> ${to}: feedback=${result.firstFeedbackMs ?? "-"}ms ` +
          `content=${result.contentMs ?? "-"}ms`,
      );
      await sleep(400);
    }
  }
  report.navigation = {
    n: transitions.length,
    firstFeedbackMs: stats(transitions.map((item) => item.firstFeedbackMs)),
    contentMs: stats(transitions.map((item) => item.contentMs)),
    samples: transitions,
  };

  // Search request frequency on Purchases (read-only).
  try {
    await navigate(`${baseUrl}/purchases`);
    await sleep(800);
    const searchRequests = [];
    client.on("Network.requestWillBeSent", (event) => {
      if (/search_purchases/.test(event.request.url)) {
        searchRequests.push({ at: Date.now(), url: event.request.url });
      }
    });
    const typed = await evaluate(`(async () => {
      const input = document.querySelector('input[aria-label="Search purchases"]');
      if (!input) return { error: "search input not found" };
      input.focus();
      return { ok: true };
    })()`);
    if (typed.ok) {
      const started = Date.now();
      for (const char of "milk") {
        await client.send("Input.insertText", { text: char });
        await sleep(70);
      }
      await sleep(1600);
      report.search = {
        text: "milk",
        typedOverMs: Date.now() - started,
        requestCount: searchRequests.length,
        requests: searchRequests.map((item) => ({ at: item.at - started })),
      };
      console.log(
        `search: ${searchRequests.length} search_purchases request(s) for 4 characters`,
      );
    } else {
      report.search = typed;
    }
  } catch (error) {
    report.search = { error: String(error.message || error) };
  }

  // PWA surface check (no navigation caching expected).
  try {
    await navigate(`${baseUrl}/`);
    const pwa = await evaluate(`(async () => {
      const registration = await navigator.serviceWorker?.getRegistration();
      return JSON.stringify({
        controller: Boolean(navigator.serviceWorker?.controller),
        scope: registration?.scope ?? null,
        active: registration?.active?.state ?? null,
      });
    })()`);
    report.pwa = pwa ? JSON.parse(pwa) : null;
  } catch (error) {
    report.pwa = { error: String(error.message || error) };
  }

  if (interactive) {
    try {
      console.log("Signing out through the app UI…");
      await navigate(`${baseUrl}/settings`);
      await sleep(600);
      const clicked = await evaluate(`(() => {
        const button = [...document.querySelectorAll("button")]
          .find((item) => /sign out/i.test(item.textContent || ""));
        if (!button) return false;
        button.click();
        return true;
      })()`);
      if (clicked) {
        const deadline = Date.now() + 20000;
        while (Date.now() < deadline) {
          await sleep(500);
          if ((await evaluate("location.pathname")) === "/login") break;
        }
      }
      const finalPath = await evaluate("location.pathname");
      report.signOut = { clicked, finalPath };
      console.log(`Sign-out final path: ${finalPath}`);
    } catch (error) {
      report.signOut = { error: String(error.message || error) };
      console.log("Sign-out step failed; the browser will still be closed.");
    }
  }

  const outputPath = path.resolve(outFile);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`\nWrote ${path.relative(process.cwd(), outputPath)}`);
} finally {
  try {
    client?.close();
  } catch {}
  try {
    browser?.kill("SIGKILL");
  } catch {}
  if (profileDir) fs.rmSync(profileDir, { recursive: true, force: true });
}
