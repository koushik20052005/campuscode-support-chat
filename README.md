# CampusCode Support Chat

Simple WhatsApp-style support chat for OpenVerse '26.

- Students open the link, enter team name + email, and chat with CampusCode support.
- Admin opens the same link with `#admin`, enters the admin password, and replies from a WhatsApp-style inbox.
- Realtime messages use MQTT over WebSockets (HiveMQ public broker), so no database or paid backend is needed.
- Chat history is saved in each device's browser. Keep the admin tab open during support hours so no live message is missed.

## Deploy
Import this repo in Vercel as a static site. No build command or environment variables needed.
