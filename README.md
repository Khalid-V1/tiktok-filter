# TikTok Filter

**Status: v1.0.0.**

Filter posts and accounts across desktop TikTok, including For You, Following, search, and profile grids. Matching items disappear from the page and the layout closes the space they occupied. Direct links to filtered profiles, posts, or hashtags return to For You automatically.

## Disclaimer

TikTok Filter is an independent browser extension and is not affiliated with, endorsed by, or sponsored by TikTok or ByteDance.

TikTok and its associated trademarks are the property of their respective owners.

The extension uses a TikTok-inspired color palette while maintaining its own independent visual identity.

## Install on Chrome

1. Clone this repository or choose **Code → Download ZIP** on GitHub and extract the ZIP.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`.
4. Open TikTok’s For You feed or refresh its tab if it was already open.

Use the **Language** menu at the top of the popup to choose a language. The popup remembers your choice.

## Add or change rules

Click **TikTok Filter** in your browser's Extensions menu. Enter one rule per line. Select **Save changes** to apply all rule lists and the filtering switch to open TikTok tabs.

| Tab | What matches | Example |
|---|---|---|
| Keywords | Whole words and phrases in captions and available post titles or thumbnails' text descriptions | `game ending` |
| Hashtags | Exact tags in the caption or hashtag links | `#spoileralert` |
| Accounts | Exact TikTok handles in feeds, account listings, and direct URLs across TikTok web | `@example_creator` |
| Post IDs | Exact numeric video or photo IDs, with full TikTok post URLs accepted as input | `7123456789012345678` |

To hide one specific clip, paste its full TikTok URL into **Post IDs**. **Export** saves your rules to a JSON backup. **Import** also accepts backups from the earlier TikTok Feed Shield versions.

Filtering takes place in your browser. TikTok still keeps your follows and account settings. A title shown only inside a video or drawn onto a thumbnail may require a Post ID rule. Rules are stored in this browser profile.

## Contributing

Read the [contributor guide](CONTRIBUTING.md) before opening a pull request.
