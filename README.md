<img src="assets/icon.svg" width="64" height="64" alt="">

# citybuilder

An isometric city builder that runs straight from one HTML page, set somewhere between Hong Kong and Monaco: hillside towers, harbour, neon by night.

**Play:** https://wozacosta.github.io/citybuilder/

![A business district with a TV tower](assets/screenshot.jpg)

## What's in it

- **A city that grows at its own pace:** a 96×96 map of hills and harbour. A handful of buildings rise each month, so watching it fill in is calm.
- **Zones:** residential, commercial and industrial, plus historic centre, tourism and education. Buildings grow through five levels, and run-down ones go grimy before they decline.
- **Business districts:** skyscrapers cluster in up to three districts that form as the city grows. Residential towers only rise when homes are badly short.
- **Hills and tunnels:** roads and hillsides slope, buildings on a slope stand on retaining walls, and roads tunnel through mountains.
- **Elevated walkways:** glass footbridges and covered decks link the towers of busy districts.
- **Roads:** normal streets, freeways, streets with bike lanes, and pedestrian streets.
- **Streets laid the European way:** a new city plans itself with rings around the old town, avenues that wander out from it and lanes that sweep round their corners.
- **Transport arrives on its own:** up to five tram lines, a gondola to the summit, a funicular up the steepest hillside, subway stations (some open inside tower podiums), an airport, and an elevated monorail out to it once the city reaches 4,000 people.
- **Landmarks:** 21 monuments, 3 stadium types and 4 TV and communication towers.
- **Events:** a company moving its HQ to town, a film shot there, storms. Each one changes the numbers.
- **Disasters:** fires that spread from roof to roof, tornadoes and air raids, at random or from the 🔥 button. Ruined lots are rebuilt after a few months.
- **Plan:** one button lays out a whole city with zones, roads, parks and landmarks.
- **Day and night**, with lit windows and neon signs.

![The city at night](assets/night.jpg)

Open `index.html` in a browser; there's nothing to install or build (keep the `assets` folder next to it). The game saves to `localStorage`.

## Graphics

Buildings are 3D models baked into sprites, about 1,020 of them. Some come from [Kenney's](https://kenney.nl) City Kits (CC0). The rest are built in three.js: stadiums, TV towers, monuments, run-down mansion blocks, and a procedural generator (`buildings.js`) with some fifty kinds of building, from villas, Belle Époque blocks and shophouses to housing estates, glass towers, markets, refineries and port cranes. Press **G** or 🏙 to switch to the original hand-drawn sprites.

The sprites live in atlas pages under `assets/atlas/`: one image by day and one of the night lights per page. The game fetches a page only when a building on it comes into view, so the page itself opens at once.

To re-bake the sprites, see `tools/bake/`:

1. Unzip Kenney's City Kit Commercial, Industrial, Suburban and Roads into `tools/dl/commercial`, `industrial`, `suburban` and `roads`.
2. In `tools/bake`, run `npm install`.
3. Run `node bake.js`. It needs Google Chrome installed and writes `baked.json` and preview PNGs. `node preview.js 'R3:h*'` renders a contact sheet of some recipes without a full bake.
4. Run `python3 embed.py` to write the atlas pages and list them in `index.html`. `python3 embed.py --inline` embeds them in `index.html` instead: one self-contained file of about 11 MB.

The tile recipes are in `recipes.js` and the custom models are in `models.js`.

## Performance

The ground, and from far away the whole standing city, is drawn once into cached pieces of canvas and redrawn only where a tile changes; traffic, water, smoke and lights are drawn live on top. Sprites are kept at three sizes and the game uses the one the zoom needs.

Created in [T3 Code](https://t3.codes).
