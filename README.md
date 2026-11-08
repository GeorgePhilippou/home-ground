# Home Ground

A map of every Premier League and EFL stadium (92 clubs, 2025–26 line-up), each pinned with its club crest. Pick a spot (your GPS location, a postcode or a town, or a tap on the map) and it shows your three nearest clubs with straight-line distances. The closest one is your "home club".

- `index.html`, `style.css`, `app.js`: a static page that uses Leaflet and OpenStreetMap tiles. There's no build step.
- `clubs.js`: generated data (name, league, stadium, coordinates, crest URL, colours).
- `tools/clubs_source.tsv`: the hand-edited club list. Edit it, then run `python3 tools/build_data.py` to refresh coordinates and crests from Wikipedia.
- Search uses [postcodes.io](https://postcodes.io) (free, no key).
- Share links: the URL hash holds the pinned spot, e.g. `#53.56511,-0.08383,Grimsby`.

Run locally: `python3 -m http.server 8961`, then open http://localhost:8961. Geolocation needs localhost or https.
