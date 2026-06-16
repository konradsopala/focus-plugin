# 🎯 Focus — Website Blocker with an Accountability Partner

A Chrome extension that blocks distracting websites during the hours you set —
but with a twist that makes it actually stick: **you can't unblock a site
yourself.** When you create a block, an *accountability partner* of your choosing
is emailed a secret unlock code. The only way to lift the block early is to ask
them for that code. If you're going to lock yourself out, someone else should
hold the key.

---

## ✨ Features

- ⏰ **Time-based blocking** — block sites only during specific hours (e.g. 9 AM–5 PM)
- 🌙 **Overnight windows** — supports ranges that cross midnight (e.g. 10 PM–6 AM)
- 🔒 **Accountability partner** — a partner is emailed the unlock code; **you never see it**
- 🔑 **Code-gated unlock** — the only way out is the code your partner holds
- ☁️ **Synced rules** — your rules follow you across devices via Chrome sync
- 💪 **Encouraging block page** — a friendly nudge instead of a dead end

---

## 🧠 How accountability works

```
You add a block ──▶ Backend generates a code ──▶ Code is emailed to your partner
                          │                                     │
                  stores only a HASH                   you NEVER see it
                          │                                     │
You want to unblock ──▶ enter the code your partner gives you ──▶ verified ──▶ unblocked
```

The unlock code is created on the server, and **only a hash of it is stored** —
the plaintext is sent straight to your partner's inbox and never returned to the
extension. That's what makes the block real: there's no button in the UI that
quietly lets you out.

> ⚠️ **Honest caveat:** this is *accountability-ware*, not hard security. A
> determined person can still disable the whole extension from
> `chrome://extensions`. The value is the friction plus a partner who knows
> you committed — not cryptographic enforcement.

---

## 📸 What it looks like

### The popup — set a block and name your partner

Click the Focus icon, enter the site, your focus window, and your partner's
email. When you tap **Add rule & email code**, the code is sent to them. To
unblock later, hit **Unlock** on a rule and type the code they give you.

![Focus popup](docs/popup.png)

### The block page — shown when you visit a blocked site

![Blocked page](docs/blocked.png)

---

## 🧰 Part 1 — Run the accountability backend

The emailing happens on a small Node server in [`server/`](server/) that uses
[Resend](https://resend.com) to deliver the code. You need this running for
blocks to work.

1. **Get a Resend API key** — sign up free at [resend.com](https://resend.com)
   and create an API key. For quick testing you can use the built-in sender
   `onboarding@resend.dev`, which only delivers to the email address you signed
   up with. For real use, verify your own domain in Resend.
2. **Configure and start the server:**
   ```bash
   cd server
   npm install
   cp .env.example .env        # then edit .env and paste your RESEND_API_KEY
   npm start
   ```
   You should see `Focus accountability server on :3000`.
3. **(Optional) Deploy it** to any Node host (Render, Railway, Fly.io, a VPS…)
   so it's always available. Then update `API_BASE` in
   [`config.js`](config.js) to your deployed URL instead of `http://localhost:3000`.

> The server stores blocks in a local `blocks.json` file — fine for personal use.
> Swap [`server/store.js`](server/store.js) for a real database if you scale up.

---

## 🚀 Part 2 — Install the extension

Focus isn't on the Chrome Web Store yet, so you load it manually (~30 seconds):

1. **Download** this repository — click **Code → Download ZIP** on GitHub and unzip
   it, or clone it:
   ```bash
   git clone https://github.com/konradsopala/focus-plugin.git
   ```
2. Open Chrome and go to **`chrome://extensions`** (paste it into the address bar).
3. Turn on **Developer mode** using the toggle in the **top-right corner** (1).
4. Click **Load unpacked** (2) and select the `focus-plugin` folder you downloaded.

![Load unpacked in chrome://extensions](docs/install.png)

That's it — the Focus icon now appears in your toolbar. Pin it by clicking the
🧩 puzzle icon and the pin next to **Focus**, so it's always one click away.

---

## 🛠️ Part 3 — Set up your first block

1. Click the **🎯 Focus** icon in your toolbar.
2. In **Domain**, type the site to block (e.g. `reddit.com`). Leave off `www.`
   and `https://` — just the bare domain.
3. Set **Block from** and **to** — the daily window during which the site is blocked.
4. Enter your **accountability partner's email** (and optionally their name).
5. Click **Add rule & email code**. The partner is emailed the unlock code, and
   the site is now locked.

During the blocked hours, any attempt to open that site is redirected to a
"Stay focused!" page. Outside those hours, the site works normally.

### Unblocking early

1. Open the popup and click **Unlock** on the rule.
2. Ask your partner for the code from their email, type it in, and hit **Confirm**.
3. On a correct code, the block is removed. The code stays valid (reusable), so
   your partner doesn't need to keep generating new ones.

> **Tip:** Subdomains are covered automatically — blocking `youtube.com` also
> blocks `m.youtube.com` and `music.youtube.com`.

---

## ❓ FAQ

**Can I see the unlock code anywhere?**
No — by design. It's generated on the server, hashed, and emailed only to your
partner. The extension never receives the plaintext.

**Does it block sites I already have open?**
It blocks new navigations and page loads. Reloading an already-open blocked tab
during focus hours redirects it to the block page.

**Where are my rules stored?**
Your *rules* live in Chrome's synced storage. Only the partner's email and the
block's code hash touch the backend.

**Can I block during a window that crosses midnight?**
Yes — set, for example, **22:00** to **06:00** and it will block overnight.

**What if the server is down when I try to unblock?**
You'll see "Can't reach the server." Verification needs the backend, so keep it
running (or deployed) while you rely on Focus.

---

## 🧩 How it works

| Path | Role |
|------|------|
| `manifest.json` | Extension configuration (Manifest V3) |
| `background.js` | Service worker that intercepts navigation and applies rules |
| `popup/` | The toolbar popup UI (add rules, unlock with code) |
| `config.js` | Backend URL the extension talks to |
| `blocked.html` | The page shown when a site is blocked |
| `server/` | Node + Resend backend that emails codes and verifies them |
| `icons/` | Toolbar icons |

The service worker listens for navigation events, checks the destination domain
against your enabled rules, and — if the current time falls inside a rule's
window — redirects the tab to the block page. Creating and lifting a block both
go through the backend so the unlock code can stay hidden from you.

### Backend API

| Endpoint | Purpose |
|----------|---------|
| `POST /api/blocks` | Generates a code, emails it to the partner, stores the hash. Returns a `blockId` (never the code). |
| `POST /api/blocks/:id/verify` | Checks a submitted code against the stored hash. Returns `{ valid }`. |
| `GET /health` | Liveness check. |

---

## 📄 License

ISC
