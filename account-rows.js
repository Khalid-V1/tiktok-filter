"use strict";

globalThis.FeedShieldAccountRows = (() => {
  const shield = globalThis.FeedShield;
  const profileLink = 'a:is([href*="/@"],[href^="@"])';
  const avatar = 'img,[data-e2e="avatar"]';
  const rowSelector = [
    '[data-e2e="follow-accounts-user"]', '[data-e2e="following-account"]',
    '[data-e2e="following-account-item"]', '[data-e2e="suggested-account"]',
    '[data-e2e="search-user-item"]', '[data-e2e="search_user-item"]', '[data-e2e="search-user-container"]',
    '[data-e2e="user-search-item"]', '[data-e2e="user-item"]', '[data-e2e="search-suggest-item"]',
    '[class*="-DivUserCard"]', '[class*="-DivAccountItem"]', '[class*="-DivSideNavUser"]',
    "li", '[role="listitem"]'
  ].join(",");
  const sidebar = [
    "aside", "nav", '[role="complementary"]', '[data-e2e="recommend-accounts"]',
    '[data-e2e="follow-accounts"]', '[data-e2e="following-accounts"]',
    '[data-e2e="side-nav"]', '[class*="-DivMainSideNav"]', '[class*="-DivSideNav"]',
    '[class*="-DivFollowAccounts"]', '[class*="-DivFollowingAccounts"]'
  ].join(",");
  const handleSelector = [
    "[data-username]", "[data-unique-id]", '[data-e2e="search-user-unique-id"]', '[data-e2e="search-user-username"]',
    '[data-e2e="user-unique-id"]', '[data-e2e="following-account-username"]',
    '[class*="-PUserUniqueId"]', '[class*="-PFollowUserUniqueId"]'
  ].join(",");
  const sidebarText = `:is(${sidebar}) :is(span,p,h3,h4,strong,div)`;

  function hasOtherAccount(element, handle) {
    return [...element.querySelectorAll(profileLink)].some(link => {
      const other = shield.parseLink(link.href).account;
      return other && other !== handle;
    });
  }

  function rowFor(node, handle, cardSelector) {
    const area = node.closest(sidebar);
    const anchor = node.closest(profileLink);
    const row = node.closest(rowSelector);
    if (row && !row.matches("nav,aside,main,[role=main]") && !hasOtherAccount(row, handle)) return row;
    if (!area || node.closest(cardSelector)) return anchor || node;

    for (let group = node.parentElement, depth = 0;
      group && group !== area && depth < 5;
      group = group.parentElement, depth++) {
      if (hasOtherAccount(group, handle) || group.textContent.length > 160) break;
      if (group.matches('a[href],button,[role="link"]')) return group;
      if (group.querySelectorAll(avatar).length === 1 &&
          !group.querySelector('button,[role="button"],a[href]:not([href*="/@"])')) return group;
    }
    return anchor || node;
  }

  function collect(blocked, blockedTags, cardSelector, captionSelector) {
    const hidden = new Set();
    for (const link of blocked.size ? document.querySelectorAll(profileLink) : []) {
      const { account, video } = shield.parseLink(link.href);
      if (!blocked.has(account)) continue;
      if (link.closest(captionSelector)) {
        hidden.add(link);
      } else if (video) {
        // The feed filter identifies and hides the owning post card separately.
        hidden.add(link);
      } else {
        hidden.add(rowFor(link, account, cardSelector));
      }
    }

    for (const node of blocked.size ? document.querySelectorAll(`${handleSelector},${sidebarText}`) : []) {
      if (node.closest(captionSelector)) continue;
      const linkedProfile = node.closest(profileLink);
      if (linkedProfile && shield.parseLink(linkedProfile.href).account) continue;
      if (node.closest(cardSelector) && !node.closest(rowSelector)) continue;

      const knownHandle = node.matches(handleSelector);
      if (node.children.length && !knownHandle) continue;
      const handle = shield.account(node.getAttribute("data-username") ||
        node.getAttribute("data-unique-id") || node.textContent);
      if (!blocked.has(handle)) continue;

      const row = rowFor(node, handle, cardSelector);
      // A text-only sidebar match must belong to an account row with an avatar.
      if (knownHandle || (row !== node && row.querySelector(avatar))) hidden.add(row);
    }
    for (const link of blockedTags.size ? document.querySelectorAll('a[href*="/tag/"]') : []) {
      const tag = shield.parseLink(link.href).hashtag;
      if (!blockedTags.has(tag) || link.closest(`${cardSelector},${captionSelector}`)) continue;
      const row = link.closest('[data-e2e="search-tag-item"],[data-e2e="search-challenge-item"],[data-e2e="search-suggest-item"],li,[role="listitem"]');
      hidden.add(row?.querySelectorAll('a[href*="/tag/"]').length === 1 ? row : link);
    }
    return hidden;
  }

  return { collect, selector: `${rowSelector},${handleSelector},${sidebar},${profileLink}` };
})();
