"use strict";

const shield = globalThis.FeedShield;
const translations = globalThis.TikTokFilterCopy;
const languageKey = "feedShieldPopupLanguage";

const form = document.getElementById("settings");
const controls = document.getElementById("controls");
const languageSelect = document.getElementById("language");
const staticCopy = document.querySelectorAll("[data-copy]");
const tabs = [...document.querySelectorAll("[data-list]")];
const editor = document.getElementById("rules");
const panel = document.getElementById("rule-panel");
const label = document.getElementById("rules-label");
const hint = document.getElementById("rule-hint");
const enabled = document.getElementById("enabled");
const filterState = document.getElementById("filter-state");
const backupFile = document.getElementById("backup-file");
const ruleError = document.getElementById("rule-error");
const status = document.getElementById("status");

function matchLanguage(locale) {
  const tag = locale.toLowerCase();
  if (Object.hasOwn(translations, tag)) return tag;
  const base = tag.split("-")[0];
  if (Object.hasOwn(translations, base)) return base;
}

const browserLanguage = navigator.languages.map(matchLanguage).find(Boolean) || "en";
let language = browserLanguage;
let copy = translations[language];
let drafts = Object.fromEntries(shield.lists.map(key => [key, ""]));
let active = "keywords";
let notice = null;
let languageWrite = Promise.resolve();

for (const [tag, translation] of Object.entries(translations)) {
  const option = new Option(translation.name, tag);
  option.lang = tag;
  option.dir = translation.direction;
  languageSelect.add(option);
}

function renderFeedback(target, feedback) {
  target.textContent = feedback ? copy[feedback.key] : "";
  target.dataset.tone = feedback?.tone || "";
  if (feedback?.key !== "invalidRule") return;

  const { ruleKey, value } = feedback.details;
  target.textContent = copy.invalidRule.replace("{list}", copy.lists[ruleKey].label);
  if (value) {
    const entry = document.createElement("bdi");
    entry.textContent = value;
    target.append(" (", entry, ")");
  }
}

function renderNotice() {
  const hasFieldError = notice?.inEditor && notice.details.ruleKey === active;
  if (hasFieldError) editor.setAttribute("aria-invalid", "true");
  else editor.removeAttribute("aria-invalid");
  editor.setAttribute("aria-describedby", hasFieldError ? "rule-error rule-hint" : "rule-hint");
  renderFeedback(ruleError, hasFieldError ? notice : null);
  renderFeedback(status, hasFieldError ? null : notice);
}

function announce(key, tone = "neutral", details = null, inEditor = false) {
  if (key === "unsaved" && notice?.key === key) return;
  notice = { key, tone, details, inEditor };
  renderNotice();
}

function renderEditorCopy() {
  const list = copy.lists[active];
  label.textContent = list.label;
  editor.placeholder = list.example;
  editor.dir = active === "accounts" || active === "videos" ? "ltr" : "auto";
  hint.textContent = list.hint;
}

function renderFilterState() {
  filterState.textContent = enabled.checked ? copy.on : copy.off;
}

function showLanguage(nextLanguage) {
  language = nextLanguage;
  copy = translations[language];
  document.documentElement.lang = language;
  document.documentElement.dir = copy.direction;
  document.title = copy.title;
  languageSelect.value = language;

  for (const node of staticCopy) node.textContent = copy[node.dataset.copy];
  for (const tab of tabs) tab.textContent = copy.lists[tab.dataset.list].label;
  renderEditorCopy();
  renderFilterState();
  renderNotice();
}

function showTab(key) {
  active = key;
  for (const tab of tabs) {
    const selected = tab.dataset.list === key;
    tab.setAttribute("aria-selected", selected);
    tab.tabIndex = selected ? 0 : -1;
    if (selected) panel.setAttribute("aria-labelledby", tab.id);
  }
  editor.value = drafts[key];
  renderEditorCopy();
  renderNotice();
}

function showSettings(settings) {
  drafts = Object.fromEntries(shield.lists.map(key => [key, settings[key].join("\n")]));
  enabled.checked = settings.enabled;
  renderFilterState();
  showTab(active);
}

function editedSettings() {
  return {
    enabled: enabled.checked,
    ...Object.fromEntries(shield.lists.map(key => [key,
      shield.cleanList(key, drafts[key].split(/\r?\n/), true)
    ]))
  };
}

function showError(error, fallback, focusRule = false) {
  if (focusRule && error?.code === "invalidRule") {
    showTab(error.ruleKey);
    announce(error.code, "error", error, true);
    editor.focus();
    return;
  }
  announce(Object.hasOwn(copy, error?.code) ? error.code : fallback, "error", error);
}

for (const tab of tabs) {
  tab.addEventListener("click", () => showTab(tab.dataset.list));
  tab.addEventListener("keydown", event => {
    const index = tabs.indexOf(tab);
    const direction = copy.direction === "rtl" ? -1 : 1;
    const positions = {
      ArrowLeft: (index + tabs.length - direction) % tabs.length,
      ArrowRight: (index + tabs.length + direction) % tabs.length,
      Home: 0,
      End: tabs.length - 1
    };
    if (!Object.hasOwn(positions, event.key)) return;
    event.preventDefault();
    const next = tabs[positions[event.key]];
    showTab(next.dataset.list);
    next.focus();
  });
}

languageSelect.addEventListener("change", () => {
  const next = languageSelect.value;
  if (next === language || !Object.hasOwn(translations, next)) return;
  showLanguage(next);
  languageWrite = languageWrite
    .then(() => chrome.storage.local.set({ [languageKey]: next }))
    .catch(() => {
      if (language === next) announce("languageError", "error");
    });
});

editor.addEventListener("input", () => {
  drafts[active] = editor.value;
  announce("unsaved");
});

enabled.addEventListener("input", () => {
  renderFilterState();
  announce("unsaved");
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (controls.disabled) return;
  try {
    drafts[active] = editor.value;
    const settings = editedSettings();
    controls.disabled = true;
    announce("saving");
    await chrome.storage.local.set({
      [shield.storageKey]: settings,
      [shield.accountsKey]: settings.accounts
    });
    showSettings(settings);
    announce("saved", "success");
  } catch (error) {
    showError(error, "saveError", true);
  } finally {
    controls.disabled = false;
  }
});

document.getElementById("import").addEventListener("click", () => backupFile.click());
backupFile.addEventListener("change", async () => {
  const file = backupFile.files[0];
  backupFile.value = "";
  if (!file) return;
  try {
    controls.disabled = true;
    if (file.size > shield.maxBackupBytes) {
      announce("largeImport", "error");
      return;
    }
    const settings = shield.fromBackup(JSON.parse(await file.text()));
    showSettings(settings);
    announce("loadedBackup", "success");
  } catch (error) {
    if (error instanceof SyntaxError) announce("invalidJson", "error");
    else showError(error, "importError");
  } finally {
    controls.disabled = false;
  }
});

document.getElementById("export").addEventListener("click", () => {
  try {
    const settings = editedSettings();
    const json = JSON.stringify(shield.toBackup(settings), null, 2);
    const blob = new Blob([json], { type: "application/json" });
    if (blob.size > shield.maxBackupBytes) {
      announce("largeExport", "error");
      return;
    }
    const url = URL.createObjectURL(blob);
    const download = document.createElement("a");
    download.href = url;
    download.download = "tiktok-filter-rules.json";
    download.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    announce("exported", "success");
  } catch (error) {
    showError(error, "exportError", true);
  }
});

showLanguage(browserLanguage);
chrome.storage.local.get([...shield.storageKeys, languageKey]).then(stored => {
  const savedLanguage = stored[languageKey];
  if (Object.hasOwn(translations, savedLanguage)) showLanguage(savedLanguage);
  showSettings(shield.readStoredSettings(stored));
  controls.disabled = false;
}).catch(() => {
  announce("loadError", "error");
}).finally(() => {
  languageSelect.disabled = false;
});
