"use strict";

globalThis.TikTokFilterPosts = (() => {
  const rules = globalThis.FeedShield;
  const cardSelector = [
    "article", '[data-e2e="recommend-list-item"]', '[data-e2e="feed-item"]',
    '[data-e2e="video-feed-item"]', '[class*="-DivVideoCardContainer"]',
    '[data-e2e="search-video-item"]', '[data-e2e="search_video-item"]',
    '[data-e2e="user-post-item"]', '[data-e2e="explore-item"]',
    "[data-video-id]", "[data-aweme-id]", "[data-post-id]"
  ].join(",");
  const captionSelector = [
    '[data-e2e="video-desc"]', '[data-e2e="browse-video-desc"]',
    '[data-e2e="feed-video-desc"]', '[data-e2e="video-description"]',
    '[data-e2e="user-post-item-desc"]', '[data-e2e="search-video-desc"]',
    '[data-e2e="search-card-video-caption"]', '[class*="-DivVideoDescription"]',
    '[class*="-DivCaptionContainer"]', "[data-caption]", "[data-description]"
  ].join(",");
  const authorSelector = [
    '[data-e2e="video-author-uniqueid"]', '[data-e2e="browse-username"]',
    '[data-e2e="video-author"]', '[data-e2e="video-username"]',
    '[class*="-H3AuthorTitle"]', '[class*="-SpanUserName"]'
  ].join(",");
  const unrelated = '[data-e2e="comment-list"],[data-e2e="related-videos"]';
  const postLink = 'a[href*="/video/"],a[href*="/photo/"]';
  const tagLink = 'a[href*="/tag/"]';
  const grids = [
    '[data-e2e="user-post-item-list"]', '[data-e2e="search-video-list"]',
    '[data-e2e="search_video-list"]', '[data-e2e="explore-list"]',
    '[class*="-DivVideoFeedV2"]', '[class*="-DivVideoFeed"]', '[role="grid"]'
  ].join(",");
  const hydration = 'script#__UNIVERSAL_DATA_FOR_REHYDRATION__,script#SIGI_STATE';
  const parsedScripts = new WeakMap();
  const postEvidence = `video,${postLink},${captionSelector}`;
  const blank = () => ({ captions: [], hashtags: [], accounts: [], ids: [] });

  function elements(node, selector) {
    return [...(node.matches?.(selector) ? [node] : []), ...node.querySelectorAll(selector)];
  }

  function links(node) {
    return elements(node, postLink)
      .filter(link => !link.closest(unrelated))
      .map(element => ({ ...rules.parseLink(element.href), element }))
      .filter(link => link.video);
  }

  function isBoundary(element) {
    return element.matches(`main,body,[role="main"],nav,aside,${grids}`);
  }

  function fallbackCard(seed) {
    const isLink = seed.matches(postLink);
    let candidate = isLink ? seed : seed.parentElement;
    for (let depth = 0; candidate && depth < 7 && !isBoundary(candidate); depth++) {
      const parent = candidate.parentElement;
      const videoCount = candidate.querySelectorAll("video").length;
      const relatedLinks = links(candidate);
      if (videoCount > 1 || new Set(relatedLinks.map(link => link.video)).size > 1) break;
      const hasCaption = candidate.querySelector(captionSelector);
      if (candidate.matches(cardSelector) ||
          parent?.matches(grids) ||
          (parent && !isBoundary(parent) && getComputedStyle(parent).display.includes("grid")) ||
          (hasCaption && (relatedLinks.length || videoCount === 1))) {
        return candidate;
      }
      candidate = parent;
    }
    return isLink ? seed : null;
  }

  function collectCards() {
    const found = new Set([...document.querySelectorAll(cardSelector)].filter(candidate =>
      !isBoundary(candidate) && !candidate.closest(unrelated) &&
      (candidate.matches(postEvidence) || candidate.querySelector(postEvidence)) &&
      new Set(links(candidate).map(link => link.video)).size <= 1));
    for (const seed of document.querySelectorAll(`video,${postLink}`)) {
      if (seed.closest(unrelated)) continue;
      let known;
      for (let node = seed; node && !isBoundary(node); node = node.parentElement) {
        if (found.has(node)) {
          known = node;
          break;
        }
      }
      if (known) continue;
      const fallback = fallbackCard(seed);
      if (fallback) found.add(fallback);
    }
    return [...found].filter(card => {
      for (let parent = card.parentElement; parent; parent = parent.parentElement) {
        if (found.has(parent)) return false;
      }
      return true;
    });
  }

  function addItem(result, item) {
    if (typeof item?.desc === "string" && item.desc.trim()) result.captions.push(item.desc);
    const author = typeof item?.author === "string" ? item.author : item?.author?.uniqueId;
    if (typeof author === "string" && rules.account(author)) result.accounts.push(rules.account(author));
    const tags = [
      ...(Array.isArray(item?.textExtra) ? item.textExtra.map(part => part?.hashtagName) : []),
      ...(Array.isArray(item?.challenges) ? item.challenges.map(part => part?.title) : [])
    ];
    for (const tag of tags) {
      if (typeof tag === "string" && rules.hashtag(tag)) result.hashtags.push(rules.hashtag(tag));
    }
  }

  function readHydration(script) {
    const source = script.textContent;
    const previous = parsedScripts.get(script);
    if (previous?.source === source) return previous.items;
    const items = new Map();
    try {
      const raw = JSON.parse(source);
      const scope = raw.__DEFAULT_SCOPE__;
      const item = scope?.["webapp.video-detail"]?.itemInfo?.itemStruct;
      if (typeof item?.id === "string") items.set(item.id, item);
      for (const [id, entry] of Object.entries(raw.ItemModule || scope?.["webapp.user-detail"]?.ItemModule || {})) {
        if (/^\d+$/.test(id)) items.set(id, entry);
      }
    } catch {
      // TikTok can render a page without embedded post data.
    }
    parsedScripts.set(script, { source, items });
    return items;
  }

  function indexedPosts() {
    const items = new Map();
    for (const script of document.querySelectorAll(hydration)) {
      for (const [id, item] of readHydration(script)) items.set(id, item);
    }
    return items;
  }

  function addText(result, nodes, names) {
    for (const node of nodes) {
      for (const name of names) {
        const value = name === "text" ? node.textContent : node.getAttribute(name);
        if (value?.trim()) result.captions.push(value);
      }
    }
  }

  function metadata(card, index) {
    const post = blank();
    const ownLinks = links(card);
    for (const link of ownLinks) {
      post.ids.push(link.video);
      if (link.account) post.accounts.push(link.account);
    }
    for (const element of elements(card, "[data-video-id],[data-aweme-id],[data-post-id]")) {
      const id = element.getAttribute("data-video-id") || element.getAttribute("data-aweme-id") ||
        element.getAttribute("data-post-id");
      if (id && /^\d+$/.test(id)) post.ids.push(id);
    }
    for (const id of new Set(post.ids)) addItem(post, index.get(id));

    for (const node of card.querySelectorAll(authorSelector)) {
      if (node.closest(unrelated)) continue;
      const link = node.closest("a[href]") || node.querySelector("a[href]");
      const author = link ? rules.parseLink(link.href).account : "";
      const handle = author || rules.account(node.textContent);
      if (handle) post.accounts.push(handle);
    }
    if (!post.accounts.length) {
      const author = [...card.querySelectorAll('a[href*="/@"]')].find(link =>
        !link.closest(`${captionSelector},${unrelated}`) && rules.parseLink(link.href).account);
      if (author) post.accounts.push(rules.parseLink(author.href).account);
    }
    const captions = elements(card, captionSelector).filter(node => !node.closest(unrelated));
    addText(post, captions, ["text", "title", "aria-label", "data-caption", "data-description"]);
    addText(post, [card, ...ownLinks.map(link => link.element)], ["title", "aria-label", "data-caption", "data-description"]);
    const thumbnails = [...card.querySelectorAll("img[alt],img[title]")]
      .filter(image => ownLinks.some(link => link.element.contains(image)) ||
        !image.closest(`a[href*="/@"],${authorSelector},${unrelated}`));
    addText(post, thumbnails, ["alt", "title"]);
    for (const link of card.querySelectorAll(tagLink)) {
      const tag = !link.closest(unrelated) && rules.parseLink(link.href).hashtag;
      if (tag) post.hashtags.push(tag);
    }
    return post;
  }

  function directMetadata(url, index) {
    const post = blank();
    if (url.account) post.accounts.push(url.account);
    if (url.hashtag) post.hashtags.push(url.hashtag);
    if (!url.video) return post;
    post.ids.push(url.video);
    addItem(post, index.get(url.video));

    const headUrl = document.querySelector('meta[property="og:url"]')?.content ||
      document.querySelector('link[rel="canonical"]')?.href || "";
    if (rules.parseLink(headUrl).video === url.video) {
      for (const meta of document.querySelectorAll('meta[property="og:description"],meta[name="description"],meta[property="og:title"]')) {
        if (meta.content?.trim()) post.captions.push(meta.content);
      }
    }
    const captions = [...document.querySelectorAll('[data-e2e="browse-video-desc"],[data-e2e="video-detail"] [data-e2e="video-desc"]')]
      .filter(node => !node.closest(unrelated));
    addText(post, captions, ["text", "title", "aria-label", "data-caption", "data-description"]);
    for (const node of captions) {
      for (const link of node.querySelectorAll(tagLink)) {
        const tag = rules.parseLink(link.href).hashtag;
        if (tag) post.hashtags.push(tag);
      }
    }
    return post;
  }

  function layoutSlot(card, members) {
    let slot = card;
    for (let node = card, depth = 0; node && !isBoundary(node) && depth < 4; node = node.parentElement, depth++) {
      if (members.some(other => other !== card && node.contains(other))) break;
      const style = getComputedStyle(node);
      if (style.scrollSnapAlign !== "none") slot = node;
      const parent = node.parentElement;
      if (!parent || parent.matches("body")) break;
      if (parent.matches(grids)) return node;
      const layout = getComputedStyle(parent);
      if ((layout.display.includes("grid") && !parent.matches("main")) ||
          (layout.scrollSnapType !== "none" && /auto|scroll/.test(layout.overflowY))) return node;
    }
    return slot;
  }

  return {
    cardSelector, captionSelector, fallbackCard, collectCards, indexedPosts,
    metadata, directMetadata, layoutSlot,
    relevant: `${cardSelector},${captionSelector},${authorSelector},${postLink},${tagLink},${hydration},video,source,audio,meta,link[rel="canonical"]`
  };
})();
