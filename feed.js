"use strict";

(() => {
  const shield = globalThis.FeedShield;
  const posts = globalThis.TikTokFilterPosts;
  const accountRows = globalThis.FeedShieldAccountRows;
  const activeAttribute = "data-ttfs-active";
  const stateAttribute = "data-ttfs-state";
  const hiddenEntry = "data-ttfs-entry-hidden";
  const pendingPage = "data-ttfs-page-pending";
  const mediaSelector = "video,audio";
  const blockedContainer = `[${stateAttribute}="hidden"],[${stateAttribute}="pending"],[${hiddenEntry}]`;
  const cards = new Map();
  const profileHashtagCards = new Map();
  const profileHashtagSlots = new Map();
  const profileList = '#user-post-item-list,[data-e2e^="user-post-item-list"],[data-e2e^="user-liked-item-list"],[data-e2e^="user-repost-item-list"]';
  const profileGrid = '[class$="-DivVideoFeed"],[class*="-DivVideoFeed "],[class$="-DivVideoFeedV2"],[class*="-DivVideoFeedV2 "],[role="grid"]';
  const profilePostLink = 'a[href*="/video/"],a[href*="/photo/"]';
  const profilePostId = "[data-video-id],[data-aweme-id],[data-post-id]";
  const profilePost = `${profilePostLink},${profilePostId}`;
  const profileLayout = `${profileList},${profileGrid}`;
  const guardedMedia = new Map();
  const stored = {};
  const received = new Set();
  const metadataWait = 850;
  const directMetadataWait = 1500;
  let hiddenEntries = new Set();
  let settings = shield.readSettings();
  let rules = shield.compile(settings);
  let ready = false;
  let active = false;
  let frame = 0;
  let pendingTimer = 0;
  let path;
  let pathStarted;
  let pagePending = false;
  let redirecting = false;
  let profileHashtagScope = "";
  let hashtagSignature = "";

  function guard(media, attemptedPlay = false) {
    let previous = guardedMedia.get(media);
    if (!previous) {
      previous = { muted: media.muted, resume: false };
      guardedMedia.set(media, previous);
    }
    previous.resume ||= attemptedPlay || !media.paused;
    if (!media.muted) media.muted = true;
    if (!media.paused) media.pause();
  }

  function release(media) {
    const previous = guardedMedia.get(media);
    if (!previous) return;
    guardedMedia.delete(media);
    media.muted = previous.muted;
    if (!previous.resume || !media.isConnected || document.hidden) return;
    const bounds = media.getBoundingClientRect();
    const visibleHeight = Math.min(innerHeight, bounds.bottom) - Math.max(0, bounds.top);
    if (bounds.height > 0 && visibleHeight > bounds.height / 3 &&
        bounds.right > 0 && bounds.left < innerWidth) {
      media.play().catch(() => {});
    }
  }

  function syncScope() {
    active = !ready || (settings.enabled &&
      Boolean(rules.keywords.length || rules.hashtags.size || rules.accounts.size || rules.videos.size));
    document.documentElement?.toggleAttribute(activeAttribute, active);
    if (path === location.pathname) return;
    path = location.pathname;
    pathStarted = performance.now();
    const url = shield.parseLink(location.href);
    const checkPost = url.video && (rules.keywords.length || rules.hashtags.size || rules.videos.has(url.video));
    pagePending = (!ready && Boolean(url.account || url.hashtag)) ||
      (active && Boolean(checkPost || rules.accounts.has(url.account) || rules.hashtags.has(url.hashtag)));
    document.documentElement?.toggleAttribute(pendingPage, pagePending);
  }

  function waitingForText(post, includeHashtags = true) {
    return (rules.keywords.length && !post.captions.length) ||
      (includeHashtags && rules.hashtags.size && !post.captions.length && !post.hashtags.length);
  }

  function profileHashtagRules() {
    const scope = ready && active && rules.hashtags.size && /^\/@[^/]+\/?$/.test(path) ?
      path + "\n" + hashtagSignature : "";
    if (scope !== profileHashtagScope) {
      profileHashtagCards.clear();
      profileHashtagSlots.clear();
      profileHashtagScope = scope;
    }
    if (!scope) return null;
    return { keywords: [], hashtags: rules.hashtags, accounts: new Set(), videos: new Set() };
  }

  function profileHashtagState(post, profileRules, now) {
    const id = post.ids[0];
    if (!id || !profileRules) return null;

    // Preview replacements can drop captions or change the player's source for the same post.
    let state = profileHashtagCards.get(id);
    if (!state) {
      state = { id, since: now, hasText: false, blocked: false };
      profileHashtagCards.set(id, state);
    }
    state.hasText ||= Boolean(post.captions.length || post.hashtags.length);
    state.blocked ||= shield.matches(profileRules, post);
    return state;
  }

  function profileSlotHasOtherPost(slot, id) {
    const candidates = [...slot.querySelectorAll(profilePost)];
    if (slot.matches(profilePost)) candidates.unshift(slot);
    return candidates.some(element => {
      const currentId = element.matches(profilePostLink) ? shield.parseLink(element.href).video :
        element.getAttribute("data-video-id") || element.getAttribute("data-aweme-id") ||
        element.getAttribute("data-post-id");
      return currentId && /^\d+$/.test(currentId) && currentId !== id;
    });
  }

  function profileHashtagSlot(card, members, id) {
    const grid = card.closest(profileList) || card.parentElement?.closest(profileGrid);
    if (grid && grid !== card) {
      let slot = card;
      while (slot.parentElement !== grid) slot = slot.parentElement;
      if (!members.some(other => other !== card && slot.contains(other)) &&
          !profileSlotHasOtherPost(slot, id)) return slot;
    }

    for (const [slot, postId] of profileHashtagSlots) {
      if (postId === id && slot.isConnected && slot.contains(card) &&
          !members.some(other => other !== card && slot.contains(other)) &&
          !profileSlotHasOtherPost(slot, id)) return slot;
    }

    const slot = posts.layoutSlot(card, members);
    return profileSlotHasOtherPost(slot, id) ? card : slot;
  }

  function retainProfileHashtagSlots(entries) {
    // A hidden grid cell can briefly lose its entire preview while TikTok rebuilds it.
    for (const [slot, id] of profileHashtagSlots) {
      if (!slot.isConnected || profileSlotHasOtherPost(slot, id)) profileHashtagSlots.delete(slot);
      else entries.add(slot);
    }
  }

  function isProfileTileReplacement(mutation) {
    const target = mutation.target;
    const inGrid = target.nodeType === Node.ELEMENT_NODE && target.closest(profileLayout);
    if (mutation.type === "attributes") {
      return inGrid && ["href", "data-video-id", "data-aweme-id", "data-post-id"].includes(mutation.attributeName);
    }
    if (mutation.type !== "childList") return false;

    const selector = inGrid ? profilePost : profileList;
    return [...mutation.addedNodes, ...mutation.removedNodes].some(node =>
      node.nodeType === Node.ELEMENT_NODE && (node.matches(selector) || node.querySelector(selector)));
  }

  function checkPage(index, now) {
    const url = shield.parseLink(location.href);
    const post = posts.directMetadata(url, index);
    const matched = ready && active && shield.matches(rules, post);
    const deadline = pathStarted + directMetadataWait;
    pagePending = matched || (!ready && Boolean(url.account || url.hashtag)) ||
      (active && Boolean(url.video) && waitingForText(post) && now < deadline);
    document.documentElement?.toggleAttribute(pendingPage, pagePending);
    if (pagePending) {
      for (const media of document.querySelectorAll(mediaSelector)) guard(media);
    }
    if (matched && !redirecting) {
      redirecting = true;
      location.replace("/foryou");
    }
    if (ready && pagePending && !redirecting) pendingTimer = setTimeout(evaluate, Math.max(1, deadline - now));
  }

  function updateEntries(entries) {
    for (const entry of hiddenEntries) {
      if (!entries.has(entry)) entry.removeAttribute(hiddenEntry);
    }
    for (const entry of entries) {
      if (!entry.hasAttribute(hiddenEntry)) entry.setAttribute(hiddenEntry, "");
    }
    hiddenEntries = entries;
  }

  function evaluate() {
    cancelAnimationFrame(frame);
    frame = 0;
    clearTimeout(pendingTimer);
    if (redirecting) return;
    syncScope();
    const now = performance.now();
    const index = active ? posts.indexedPosts() : new Map();
    const profileRules = profileHashtagRules();
    checkPage(index, now);
    if (pagePending) return;

    const entries = ready && active ?
      accountRows.collect(rules.accounts, rules.hashtags, posts.cardSelector, posts.captionSelector) : new Set();
    const found = active ? posts.collectCards() : [];
    const foundSet = new Set(found);
    for (const card of cards.keys()) {
      if (foundSet.has(card)) continue;
      card.removeAttribute(stateAttribute);
      cards.delete(card);
    }
    let nextCheck = Infinity;
    for (const card of found) {
      const post = posts.metadata(card, index);
      const player = card.matches("video") ? card : card.querySelector("video");
      const identity = [post.ids[0], player?.getAttribute("src"),
        player?.querySelector("source[src]")?.getAttribute("src")].join("|");
      let record = cards.get(card);
      if (!record || record.identity !== identity) {
        record = { since: now, identity };
        cards.set(card, record);
      }
      let state = "allowed";
      const profileHashtag = profileHashtagState(post, profileRules, now);
      const waiting = waitingForText(post, !profileRules) || (rules.accounts.size && !post.accounts.length) ||
        (rules.videos.size && !post.ids.length);
      const decisionAt = Math.max(
        waiting ? record.since + metadataWait : 0,
        profileHashtag && !profileHashtag.hasText ? profileHashtag.since + metadataWait : 0
      );
      if (!ready) state = "pending";
      else if (profileHashtag?.blocked || shield.matches(rules, post)) {
        state = "hidden";
        if (profileHashtag?.blocked) {
          const slot = profileHashtagSlot(card, found, profileHashtag.id);
          profileHashtagSlots.set(slot, profileHashtag.id);
        } else {
          const slot = posts.layoutSlot(card, found);
          if (slot !== card) entries.add(slot);
        }
      } else if (now < decisionAt) {
        state = "pending";
        nextCheck = Math.min(nextCheck, decisionAt);
      }
      if (card.getAttribute(stateAttribute) !== state) card.setAttribute(stateAttribute, state);
    }
    retainProfileHashtagSlots(entries);
    updateEntries(entries);

    for (const media of document.querySelectorAll(mediaSelector)) {
      if (media.closest(blockedContainer)) guard(media);
    }
    for (const media of guardedMedia.keys()) {
      if (!media.isConnected || !media.closest(blockedContainer)) release(media);
    }
    if (Number.isFinite(nextCheck)) pendingTimer = setTimeout(evaluate, Math.max(1, nextCheck - now));
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(evaluate);
  }

  function onMedia(event) {
    if (!(event.target instanceof HTMLMediaElement)) return;
    const media = event.target;
    const card = active && (media.closest(`[${stateAttribute}]`) ||
      media.closest(posts.cardSelector) || posts.fallbackCard(media));
    if (pagePending || media.closest(blockedContainer) || (card && card.getAttribute(stateAttribute) !== "allowed")) {
      guard(media, event.type === "play" || event.type === "playing");
      schedule();
    }
  }

  const relevant = `${posts.relevant},${accountRows.selector}`;
  function relevantMutation(mutation) {
    const target = mutation.target.nodeType === Node.ELEMENT_NODE ? mutation.target : mutation.target.parentElement;
    if (target?.closest(`[${stateAttribute}],[${hiddenEntry}],${relevant}`)) return true;
    return [...mutation.addedNodes, ...mutation.removedNodes].some(node =>
      node.nodeType === Node.ELEMENT_NODE && (node.matches(relevant) || node.querySelector(relevant)));
  }

  syncScope();
  new MutationObserver(mutations => {
    if (pagePending && !document.documentElement?.hasAttribute(pendingPage)) {
      document.documentElement?.setAttribute(pendingPage, "");
    }
    if (path === location.pathname && profileHashtagScope && mutations.some(isProfileTileReplacement)) {
      evaluate();
    } else if (path !== location.pathname || ((active || pagePending) && mutations.some(relevantMutation))) {
      schedule();
    }
  }).observe(document, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: [
      "href", "alt", "content", "data-e2e", "data-video-id", "data-aweme-id", "data-post-id",
      "data-username", "data-unique-id", "data-caption", "data-description", "src", "title", "aria-label"
    ]
  });

  for (const type of ["play", "playing", "volumechange"]) document.addEventListener(type, onMedia, true);
  function onNavigation() {
    syncScope();
    if (pagePending) evaluate();
    else schedule();
  }
  addEventListener("pageshow", onNavigation);
  addEventListener("popstate", onNavigation);
  globalThis.navigation?.addEventListener("currententrychange", onNavigation);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) evaluate();
  });

  function refreshRules() {
    settings = shield.readStoredSettings(stored);
    rules = shield.compile(settings);
    hashtagSignature = JSON.stringify([...rules.hashtags].sort());
    evaluate();
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    const changed = shield.storageKeys.filter(key => changes[key]);
    for (const key of changed) {
      received.add(key);
      stored[key] = changes[key].newValue;
    }
    if (ready && changed.length) refreshRules();
  });
  chrome.storage.local.get(shield.storageKeys).then(values => {
    for (const key of shield.storageKeys) {
      if (!received.has(key)) stored[key] = values[key];
    }
  }).catch(() => {
    // Leave the page usable when saved settings are unavailable.
  }).finally(() => {
    ready = true;
    refreshRules();
  });
  schedule();
})();
