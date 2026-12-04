# Contributing to TikTok Filter

## Before you start

- Open an issue for a proposed feature, a new permission, or a change to how rules are stored or matched. Describe the user problem and the proposed behavior.
- For a bug, include the browser and extension versions, the TikTok page type, the rule you entered, reproduction steps, and the expected and actual results.
- Branch from `main` and open a pull request against `main`. Keep each pull request focused on one change.

## Make the change

- Keep code consistent with the surrounding files. Use the existing rule helpers where they fit, and explain any dependency or permission you add.
- When changing saved rules or imports, check that existing settings and backups still work. Discuss any intended format change in the pull request.
- Keep credentials, session data, personal blocklists, and private screenshots out of commits and reports. Use sample handles and post IDs in examples.
- Leave version bumps and release tags to the maintainer unless the pull request specifically covers a release.

## Add a popup translation

Copy the English entry in `popup-copy.js` and give it a lowercase language tag, such as `fr` or `pt-br`. Set `name` to the language name as its speakers write it and `direction` to `ltr` or `rtl`. Translate the popup labels, feedback, and all four rule lists. Keep the `{list}` placeholder in `invalidRule`.

The new entry appears in the **Language** menu automatically. Load the extension in Chrome, select the language, and reopen the popup to verify that the choice persists. Check that tabs and their arrow keys follow the chosen direction and that handles, post IDs, and URLs remain readable.

## Test the affected behavior

Open `chrome://extensions`, enable **Developer mode**, and load the repository folder with **Load unpacked**. After editing, reload the extension and refresh the relevant TikTok page.

Run the checks that fit your change:

| Area | What to verify |
|---|---|
| Rule matching | Try one matching example and one similar non-match. Check the affected page types, such as For You, Following, search, or a profile. |
| Account filtering | Check the matching account row or post, a nearby account, and removal of the rule. |
| Profile hashtags | Check that a matched tile stays collapsed when its preview reloads and that clearing the rule restores the tile. |
| Popup settings | Save custom rules, reopen the popup, and check that the rules persisted and applied to an open TikTok tab. Check import and export if that workflow changed. |

For a documentation-only pull request, review the instructions and links. When a code check cannot be run, state what was skipped and why.

## Request review

- Use a title that describes the user-visible change or the bug fixed. Summarize why the change was made and link the issue when there is one.
- List the checks you ran and their results. Include screenshots or a short recording when visual behavior changes, with private details removed.
- Mark work in progress as a draft. The maintainer reviews and merges ready pull requests.
