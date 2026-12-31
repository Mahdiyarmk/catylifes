# CAT LIFE — Multiplayer prototype v2

This update replaces the primitive block town with a more detailed procedural 3D neighborhood, an over-the-shoulder follow camera, improved cat geometry, and one generated home per connected player.

## Run
- Node.js 18+
- `npm install`
- `npm start`
- Open `http://localhost:3000`

## Deploy
Keep `package.json` and `server.js` in the service root. Build command: `npm install`. Start command: `npm start`. Use a Node service that supports persistent WebSocket connections.

## Important limitations
This is still a browser prototype, not a finished realistic game. Cat and house visuals are procedural Three.js geometry, not professional rigged 3D assets. Homes currently exist only while their owner is connected; furniture placement, saving, accounts, and entering/interior rooms are not implemented yet. A production-quality cinematic game needs authored 3D models, animations, persistent storage, and more server-side gameplay systems.
