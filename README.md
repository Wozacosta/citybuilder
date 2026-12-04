<img src="assets/icon.svg" width="64" height="64" alt="">

# citybuilder

An isometric city builder that runs straight from one HTML page, set somewhere between Hong Kong, Monaco and an old European river town: hillside towers, a walled old town, harbour, neon by night.

**Play:** https://wozacosta.github.io/citybuilder/

![A business district with a TV tower](assets/screenshot.jpg)

## What's in it

- **A city that grows at its own pace:** a 96×96 map of hills and harbour. A handful of buildings rise each month, so watching it fill in is calm.
- **Zones:** residential, commercial and industrial, plus historic centre, tourism and education. Buildings grow through five levels, and run-down ones go grimy before they decline.
- **Business districts:** skyscrapers cluster in up to three districts that form as the city grows. Residential towers only rise when homes are badly short.
- **Hills and tunnels:** roads and hillsides slope, buildings on a slope stand on retaining walls, and roads tunnel through mountains.
- **Elevated walkways:** glass footbridges and covered decks link the towers of busy districts.
- **Roads:** narrow lanes, streets and main avenues, freeways, streets with bike lanes, and pedestrian streets. Cars follow the curves.
- **Streets laid the European way:** a new city plans itself around a walled old town and its cathedral, with squares and fountains, rings, avenues that wander out and lanes that sweep round their corners.
- **Water:** a river crosses the map, with canals, stone quays, bridges, barges and tour boats, and a harbour with ferries.
- **Transport arrives on its own:** up to five tram lines, gondolas to the summits, funiculars up the steepest hillsides, metro lines (their map shows in x-ray view, **X**), a railway with trains, bike-share docks, an airport with jets, and an elevated monorail out to it.
- **People:** pedestrians on the pavements and cyclists on the bike lanes, busiest at rush hour. Offices go dark at night and most windows go out in the small hours.
- **Seasons and weather:** spring, summer, autumn leaves and winter snow on every roof, turning each in-game day (or pick one with the season button or **Y**). Rain wets the streets with reflections, snow falls, fog rolls in from the sea.
- **Neighbourhoods with a character of their own:** districts find their identity as the city grows, and they get a name on the map. A tech valley forms near the university, a bohemian quarter in the old workshops, a student quarter, posh villas on the hills and by the sea, and rough estates out by the freeway and the factories. Each grows differently (taller offices, low-rise studios, buildings that run down). Each looks different too: the colour of the pavements, murals, hedges, broken streetlights, tennis courts, basketball courts. They spread, fade and turn into one another: artists move into cheap estates, then rents soar and they move on.
- **Nightlife:** bars and clubs open on the right streets. Nightlife streets get strings of lights, terraces and crowds from 9 pm, and clubs have queues, bouncers and searchlights. Some nights an old warehouse hosts a rave with lasers through the roof, and sound systems roll out to a field or a hilltop for a free party that goes on till late morning. With sound on, you hear the kick drum when one is in view. **Event** can start either.
- **Landmarks:** 26 monuments, among them a giant Ferris wheel, an opera house, a colossus, a botanical garden and a hilltop castle that grow arts, castle and fairground quarters around them. Stadiums light up on match nights.
- **Events:** a company moving its HQ to town, a film shot there, festivals with fireworks over the water, street markets, a marathon, a carnival parade, a UFO, the northern lights and heatwaves. Each one changes the numbers.
- **Disasters:** fires, tornadoes, air raids, earthquakes, floods, a meteor, blackouts and riots, at random or from the 🔥 button. Ruined lots are cleared, then rebuilt under scaffolding and cranes.
- **Plan:** one button lays out a whole city with zones, roads, parks and landmarks.
- **Day and night**, with lit windows and neon signs (**N** to switch).

### Watching tools

- 📈 a graph of population, jobs and funds over time.
- ⏪ a time-lapse of the city's growth (**L**).
- 📷 photo mode, which hides the panels and saves a picture (**P**).
- 🔇 a soft ambient soundscape, off by default.
- 🔗 a link that starts a new city on the same land (`?seed=1234`).
- Works offline once loaded, and can be installed as an app.

![The city at night](assets/night.jpg)

Open `index.html` in a browser; there's nothing to install or build (keep the `assets` folder next to it). The game saves to `localStorage`.

## Graphics

Buildings are 3D models baked into sprites, about 1,020 of them. Some come from [Kenney's](https://kenney.nl) City Kits (CC0). The rest are built in three.js: stadiums, TV towers, monuments, run-down mansion blocks, and a procedural generator (`buildings.js`) with some fifty kinds of building, from villas, Belle Époque blocks and shophouses to housing estates, glass towers, markets, refineries and port cranes. Press **G** or 🏙 to switch to the original hand-drawn sprites.

The sprites live in atlas pages under `assets/atlas/`: one image by day, one of the night lights and one of the snow on the roofs per page. The game fetches a page only when a building on it comes into view, so the page itself opens at once.

To re-bake the sprites, see `tools/bake/`:

1. Unzip Kenney's City Kit Commercial, Industrial, Suburban and Roads into `tools/dl/commercial`, `industrial`, `suburban` and `roads`.
2. In `tools/bake`, run `npm install`.
3. Run `node bake.js`. It needs Google Chrome installed and writes `baked.json` and preview PNGs. `node preview.js 'R3:h*'` renders a contact sheet of some recipes without a full bake.
4. Run `python3 embed.py` to write the atlas pages and list them in `index.html`. `python3 embed.py --inline` embeds them in `index.html` instead: one self-contained file of about 11 MB.

The tile recipes are in `recipes.js` and the custom models are in `models.js`.

## Performance

The ground, and from far away the whole standing city, is drawn once into cached pieces of canvas and redrawn only where a tile changes; traffic, water, smoke and lights are drawn live on top. Sprites are kept at three sizes and the game uses the one the zoom needs.

Created in [T3 Code](https://t3.codes).
