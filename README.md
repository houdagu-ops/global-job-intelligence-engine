# Global Job Intelligence Engine — starter

A private-use job-search dashboard starter built with React + Vite.

## Run locally
1. Install Node.js (LTS): https://nodejs.org/
2. Open a terminal in this folder.
3. Run `npm install`
4. Run `npm run dev`
5. Open the local URL printed by Vite.

## Current status
This first build contains the responsive search interface and editable filters. It intentionally displays no fabricated job listings. Live job-source connectors, secure authentication and deployment protection are not implemented yet.

## Important privacy note
A static website hosted on a public URL is not private merely because the link is unlisted. Before publishing personal data or saved searches, add authentication and access protection (for example Cloudflare Access) and keep API credentials server-side.

## Next development milestones
- Add server-side source connectors (Greenhouse, Lever and other permitted feeds).
- Add result normalization and deduplication.
- Add secure authentication and private saved searches.
- Add relevance scoring.
- Deploy behind access control.
