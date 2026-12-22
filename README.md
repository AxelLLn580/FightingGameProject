# Fighting-Verse

Fighting-Verse is an original 2D fighting game prototype with combo chains, directional blocking, and meter cancels.

[Play the public Vercel build](https://fighting-game-project.vercel.app/).

Open `public/index.html` in a desktop browser and choose **Skip** for offline play. **Training Room** has a stationary dummy. **Local Versus** offers a two-player match on one keyboard or a CPU opponent on Easy, Medium, or Hard.

## Accounts and online play

Run `npm install` and `npm start`, then open `http://localhost:8080`. Create an account or log in to save your keyboard layouts and join online matchmaking. Both online players use their own Player 1 bindings. Two accounts must connect to the same running server to find a match.

The Leaderboard lists accounts on that server and records completed online matches, forfeits, and disconnect wins. The server stores accounts, layouts, and results in `data/accounts.json`. For access over the internet, host the server behind HTTPS and set `SECURE_COOKIES=1`.

Vercel uses the Express export in `server.js`. The HTML, CSS, and browser JavaScript are under `public/`. The home page, `/healthz`, and Tutorial move lookup work directly on Vercel. Set `GAME_SERVER_URL` to the HTTPS URL of the persistent game server to enable accounts, online matchmaking, and leaderboard data on that deployment.

To enable hosted accounts and saved controls without hosting the match server, connect a free PostgreSQL integration from the Vercel dashboard and make its `DATABASE_URL` or `POSTGRES_URL` available to Production. Redeploy after connecting the database. Account tables initialize on the first account or leaderboard request. If `GAME_SERVER_URL` is configured, the game uses that server instead for accounts and matchmaking.

Keep local configuration in the ignored `.env` file and production values in Vercel's Environment Variables settings. Use a throwaway password for class testing. Choose **Skip** to demo guest play without creating an account.

| Action | Player 1 | Player 2 |
| --- | --- | --- |
| Move | A / D | Left / Right |
| Jump | W | Up |
| Crouch | S | Down |
| Light punch | J | Numpad 4 |
| Heavy punch | I | Numpad 8 |
| Light kick | K | Numpad 5 |
| Heavy kick | L | Numpad 6 |
| SPC | O | Numpad 7 |

On the ground, press **down → forward + punch** to fire a projectile. Forward is toward the opponent. Light punch releases a slow projectile quickly for 12 base damage. Heavy punch has a longer startup and releases a faster projectile for 24 base damage.

On the ground, press **forward → down + punch** for a dragon punch. Light starts in 6 frames and deals 19 base damage. Heavy starts in 11 frames, rises higher, and deals 31 base damage.

Press **Light Punch + Heavy Punch** after either motion for its EX version. EX Projectile starts in 8 frames and deals 34 base damage. EX Dragon Punch starts in 5 frames, deals 42 base damage, and launches the opponent. The attacker can jump using the jump input. Time a light punch as the opponent falls to continue the combo.

Press **down → back + kick** for a dive kick. On the ground, light is a short low slide and heavy is a longer mid slide. In the air, light dives steeply at a slower speed and heavy dives faster at a shallower angle.

Press **down → back + both kicks** for the EX dive kick. The grounded EX rushes across the screen and stops when it hits or is blocked. The air EX hits up to three times and launches on its final hit.

EX specials add REV heat when they start. EX Projectile adds 15%, EX Dragon Punch adds 20%, EX Ground Dive Kick adds 18%, and EX Air Dive Kick adds 20%. Cooling starts after two seconds without an EX. At 100%, movement slows by 25% and EX and SPC lock until the gauge empties. An overheated gauge takes about 9.3 seconds to drain once cooling starts. Correct blocks while overheated take 10% of the attack's base damage, rounded down to at least 1 damage. Chip damage can end the round.

Hold away from the opponent to block highs and mids. Hold down and away to block lows and mids. For Player 1, that's **A** and **A + S** when facing right, or **D** and **D + S** when facing left. Light punch hits high, heavy punch hits mid, and both kicks hit mid when standing and low when crouching.

Try **light punch → light kick → heavy punch → heavy kick**. Press each input as the previous strike connects. Press **SPC** within eight frames of a hit to spend one Cancel Bar and end the move early. Your opponent runs at 45% speed until you land another clean hit. The bar holds up to three stocks and gains 20 charge for taking a hit, 15 for landing a hit, and 8 for blocking.

Local Versus is best of three. The first player to win two rounds wins the match. REV resets between rounds and unused Cancel Bar charge carries over.

Press **Light Punch + Light Kick** to throw a nearby grounded opponent through their guard. Hold back with both buttons to switch sides and throw backward. The defender can press both buttons within six frames of being grabbed to break the throw and create space.
