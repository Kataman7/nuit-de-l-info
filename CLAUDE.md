@AGENTS.md

## Spécifique à Claude Code

- Les skills GSAP officielles sont dans `.claude/skills/` (core, react, timeline, scrolltrigger, plugins, performance, utils) : elles se chargent seules quand on anime avec GSAP.
- Pour vérifier visuellement, brancher le serveur MCP Playwright (Microsoft) une fois sur sa machine :
  `claude mcp add playwright -- npx @playwright/mcp@latest`
  puis : ouvrir `http://localhost:5173`, capture en 1440 x 900 et 390 x 844, lire la console.
- Skills optionnelles de Vercel (View Transitions React, règles de design web) : `npx skills add vercel-labs/agent-skills`. Elles ne sont pas copiées ici, faute de licence dans leur dépôt.
- Lancer Claude Code depuis la racine du dépôt pour que ce fichier et les skills soient chargés.
