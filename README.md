# CampusCode Support Chat

Simple WhatsApp-style support chat for OpenVerse '26.

- Students open the link, enter team name + email, and chat with CampusCode support.
- Admin opens the same link with `#admin`, enters the admin password, and replies from a WhatsApp-style inbox.
- Realtime messages use a same-origin HTTPS polling API (`api/chat.js` on Vercel, 443) with MQTT as a secondary path. Public MQTT brokers use non-443 wss ports that many networks block (admin stuck on connecting), so the API is primary. No database: events live in function memory only and expire within minutes.
- Chat history is saved in each device's browser. Keep the admin tab open during support hours so no live message is missed.

## Deploy
Import this repo in Vercel as a static site. No build command or environment variables needed.

## Media + storage cleanup
- Students and admin can send images (auto-compressed) and videos (max 8 MB).
- No database/storage service is used: media travels in chunks over the chat API and lives only in the two browsers.
- Media is deleted when the student clicks **End Chat**, or after **5 minutes of inactivity** — on both student and admin side.

## Chat close + deletion (fixed 25 Dec 2026)
- Student **End Chat** or admin **Resolved** closes the chat permanently: composer locks on both sides, further messages are ignored, and the closed chat cannot reopen (retained close signal + session tombstone).
- Message content is deleted immediately on close; the remaining closed record auto-deletes within ~3 minutes (checked every 30s and on page load).
- Reopening the app after closing starts fresh at the join screen — the ended chat is not restored. A new doubt = Start New Chat (new session).

## All 30 features (25 Dec 2026)
Student: typing indicator, online/last-seen, voice notes (60s), image sharing, file/PDF sharing (2 MB), satisfaction rating, FAQ quick-answers bot, chat history download, unread badge + sound, language toggle EN/Telugu/Hindi.
Admin: editable canned replies, chat assignment, multi-admin sync (meta events), SLA waiting timers, student info panel, search (team/email/tag), tags/categories, broadcast announcement, offline auto-reply, admin activity log.
Safety: admin password stored only as SHA-256 hash in code (client-side check — static site limit), spam/abuse filter + rate limit, block user, auto-close after 30 min inactivity, report issue button.
Platform: notifications (Notification API + service worker; true Web Push needs a backend), installable PWA (manifest + service worker), dark mode, support analytics (aggregates only), export CSV + printable PDF report.
Closed-chat deletion still applies: content wiped on close, record purged in ~3 mins; ratings/stats keep aggregates only.
