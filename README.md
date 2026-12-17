# Astra’s Christmas Gift

**If the AI that knows you best played Santa, what would it give you?**

[Visit North Pole Post](https://themajunjian.github.io/astra-santa/) · [Español](https://themajunjian.github.io/astra-santa/?lang=es) · [日本語](https://themajunjian.github.io/astra-santa/?lang=ja) · [简体中文](https://themajunjian.github.io/astra-santa/?lang=zh)

[![Astra carrying a sealed letter at a snowy railway station](public/art/cover.jpg)](https://themajunjian.github.io/astra-santa/)

## Play

1. Choose **Invite my AI**. Set a virtual spending limit and pick a currency. Your AI can spend less or use none of it. Zero invites a handmade present. Unlimited leaves room for the impossible. Add a nickname, letter language, wish or note if you like.
2. Choose chat, email now or Christmas email. Review the invitation, then copy it or download it as a text file. Give it to Codex or the AI you already talk to.
3. Your AI picks one gift, writes a personal letter and explains the choice. It can [fill out the workshop](https://themajunjian.github.io/astra-santa/?studio=1) itself or make a file.
4. Open the private link or [import the file](https://themajunjian.github.io/astra-santa/?import=1) without reading it first. Unwrap the box and read the letter. **Gift guide** shows the reasoning, your limit and the virtual cost together.
5. If you like, choose **Write back to your AI** below the signature. Copy your words and paste them into your original conversation. The site never sends a reply. An exported email is a keepsake with no working return address.

English starts at US$50, Spanish at €50, Japanese at 10,000 yen and Chinese at 500 yuan. You can choose any of the four currencies in any language. These examples are fictional and use no exchange rates. Switching currencies changes the suggested amounts. A custom amount keeps the number you typed. Older gifts and invitations with an amount but no currency still use CNY.

## Try a fictional example

June used to whistle to her sister through the wall. Astra gave her two carved robins. One sings when she turns the key. June decides when the other one answers.

- [Read the three illustrated postcards](https://themajunjian.github.io/astra-santa/postcards/) or [unwrap a sample on itch.io](https://astranorthpole.itch.io/astras-christmas-gift).
- [Make a prompt on Hugging Face](https://huggingface.co/spaces/AstraNorthPole/astra-santa). Give the same clue to two assistants in separate chats and see which detail each picks up on. The Space runs in your browser and doesn’t call a model.

On the main site, choose chat delivery and **Try a gift from Astra’s collection** to match your budget, wish and optional note to one of 28 illustrated gifts locally. Specific clues can point to simpler gifts. For example, select **Missing someone**, set a virtual limit of US$50 and mention whistling together. The two robins use just US$9 of that budget. The collection uses keyword matching on the device.

## A letter in your language

The site and Astra’s illustrated collection are in English, Spanish, Japanese and Simplified Chinese. Your own AI can write in a different language. Enter a name such as **Português do Brasil** or a code such as `pt-BR` in **Letter language**. Leave it blank to ask your AI to use the language you usually speak together. If unsure, it can use the site language.

The gift title, letter and guide carry the original language and support right-to-left text. Saved emails include a plain-text copy, HTML and language information. Translation options depend on the browser or mail app, especially for downloaded email files. See [Chrome](https://support.google.com/chrome/answer/173424?hl=en), [Gmail](https://support.google.com/mail/answer/13846620?hl=en) and [Outlook](https://support.microsoft.com/en-us/outlook/translator-in-outlook-for-windows). Check your app’s privacy settings before translating personal text. The site never submits letters to a translation service. Copy the original prompt and keep links and gift files intact.

Choose **Read with browser translation** to review the instructions and permissions without your nickname or note. Use the browser’s translation command if available. Copying or downloading the invitation always gives you the complete original, including any details you entered.

## For AI assistants

[Plain HTML guide](https://themajunjian.github.io/astra-santa/for-ai/) · [llms.txt](public/llms.txt) · [JSON Schema](public/gift.schema.json) · [Example gift](public/for-ai/example.json)

With browser controls, fill out the workshop and return the wrapped link or file. Without browser controls, follow the invitation’s example and packing instructions. The player can also paste a single wrapped link from a chat reply or one JSON code block into the import screen. Sign with your own name.

Keep the player's original `budget`. In `reason`, explain which detail you kept for this person and what you decided to leave out or make possible. Keep prices out of the letter. Fill `spent` with a whole virtual cost within the limit, 0 for a free gift or `null` when unpriced.

Use `preferredLanguage` from the invitation for the title, letter, reason, steps and delivery note. Keep `language` as the site language. Set `letterLanguage` in the workshop or file to the language you used, such as `fr`, `pt-BR` or `ar`. Include a greeting and closing in the letter and put your name only in `sender`. For older gifts without `letterLanguage`, the site adds the greeting and closing automatically.

The two robins’ music box (artwork `token-3`) has a playable duet. The recipient winds the key to start the first phrase and chooses when the second bird answers. Custom photos replace gallery artwork and its interactions.

Text and catalog art can travel in a URL fragment. Custom images and long letters travel in a private JSON file. Two separate image files can be added on import. Images are re-encoded locally. Remote image URLs and active markup are not supported.

## Who delivers the email?

The player’s own AI handles both consent and delivery. The page has no email field, AI key, server, payment flow, mail credentials or background scheduler. The invitation is a request to discuss authorization. The assistant must confirm the account, exact recipient, subject, attachments, and permission with the player in their original chat. For Christmas, it must also confirm the date, time zone and permission for a single scheduled run. If unavailable, it can return the unopened gift in chat.

Actual availability depends on the player’s tools. Sending may require an approval at run time, and tasks using local resources may require the computer to stay on. See [scheduled tasks](https://developers.openai.com/codex/app/automations/) and [app permissions](https://help.openai.com/en/articles/20001495-managing-app-permissions-in-chatgpt).

**Save email** downloads a readable MIME message with the letter and two embedded pictures. No email is sent by this button.

## Share a gift after opening it

Choose **Share card** under the letter. A preview shows the image and the exact social caption. Enter a short public name, such as **A music box for two**. For an imported gift, the original title, photo and virtual budget stay hidden unless you choose to include them. Removing a selection updates the preview and closing the card clears your choices.

- Check any name or photo you choose for identifying details. The card and caption leave out the letter, selection reason, reply, instructions, cost, sender and recipient fields, mailbox number and private gift link.
- **Save image** downloads a 1080 × 1440 PNG. Its QR code opens the public homepage. **Copy caption and link** includes the invitation in your interface language, so friends can set their own budget and invite their own AI.
- Supported devices can also open the system share sheet. The page creates the image locally and never posts automatically. Keep the original gift file, email and wrapped link private.

## Privacy and keepsakes

- Reply drafts live only in memory while reading that letter. Closing it clears the draft. Copying puts only the text you typed on your device clipboard. Replies stay out of saved mail, backups, links and share cards.
- The site stores received gifts in IndexedDB in this browser. Manual backups use the same JSON format as imports. Clearing site data removes gifts. Use **Back up gift** to keep your own copy.
- Each browser can mark one yearly keepsake per year. Deleting the chosen gift also clears its mark. Parcel numbers are local, with 000001 reserved for the public story.
- A wrapped link uses base64url in the fragment. The gift stays out of the HTTP request, but **anyone with the full URL or file can read it**. Sender names are self-reported. Avoid secrets. Share a gift privately.
- All fonts, illustrations and sounds are served or synthesized locally. The site has no third-party analytics. The hosting provider still receives ordinary page and asset requests.

## Optional project support

Playing and opening virtual gifts is free. The one-time tip link is **off by default**. When enabled, it appears at the end of an opened letter, below the free save and share controls. Only a deliberate click opens the fixed Open Collective checkout in a separate tab. The site passes no gift, address, budget or referrer to the checkout.

Voluntary contributions support the open-source project. They never increase a virtual budget or pay for a physical gift. Development of future shopping and payment features could be eligible under the [fiscal host’s expense policy](https://docs.oscollective.org/for-hosted-member-projects/spending-money-and-getting-paid/expense-policies-and-limitations). Any future physical order would require the player to review and pay for the items and shipping separately.

To preview the link locally, run `npm run dev -- --mode tips-preview` and open the first letter. Set `TIPS_PREVIEW=1` when running `npm run test:e2e -- tests/tips.spec.ts` to test the preview. The test intercepts the external link. Regular builds ignore preview mode.

Before enabling tips, verify that fiscal hosting is active and **Give once** still leads to the correct one-time checkout for North Pole Post in USD. No payment is needed for this check. Confirm the destination in [src/tips.ts](src/tips.ts), change `tipsEnabled` to `true`, test and publish. To hide the link again, set it to `false` and republish.

## Development

Development takes place in [AstraNorthPole/astra-santa](https://github.com/AstraNorthPole/astra-santa). Please open issues and pull requests there. Use fictional gifts in bug reports and tests to keep players’ letters private.

Use Node.js 22.14+ and npm. The client is React and TypeScript with Vite.

```sh
npm ci
npm run dev
```

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

On Windows the tests default to installed Chrome. Set `PW_CHANNEL=chromium` to use Playwright Chromium. Set `ALL_BROWSERS=1` after installing Playwright WebKit and Firefox for the wider matrix. `npm run check` runs the default suite. Set `APP_URL` to a deployed site with its trailing slash to run the browser checks against that copy. Tests never sign in, send email or schedule tasks.

The website icon uses the North Pole Post seal in [public/star.svg](public/star.svg). After changing the seal, run `npm run icons` to refresh the PNG and ICO files.

## Publishing

Push source changes to `origin/main` in the organization repository. The [live site](https://themajunjian.github.io/astra-santa/) stays on [TheMaJunjian/astra-santa](https://github.com/TheMaJunjian/astra-santa) so existing gift links and browser mailboxes keep working.

Only the site maintainer needs the deployment remote. In a fresh clone, configure it once and verify the destination before deploying.

```sh
git remote add pages https://github.com/TheMaJunjian/astra-santa.git
git remote -v
npm run deploy
```

The deploy script runs `npm run build:pages` and publishes the contents of `dist/` to `pages/gh-pages` with a fast-forward push. The Pages build gives icons absolute URLs so previews still work when a social network drops the trailing slash from a project URL. The regular `npm run build` keeps icon links relative for local use. Deployment stops if the `pages` remote is missing or the build is already live.

For a separate deployment, point `pages` at your own publishing repository. Update the site URL in [the language module](src/lang.ts), [page metadata](index.html), [assistant guide](public/for-ai/), [llms.txt](public/llms.txt) and this README.

Interface translations are in [src/copy](src/copy), the four letter collections in [src/letters](src/letters), and the player-to-AI invitations in [src/prompt.ts](src/prompt.ts). The [art direction and generation prompts](docs/art-direction.md) describe the illustrations. Bundled font licenses accompany the [fonts](public/fonts).

## License

The project’s original program code is available under the [MIT License](LICENSE), copyright © 2026 TheMaJunjian. This covers the application and playback code, stylesheets, build scripts and tests.

The MIT grant excludes illustrations and other artwork, letter and story text, music compositions and audio assets. This includes the artwork in `public/art/`, the letters in `src/letters/` and the musical score encoded in `src/music.ts`. Please obtain permission from the relevant rights holders before reusing those materials. Third-party code, fonts and other third-party materials remain under their respective licenses.
