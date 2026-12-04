"use strict";

globalThis.FeedShield = (() => {
  const storageKey = "feedShieldSettings";
  const accountsKey = "feedShieldAccounts";
  const storageKeys = [storageKey, accountsKey];
  const lists = ["keywords", "hashtags", "accounts", "videos"];
  const defaults = {
    enabled: true,
    keywords: [],
    hashtags: [],
    accounts: [],
    videos: []
  };
  const maxBackupBytes = 1024 * 1024;

  function fold(value) {
    return value.normalize("NFKC").toLowerCase()
      .replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF\uFE0E\uFE0F\u061C\u0640\u064B-\u065F\u0670]/gu, "")
      .replace(/[٠-٩۰-۹]/gu, digit => String(digit.charCodeAt(0) & 15));
  }

  function words(value) {
    return fold(value).replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
  }

  function hashtag(value) {
    const normalized = fold(value.trim()).replace(/^#/, "");
    return /^[\p{L}\p{M}\p{N}_]+$/u.test(normalized) ? normalized : "";
  }

  function account(value) {
    const normalized = fold(value.trim()).replace(/^@/, "");
    return /^[a-z0-9_.]+$/.test(normalized) ? normalized : "";
  }

  function parseLink(value) {
    try {
      const address = /^(?:www\.)?tiktok\.com\//i.test(value) ? `https://${value}` : value;
      const url = new URL(address, "https://www.tiktok.com");
      if (!["www.tiktok.com", "tiktok.com"].includes(url.hostname)) return {};
      const path = decodeURIComponent(url.pathname);
      const match = path.match(/^\/@([a-z0-9_.]+)(\/.*)?$/i);
      if (match) {
        const post = match[2]?.match(/^\/(?:video|photo)\/(\d+)\/?$/i);
        return { account: account(match[1]), video: post?.[1] || "" };
      }
      const tag = path.match(/^\/tag\/([^/]+)\/?$/u);
      if (tag) return { hashtag: hashtag(tag[1]) };
    } catch {
      // A malformed URL contributes no metadata.
    }
    return {};
  }

  function normalizeRule(key, value) {
    if (key === "keywords") return words(value);
    if (key === "hashtags") return hashtag(value) || parseLink(value).hashtag || "";
    if (key === "accounts") return account(value) || parseLink(value).account || "";
    return /^\d+$/.test(value) ? value : parseLink(value).video || "";
  }

  function validationError(code, message, details = {}) {
    return Object.assign(new Error(message), { code, ...details });
  }

  function cleanList(key, items, strict = false) {
    const seen = new Set();
    const cleaned = [];
    for (const item of items) {
      const value = typeof item === "string" ? item.trim() : "";
      if (typeof item === "string" && (!value || value.startsWith("//"))) continue;
      const normalized = normalizeRule(key, value);
      if (!normalized) {
        if (strict) {
          const entry = value.slice(0, 60);
          throw validationError("invalidRule", `Check the entry in ${key}: ${entry || "(invalid value)"}.`, {
            ruleKey: key,
            value: entry
          });
        }
        continue;
      }
      if (seen.has(normalized)) continue;
      seen.add(normalized);
      cleaned.push(value);
    }
    return cleaned;
  }

  function readSettings(input) {
    const output = { ...defaults };
    if (typeof input?.enabled === "boolean") output.enabled = input.enabled;
    for (const key of lists) {
      output[key] = cleanList(key, Array.isArray(input?.[key]) ? input[key] : []);
    }
    return output;
  }

  function readStoredSettings(stored) {
    const settings = readSettings(stored[storageKey]);
    if (Array.isArray(stored[accountsKey])) settings.accounts = cleanList("accounts", stored[accountsKey]);
    return settings;
  }

  function fromBackup(input) {
    if (input?.format !== "tiktok-feed-shield" || input.version !== 1) {
      throw validationError("invalidBackupFormat", "Choose a TikTok Filter JSON backup.");
    }
    const settings = input.settings;
    if (typeof settings?.enabled !== "boolean" ||
        !lists.every(key => Array.isArray(settings[key]))) {
      throw validationError("invalidBackupSettings", "This backup is missing settings or rule lists.");
    }
    return {
      enabled: settings.enabled,
      ...Object.fromEntries(lists.map(key => [key, cleanList(key, settings[key], true)]))
    };
  }

  function toBackup(settings) {
    return { format: "tiktok-feed-shield", version: 1, settings: readSettings(settings) };
  }

  function compile(settings) {
    const list = key => settings[key].map(value => normalizeRule(key, value)).filter(Boolean);
    return {
      keywords: [...new Set(list("keywords"))].map(value => ` ${value} `),
      hashtags: new Set(list("hashtags")),
      accounts: new Set(list("accounts")),
      videos: new Set(list("videos"))
    };
  }

  function matches(rules, post) {
    if (post.ids.some(id => rules.videos.has(id))) return true;
    if (post.accounts.some(handle => rules.accounts.has(handle))) return true;
    if (post.hashtags.some(tag => rules.hashtags.has(tag))) return true;

    return post.captions.some(caption => {
      const normalized = ` ${words(caption)} `;
      if (rules.keywords.some(keyword => normalized.includes(keyword))) return true;
      const inlineTags = fold(caption).matchAll(/#([\p{L}\p{M}\p{N}_]+)/gu);
      for (const [, tag] of inlineTags) {
        if (rules.hashtags.has(tag)) return true;
      }
      return false;
    });
  }

  return {
    storageKey, accountsKey, storageKeys, lists, maxBackupBytes, cleanList,
    readSettings, readStoredSettings, fromBackup, toBackup, compile, matches, parseLink, account, hashtag
  };
})();
