"use strict";

const shield = globalThis.FeedShield;
const form = document.getElementById("settings");
const controls = document.getElementById("controls");
const tabs = [...document.querySelectorAll("[data-list]")];
const editor = document.getElementById("rules");
const panel = document.getElementById("rule-panel");
const label = document.getElementById("rules-label");
const hint = document.getElementById("rule-hint");
const enabled = document.getElementById("enabled");
const backupFile = document.getElementById("backup-file");
const status = document.getElementById("status");
const examples = {
  keywords: ["game ending\nfinal boss", "One word or phrase per line. Matches captions and available titles."],
  hashtags: ["#spoileralert", "One exact hashtag per line."],
  accounts: ["@example_creator", "One handle or profile URL per line. Account rules save as you type."],
  videos: ["7123456789012345678", "One post ID or full TikTok post URL per line."]
};
let drafts = {};
let active = "keywords";
let accountRevision = 0;
let accountsNeedSave = false;

function announce(message, error = false) {
  status.textContent = message;
  status.toggleAttribute("data-error", error);
}

function showTab(key) {
  active = key;
  for (const tab of tabs) {
    const selected = tab.dataset.list === key;
    tab.setAttribute("aria-selected", selected);
    tab.tabIndex = selected ? 0 : -1;
    if (selected) {
      panel.setAttribute("aria-labelledby", tab.id);
      label.textContent = tab.textContent;
    }
  }
  editor.value = drafts[key];
  [editor.placeholder, hint.textContent] = examples[key];
}

function showSettings(settings) {
  drafts = Object.fromEntries(shield.lists.map(key => [key, settings[key].join("\n")]));
  enabled.checked = settings.enabled;
  showTab(active);
}

function editedSettings() {
  const settings = { enabled: enabled.checked };
  for (const key of shield.lists) {
    try {
      settings[key] = shield.cleanList(key, drafts[key].split(/\r?\n/), true);
    } catch (error) {
      showTab(key);
      editor.focus();
      throw error;
    }
  }
  return settings;
}

for (const tab of tabs) {
  tab.addEventListener("click", () => showTab(tab.dataset.list));
  tab.addEventListener("keydown", event => {
    const index = tabs.indexOf(tab);
    const positions = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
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

form.addEventListener("input", () => announce(""), true);
editor.addEventListener("input", async () => {
  drafts[active] = editor.value;
  if (active !== "accounts") return;

  accountsNeedSave = true;
  const revision = ++accountRevision;
  try {
    const accounts = shield.cleanList("accounts", editor.value.split(/\r?\n/), true);
    await chrome.storage.local.set({ [shield.accountsKey]: accounts });
    if (revision !== accountRevision) return;
    accountsNeedSave = false;
    if (active === "accounts" && !controls.disabled) announce("Account rules applied.");
  } catch (error) {
    if (revision === accountRevision) announce(error.message || "Could not save account rules.", true);
  }
});
form.addEventListener("submit", async event => {
  event.preventDefault();
  try {
    const settings = editedSettings();
    controls.disabled = true;
    const update = { [shield.storageKey]: settings };
    if (accountsNeedSave) update[shield.accountsKey] = settings.accounts;
    await chrome.storage.local.set(update);
    accountsNeedSave = false;
    showSettings(settings);
    announce("Changes saved.");
  } catch (error) {
    announce(error.message || "Could not save settings.", true);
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
    if (file.size > shield.maxBackupBytes) throw new Error("Choose a backup under 1 MB.");
    const settings = shield.fromBackup(JSON.parse(await file.text()));
    accountRevision++;
    accountsNeedSave = true;
    showSettings(settings);
    announce("Backup loaded. Select Save changes to apply it.");
  } catch (error) {
    announce(error instanceof SyntaxError ? "This file is not valid JSON." : error.message, true);
  } finally {
    controls.disabled = false;
  }
});

document.getElementById("export").addEventListener("click", () => {
  try {
    const settings = editedSettings();
    const json = JSON.stringify(shield.toBackup(settings), null, 2);
    const blob = new Blob([json], { type: "application/json" });
    if (blob.size > shield.maxBackupBytes) throw new Error("Use a rule list under 1 MB to export.");
    const url = URL.createObjectURL(blob);
    const download = document.createElement("a");
    download.href = url;
    download.download = "tiktok-filter-rules.json";
    download.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    announce("Rules exported.");
  } catch (error) {
    announce(error.message || "Could not export rules.", true);
  }
});

chrome.storage.local.get(shield.storageKeys).then(stored => {
  showSettings(shield.readStoredSettings(stored));
  controls.disabled = false;
}).catch(() => {
  announce("Could not load settings. Reopen the extension to retry.", true);
});
