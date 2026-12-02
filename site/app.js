// ---------- TELLING THE READER WHEN SOMETHING DIDN'T LOAD ----------
// Each problem gets a key, so fixing one (e.g. trees load on the next try) doesn't hide another.
// The message shows in the status line and in a box on top of the map.
const problems = {};
let normalStatus = '';   // the latest normal status message ("Zoom in to see…", "120 public trees in view.")

function setProblem(key, text) {
  if (text) { problems[key] = text; } else { delete problems[key]; }
  const messages = Object.keys(problems).map(function (k) { return problems[k]; });

  const mapDiv = document.getElementById('map');
  let box = document.getElementById('map-message');
  if (!messages.length) {
    if (box) { box.remove(); }
    showStatus();   // back to the normal status message
    return;
  }
  if (!box && mapDiv) {
    box = document.createElement('div');
    box.id = 'map-message';
    box.setAttribute('role', 'alert');   // screen readers read it out
    box.style.cssText = 'position:absolute; z-index:1000; top:12px; left:50%; transform:translateX(-50%);' +
      'max-width:80%; padding:10px 14px; background:#ffffff; color:#1b1f2a; border:2px solid #bd0026;' +
      'border-radius:6px; font:14px/1.4 system-ui, sans-serif; box-shadow:0 2px 8px rgba(0,0,0,0.25);';
    if (getComputedStyle(mapDiv).position === 'static') { mapDiv.style.position = 'relative'; }
    mapDiv.appendChild(box);
  }
  if (box) { box.textContent = messages.join(' '); }
  showStatus();
}

// The status line shows any problem first, so moving the map can't hide it; otherwise the normal message.
function showStatus() {
  const messages = Object.keys(problems).map(function (k) { return problems[k]; });
  const status = document.getElementById('status');
  if (status) { status.textContent = messages.length ? messages.join(' ') : normalStatus; }
}


// If the map library itself didn't load, say so in words instead of leaving a blank page.
if (typeof L === 'undefined') {
  setProblem('library', 'The map could not be loaded because the map library (Leaflet) did not download. ' +
    'Check your internet connection and reload the page.');
  throw new Error('Leaflet did not load');
}

// Phones and small screens: a smaller legend and layer switcher, and easier-to-tap trees.
const SMALL_SCREEN = window.matchMedia('(max-width: 700px)').matches;   // narrow screen, like a phone
const TOUCH = window.matchMedia('(pointer: coarse)').matches;           // tapped with a finger, not a mouse

// preferCanvas draws every shape on one canvas instead of one web page element each.
// tolerance makes the tappable area around each shape bigger than the shape itself (in pixels),
// so small tree dots are easy to hit with a finger without drawing them bigger.
const START_CENTER = [45.55, -73.65];   // where the map opens, and where "Reset view" goes back to
const START_ZOOM = 11;
const map = L.map('map', {
  preferCanvas: true,
  renderer: L.canvas({ tolerance: TOUCH ? 12 : 3 })
}).setView(START_CENTER, START_ZOOM);

// "Reset view" button, beside the zoom buttons.
let boroughMenu = null;   // (the borough drop-down menu was removed; left as null so the old checks still work)
const resetControl = L.control({ position: 'topleft' });
resetControl.onAdd = function () {
  const bar = L.DomUtil.create('div', 'leaflet-bar reset-view');
  const button = L.DomUtil.create('button', '', bar);
  button.type = 'button';
  button.innerHTML = '<span aria-hidden="true">⟲</span><span class="reset-label"> Reset view</span>';
  button.setAttribute('aria-label', 'Reset view');
  button.title = 'Unselect the borough and go back to the whole island';
  button.addEventListener('click', resetView);

  L.DomEvent.disableClickPropagation(bar);    // using the button or menu doesn't also click the map
  L.DomEvent.disableScrollPropagation(bar);
  return bar;
};
resetControl.addTo(map);

// ---------- TREE TYPE FILTER ("Show only…") ----------
// Each tree's group comes from its English species name, e.g. "Deborah Norway Maple" -> Maples.
// The groups are checked in this order, and anything that matches none of them is "Other".
// Each tree type has its own colour. Types in the same family (the maples, the honey-locusts) share a
// colour family in different shades, so they read as related but can still be told apart.
// No yellows, oranges or reds: on this map those mean heat. The groups are checked in this order.
const TREE_GROUPS = [
  { key: 'norway',   label: 'Norway maples',       colour: '#1f7a3a', test: /norway maple/i },
  { key: 'silver',   label: 'Silver maples',       colour: '#4fb35a', test: /silver maple/i },
  { key: 'maples',   label: 'Other maples',        colour: '#9fd88f', test: /\bmaple\b/i },
  { key: 'skyline',  label: 'Skyline honey-locusts', colour: '#6a2c91', test: /skyline honey-?locust/i },
  { key: 'locusts',  label: 'Other honey-locusts', colour: '#b48ad6', test: /honey-?locust/i },
  { key: 'ashes',    label: 'Ashes',               colour: '#3a93e0', test: /\bash\b/i, not: /mountain-ash|prickly-ash/i },
  { key: 'lindens',  label: 'Lindens',             colour: '#2bb3c0', test: /\blinden\b|\bbasswood\b/i },
  { key: 'coffee',   label: 'Kentucky coffeetrees', colour: '#2e2a9c', test: /coffee-?tree/i },
  { key: 'hackberry', label: 'Hackberries',        colour: '#5f8f86', test: /hackberry/i },
  { key: 'oaks',     label: 'Oaks',                colour: '#8c510a', test: /\boak\b/i },
  { key: 'elms',     label: 'Elms',                colour: '#1a1a1a', test: /\belm\b/i },
  { key: 'conifers', label: 'Conifers (pines, spruces, cedars…)', colour: '#e377b8',
    test: /\b(pine|spruce|fir|cedar|larch|tamarack|hemlock|yew|juniper|arborvitae)\b/i }
];
const OTHER_TREE_COLOUR = '#8a8a8a';   // grey for every other kind of tree, and unknown species

// The dot colour for a tree's species name.
function treeColourFor(name) {
  const key = groupOf(name);
  const g = TREE_GROUPS.find(function (grp) { return grp.key === key; });
  return g ? g.colour : OTHER_TREE_COLOUR;
}

// Which trees are shown. Either several tree types (ticked boxes), or one exact species
// picked from the species list (which then takes over until a box is changed).
const ALL_GROUP_KEYS = TREE_GROUPS.map(function (g) { return g.key; }).concat(['other']);
let shownGroups = new Set(ALL_GROUP_KEYS);   // all ticked at the start
let onlySpecies = null;                      // e.g. 'Norway Maple', or null

function groupOf(name) {
  if (!name) { return 'other'; }
  const g = TREE_GROUPS.find(function (grp) { return grp.test.test(name) && !(grp.not && grp.not.test(name)); });
  return g ? g.key : 'other';
}

function groupLabel(key) {
  if (key === 'other') { return 'Other trees'; }
  const g = TREE_GROUPS.find(function (grp) { return grp.key === key; });
  return g ? g.label : 'All trees';
}

// The tree type checkboxes, bottom left of the map. They only show once you're zoomed in far enough
// to see trees. On phones they start folded away behind a "Tree types" button, like the legend.
let treeFilterBox = null;
const treeFilterControl = L.control({ position: 'bottomleft' });
treeFilterControl.onAdd = function () {
  treeFilterBox = L.DomUtil.create('div', 'leaflet-bar tree-filter');

  const toggle = L.DomUtil.create('button', 'legend-toggle', treeFilterBox);
  toggle.type = 'button';
  const body = L.DomUtil.create('div', 'tree-filter-body', treeFilterBox);
  function setOpen(open) {
    body.hidden = !open;
    toggle.textContent = open ? 'Tree types ▾' : 'Tree types ▸';
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  toggle.addEventListener('click', function () { setOpen(body.hidden); });

  const rows = TREE_GROUPS.map(function (g) { return { key: g.key, label: g.label, colour: g.colour }; })
    .concat([{ key: 'other', label: 'Other trees', colour: OTHER_TREE_COLOUR }]);
  body.innerHTML =
    // Shown only while one species from the list is on the map
    '<div class="tree-filter-only" hidden>Only: <strong></strong> ' +
      '<button type="button" class="tree-filter-clear">Show all types</button></div>' +
    '<label class="tree-filter-all"><input type="checkbox" data-key="all" checked> All tree types</label>' +
    rows.map(function (r) {
      return '<label><input type="checkbox" data-key="' + r.key + '" checked>' +
        '<span class="tree-swatch" style="background:' + r.colour + '"></span>' + r.label + '</label>';
    }).join('');

  body.addEventListener('change', function (e) {
    const key = e.target.dataset.key;
    if (!key) { return; }
    clearOnlySpecies();   // changing a box goes back to choosing by type
    if (key === 'all') {
      shownGroups = e.target.checked ? new Set(ALL_GROUP_KEYS) : new Set();
    } else if (e.target.checked) {
      shownGroups.add(key);
    } else {
      shownGroups.delete(key);
    }
    syncTreeFilter();
    updateMap();   // redraw the trees (the tree files are already downloaded)
  });
  body.querySelector('.tree-filter-clear').addEventListener('click', function () {
    clearOnlySpecies();
    shownGroups = new Set(ALL_GROUP_KEYS);
    syncTreeFilter();
    updateMap();
  });

  L.DomEvent.disableClickPropagation(treeFilterBox);
  L.DomEvent.disableScrollPropagation(treeFilterBox);
  setOpen(!SMALL_SCREEN);
  treeFilterBox.style.display = 'none';   // hidden until the trees show
  return treeFilterBox;
};

// Make the boxes and the "Only: …" line match the current choice.
function syncTreeFilter() {
  if (!treeFilterBox) { return; }
  treeFilterBox.querySelectorAll('input[data-key]').forEach(function (box) {
    const key = box.dataset.key;
    if (key === 'all') {
      box.checked = shownGroups.size === ALL_GROUP_KEYS.length;
      box.indeterminate = shownGroups.size > 0 && shownGroups.size < ALL_GROUP_KEYS.length;
    } else {
      box.checked = shownGroups.has(key);
    }
    box.disabled = !!onlySpecies;   // greyed out while one species is shown
  });
  const only = treeFilterBox.querySelector('.tree-filter-only');
  only.hidden = !onlySpecies;
  only.querySelector('strong').textContent = onlySpecies || '';
}

function clearOnlySpecies() {
  onlySpecies = null;
  document.querySelectorAll('.species-row.selected').forEach(function (row) { row.classList.remove('selected'); });
}

// Does this tree pass the filter?
function treeShown(name) {
  if (onlySpecies) { return name === onlySpecies; }
  return shownGroups.has(groupOf(name));
}

// Words for the status line, e.g. " (Norway Maple only)" or " (maples, ashes only)".
function filterWords() {
  if (onlySpecies) { return ' (' + onlySpecies + ' only)'; }
  if (shownGroups.size === ALL_GROUP_KEYS.length) { return ''; }
  if (!shownGroups.size) { return ' (no tree types ticked)'; }
  return ' (' + ALL_GROUP_KEYS.filter(function (k) { return shownGroups.has(k); })
    .map(function (k) { return groupLabel(k).replace(/ \(.*\)/, '').toLowerCase(); }).join(', ') + ' only)';
}

treeFilterControl.addTo(map);

// Put the borough names in the menu, in alphabetical order (French accents sorted correctly).
// ---------- WHOLE-ISLAND SUMMARY (under the title) ----------
// Averages over all boroughs, weighted by each borough's area, so a big borough counts more than a small one.
function showCitySummary(features) {
  const box = document.getElementById('city-summary');
  if (!box) { return; }
  // Area of one ring of points: the "shoelace" formula on the map's flat (Web Mercator) coordinates.
  function ringArea(ring) {
    const pts = ring.map(function (c) { return map.options.crs.project(L.latLng(c[1], c[0])); });
    let sum = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      sum += a.x * b.y - b.x * a.y;
    }
    return Math.abs(sum) / 2;
  }
  let totalArea = 0, tempSum = 0, heatSum = 0;
  features.forEach(function (f) {
    const p = f.properties, g = f.geometry;
    if (!g || p.temp_mean == null || p.pct_heat_island == null) { return; }
    const polygons = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    let area = 0;
    polygons.forEach(function (poly) {
      // Web Mercator stretches areas away from the equator; cos² of the latitude undoes that.
      const lat = poly[0].reduce(function (s, c) { return s + c[1]; }, 0) / poly[0].length;
      const k = Math.pow(Math.cos(lat * Math.PI / 180), 2);
      let a = ringArea(poly[0]);
      for (let h = 1; h < poly.length; h++) { a -= ringArea(poly[h]); }   // subtract holes
      area += a * k;
    });
    totalArea += area;
    tempSum += area * Number(p.temp_mean);
    heatSum += area * Number(p.pct_heat_island);
  });
  if (totalArea === 0) { return; }
  box.innerHTML = 'Whole island (' + features.length + ' boroughs): average surface temperature <strong>' +
    (tempSum / totalArea).toFixed(1) + ' °C</strong>, with <strong>' + (heatSum / totalArea).toFixed(1) +
    ' %</strong> of the area classed as heat island.';
  box.hidden = false;
}

function fillBoroughMenu(features) {
  if (!boroughMenu) { return; }
  features
    .map(function (f) { return f.properties.NOM; })
    .sort(function (a, b) { return a.localeCompare(b, 'fr'); })
    .forEach(function (name) {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      boroughMenu.appendChild(option);
    });
  boroughMenu.disabled = false;
}

function resetView() {
  selectedName = null;
  if (heatLayer) { heatLayer.setStyle(boroughStyle); }   // remove the dark outline
  document.querySelectorAll('.chart-row.selected').forEach(function (row) {
    row.classList.remove('selected');                     // remove the chart highlight
  });
  if (boroughMenu) { boroughMenu.value = ''; }            // menu back to "Select a borough"
  clearOnlySpecies();                                     // all tree types shown again
  shownGroups = new Set(ALL_GROUP_KEYS);
  syncTreeFilter();
  showSpecies(null);                                      // species list back to all boroughs
  map.closePopup();
  map.setView(START_CENTER, START_ZOOM);
}
 
// The OpenStreetMap basemap, slightly faded so the heat colours stand out on top of it.
// (opacity: 1 is full strength; lower numbers fade it more.)
const streets = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  opacity: 0.6,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
});
streets.addTo(map);
 
// Heat colours: from coolest (yellow) to hottest (dark red). The notebook uses the same list for the zones image.
const heatColours = ['#fed976', '#feb24c', '#fd8d3c', '#f03b20', '#bd0026'];

// What appears at which zoom. (11 = whole island, 13 = a few neighbourhoods, 15 = a few streets, 19 = closest)
const ZONE_ZOOM = 13;     // heat zones from here
const TREE_ZOOM = 13;     // trees from here, grouped into clusters that show how many trees they hold
const SINGLE_ZOOM = 16;   // from here, every tree is its own dot

// The heat zones image goes in its own pane UNDER the boroughs and trees (350 is below Leaflet's 400),
// so the borough outlines and tree dots stay on top and stay clickable.
map.createPane('zonesPane').style.zIndex = 350;
 
function setStatus(text) {
  normalStatus = text;
  showStatus();
}

// Download a JSON file. If it fails (missing, blocked, or no connection), the error names the file.
function getJSON(url) {
  const file = url.split('/').pop();
  return fetch(url)
    .then(function (response) {
      if (!response.ok) { throw new Error('HTTP ' + response.status); }
      return response.json();
    })
    .catch(function (err) {
      const problem = new Error(file + ' did not load (' + err.message + ')');
      problem.file = file;
      throw problem;
    });
}
 
const zonesLayer = L.layerGroup();   // holds the zones image while zoomed in
zonesLayer.addTo(map);
const treesLayer = L.layerGroup();   // the "Public trees" layer: holds the clusters and the single trees
treesLayer.addTo(map);
const clusterLayer = L.layerGroup().addTo(treesLayer);   // zoom 13 to 15: clusters
const dotsLayer = L.layerGroup().addTo(treesLayer);      // zoom 16 and closer: one dot per tree
const treeCache = {};                // tree squares already downloaded
const tileLayers = {};               // tree square -> its dots, built once and reused while panning
let tileFilter = '';                 // the filter the dots in tileLayers were built for
let clusterCells = null;             // the tree counts per small area (clusters.json), loaded once
let heatLayer = null;                // filled in once the files below have loaded
let zoneImage = null;
let zoneInfoData = null;             // the zones image's corners and temperature ranges (heat_zones.json)
let treeGrid = null;                 // square size and the list of squares that have trees
let requestNumber = 0;               // used to ignore downloads that finish after you've already moved on

// Borough chart and selection
const TREE_DATA_MIN = 50;            // under 50 trees per km² means the borough isn't in the tree inventory
let selectedName = null;             // the borough picked last, on the map or in the chart
const boroughLayers = {};            // borough name -> its shape on the map
let boroughStyle = null;             // the style function, filled in once the boroughs load

function hasTreeData(p) {
  return Number(p.trees_per_km2) >= TREE_DATA_MIN;
}
 
 
// ---------- START-UP: three small files, loaded together ----------
Promise.all([
  getJSON('../data/heat_island/heat_by_borough.geojson'),
  getJSON('../data/heat_island/heat_zones.json'),
  getJSON('../data/tree_tiles/index.json')
])
  .then(function (results) {
    const data = results[0];       // the 19 boroughs
    const zoneInfo = results[1];   // where the zones image goes, and its temperature classes
    zoneInfoData = zoneInfo;
    treeGrid = results[2];
    treeGrid.available = new Set(treeGrid.tiles);

    // Colour breaks by rank: the coolest fifth of boroughs gets colour 1, the hottest fifth colour 5.
    // With only 19 boroughs, this shows the differences much better than equal steps.
    const temps = data.features
      .map(function (f) { return Number(f.properties.temp_mean); })
      .filter(function (v) { return !isNaN(v); })
      .sort(function (a, b) { return a - b; });
    const breaks = heatColours.map(function (c, i) {
      return temps[Math.floor(temps.length * i / heatColours.length)];
    });   // the lowest temperature in each colour group
 
    function heatColour(value) {
      if (value == null || isNaN(Number(value))) { return '#999999'; }
      let i = 0;
      while (i < breaks.length - 1 && Number(value) >= breaks[i + 1]) { i++; }
      return heatColours[i];
    }
 
    // Each borough's look: its heat colour, a dark thick outline if selected,
    // and a fill that fades as you zoom in (see boroughFill below).
    boroughStyle = function (feature) {
      const selected = feature.properties.NOM === selectedName;
      return {
        color: selected ? '#1b1f2a' : '#ffffff',
        weight: selected ? 3 : 1.5,
        fillOpacity: boroughFill(),
        fillColor: heatColour(feature.properties.temp_mean)
      };
    };
 
    heatLayer = L.geoJSON(data, {
      style: boroughStyle,
      onEachFeature: function (feature, layer) {
        const p = feature.properties;
        layer.bindPopup('<strong>' + p.NOM + '</strong><br>' +
          'Avg. surface temperature: ' + Number(p.temp_mean).toFixed(1) + ' °C (whole borough)<br>' +
          'Area classed as heat island: ' + p.pct_heat_island + ' %<br>' +
          'Public trees: ' + (hasTreeData(p)
            ? p.tree_count + ' (' + p.trees_per_km2 + ' per km²)'
            : 'No data (not in the City’s tree inventory)'));

        boroughLayers[p.NOM] = layer;
        // Clicking a borough on the map highlights it here and in the chart (the popup opens on its own).
        layer.on('click', function (e) {
          e.originalEvent.boroughName = p.NOM;   // tells the heat zone popup (below) which borough this is
          selectBorough(p.NOM, false);
        });

        // The borough's name, written on the map. Only shown while zoomed out (see updateMap).
        layer.bindTooltip(p.NOM, {
          permanent: true, direction: 'center', className: 'borough-label', interactive: false
        });

        // Computers only: the outline thickens while the mouse is over a borough, to show it can be clicked.
        // Only while zoomed out, so it never draws over the heat zones and trees.
        if (!TOUCH) {
          layer.on('mouseover', function () {
            if (map.getZoom() >= ZONE_ZOOM) { return; }
            layer.setStyle({ weight: 3.5, color: p.NOM === selectedName ? '#1b1f2a' : '#ffffff' });
            layer.bringToFront();
            keepOtherPointsOnTop();   // points readers added stay above the borough
          });
          layer.on('mouseout', function () { heatLayer.resetStyle(layer); });
        }
      }
    });
    heatLayer.addTo(map);

    // Scale bar (in metres and kilometres), bottom left of the map.
    L.control.scale({ position: 'bottomleft', imperial: false, maxWidth: 120 }).addTo(map);

    // The heat zones: one picture, placed on the map by its corners. Shown only when zoomed in.
    zoneImage = L.imageOverlay('../data/heat_island/heat_zones.png', zoneInfo.bounds, {
      pane: 'zonesPane',
      opacity: 0.75
    });
    zoneImage.on('error', function () {
      setProblem('zones', 'The heat zones image (heat_zones.png) did not load, so the detailed heat zones ' +
        'cannot be shown. The borough colours are still correct. Reload the page to try again.');
    });
    zoneImage.on('load', function () { setProblem('zones', null); });
 
    // Legend: borough colours, zone colours (same colours, their own ranges), and trees.
    const legend = L.control({ position: 'bottomright' });
    legend.onAdd = function () {
      const div = L.DomUtil.create('div', 'legend');
      L.DomEvent.disableClickPropagation(div);    // tapping the legend doesn't click the map under it
      L.DomEvent.disableScrollPropagation(div);   // scrolling inside it doesn't zoom the map

      // A button to show or hide the legend. Hidden at first on small screens, shown on large ones.
      const toggle = L.DomUtil.create('button', 'legend-toggle', div);
      toggle.type = 'button';
      const body = L.DomUtil.create('div', 'legend-body', div);
      function setOpen(open) {
        body.hidden = !open;
        toggle.textContent = open ? 'Legend ▾' : 'Legend ▸';
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      }
      toggle.addEventListener('click', function () { setOpen(body.hidden); });

      const boroughRows = heatColours.map(function (colour, i) {
        const from = breaks[i].toFixed(1);
        const to = i < breaks.length - 1 ? breaks[i + 1].toFixed(1) : temps[temps.length - 1].toFixed(1);
        return '<span style="background:' + colour + '"></span>' + from + ' to ' + to + ' °C';
      });
      const zoneRows = heatColours.map(function (colour, i) {
        return '<span style="background:' + colour + '"></span>' +
          zoneInfo.lows[i].toFixed(1) + ' to ' + zoneInfo.highs[i].toFixed(1) + ' °C';
      });
      // Two columns side by side: temperatures (borough averages above heat zones) on the left,
      // public trees on the right. On phones they stack into one column (see style.css).
      body.innerHTML =
        '<div class="legend-col">' +
          // Only one of these two shows at a time (see updateMap): borough averages when zoomed out,
          // heat zones when zoomed in, because the same colours mean different temperatures in each.
          '<div class="legend-boroughs"><strong>Avg. surface temperature</strong><br>' + boroughRows.join('<br>') + '</div>' +
          '<div class="legend-zones" hidden><strong>Heat zones</strong><br>' + zoneRows.join('<br>') + '</div>' +
        '</div>' +
        '<div class="legend-col">' +
          '<strong>Public trees (zoom in)</strong><br>' +
          '<span style="background:' + CLUSTER_COLOUR + '"></span>Cluster: number of trees<br>' +
          TREE_GROUPS.map(function (g) {
            return '<span style="background:' + g.colour + '"></span>' + g.label;
          }).join('<br>') +
          '<br><span style="background:' + OTHER_TREE_COLOUR + '"></span>Other trees' +
        '</div>';
      setOpen(false);   // the legend starts collapsed on every screen
      return div;
    };
    legend.addTo(map);

    // Layer switcher: checkboxes to turn each layer on and off. The street basemap isn't listed,
    // because it's the only basemap and can't be turned off. It starts closed as a small layers icon:
    // on a computer it opens when the mouse is over it, on a phone when you tap it.
    L.control.layers(
      null,
      {
        'Avg. surface temperature': heatLayer,
        'Heat zones (zoom in to see)': zonesLayer,
        'Public trees (zoom in)': treesLayer
      },
      { collapsed: true }
    ).addTo(map);
 
    buildChart(data.features, heatColour);
    showCitySummary(data.features);
    updateMap();   // in case the map starts zoomed in
  })
  .catch(function (err) {
    setProblem('startup', 'The map data did not load (' + (err.file || 'a data file') + '), so the boroughs, ' +
      'heat zones and trees cannot be shown. Check your internet connection and reload the page.');
    const chart = document.getElementById('chart');
    if (chart) { chart.textContent = 'The chart is not available because the borough data did not load.'; }
    console.error(err);
  });
 
 
// ---------- CLICK A HEAT ZONE TO SEE ITS TEMPERATURE ----------
// The heat zones are one picture, so they can't have their own popups. Instead, a copy of the picture is
// kept in memory: when you click the map, the code finds the pixel under your click, reads its colour,
// and looks up which temperature range that colour stands for.
let zonePixels = null;   // the picture's pixels, ready to read

(function loadZonePixels() {
  const img = new Image();
  img.onload = function () {
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    zonePixels = { ctx: ctx, width: canvas.width, height: canvas.height };
  };
  img.src = '../data/heat_island/heat_zones.png';   // the browser already has it, so this is quick
})();

// Which heat colour (0 = coolest to 4 = hottest) is under this point, or -1 if no heat zone (water, outside).
function zoneClassAt(latlng) {
  if (!zonePixels || !zoneInfoData) { return -1; }
  // The picture lines up with the map's own projection, so place the point between the picture's corners.
  const crs = map.options.crs;
  const sw = crs.project(L.latLng(zoneInfoData.bounds[0]));
  const ne = crs.project(L.latLng(zoneInfoData.bounds[1]));
  const p = crs.project(latlng);
  const x = Math.floor((p.x - sw.x) / (ne.x - sw.x) * zonePixels.width);
  const y = Math.floor((ne.y - p.y) / (ne.y - sw.y) * zonePixels.height);
  if (x < 0 || y < 0 || x >= zonePixels.width || y >= zonePixels.height) { return -1; }

  const px = zonePixels.ctx.getImageData(x, y, 1, 1).data;   // [red, green, blue, see-through]
  if (px[3] === 0) { return -1; }                            // see-through: no heat zone here
  return heatColours.findIndex(function (hex) {
    return parseInt(hex.slice(1, 3), 16) === px[0] &&
           parseInt(hex.slice(3, 5), 16) === px[1] &&
           parseInt(hex.slice(5, 7), 16) === px[2];
  });
}

// When the heat zones are showing, a click on the map (or on a borough underneath them) opens the
// heat zone's popup instead of the borough's. Clicks on trees, clusters and readers' points are left alone.
// Readers' points (memory.js) open their own popup first, so a popup that just opened from anything
// other than a borough means the click was on one of them.
let lastPopup = { source: null, time: 0 };
map.on('popupopen', function (e) { lastPopup = { source: e.popup._source, time: Date.now() }; });

function isBoroughLayer(layer) {
  return Object.keys(boroughLayers).some(function (n) { return boroughLayers[n] === layer; });
}

map.on('click', function (e) {
  const zonesShowing = map.getZoom() >= ZONE_ZOOM && map.hasLayer(zonesLayer);
  if (!zonesShowing) { return; }
  if (e.originalEvent.treeClick) { return; }   // a tree or a cluster
  const justOpened = Date.now() - lastPopup.time < 100;
  if (justOpened && lastPopup.source && !isBoroughLayer(lastPopup.source) && lastPopup.source !== map) {
    return;                                     // a reader's point opened its popup
  }

  const c = zoneClassAt(e.latlng);
  if (c < 0) { return; }   // no heat zone here: the borough's own popup (if any) stays

  let html = '<strong>Heat zone</strong><br>' +
    'Surface temperature: ' + zoneInfoData.lows[c].toFixed(1) + ' to ' + zoneInfoData.highs[c].toFixed(1) + ' °C';
  const borough = e.originalEvent.boroughName;
  if (borough) {
    const p = boroughLayers[borough].feature.properties;
    html += '<br><span class="zone-popup-note">In ' + borough + ' (borough average ' +
      Number(p.temp_mean).toFixed(1) + ' °C)</span>';
  }
  L.popup().setLatLng(e.latlng).setContent(html).openOn(map);   // replaces the borough's popup
});


// ---------- BOROUGH CHART ----------

// How solid the borough colours are: full when zoomed out, clear once the zones show, light under the trees.
function boroughFill() {
  const zoom = map.getZoom();
  if (zoom >= ZONE_ZOOM && map.hasLayer(zonesLayer)) { return 0; }
  return zoom >= TREE_ZOOM ? 0.35 : 0.8;
}

// One bar per borough, hottest at the top, in the same colours as the map.
function buildChart(features, heatColour) {
  const chart = document.getElementById('chart');
  if (!chart) { return; }   // no chart box in index.html

  const rows = features
    .filter(function (f) { return !isNaN(Number(f.properties.temp_mean)); })
    .sort(function (a, b) { return b.properties.temp_mean - a.properties.temp_mean; });

  // Bars start 1 °C below the coolest borough, so the differences are visible.
  const max = rows[0].properties.temp_mean;
  const low = Math.floor(rows[rows.length - 1].properties.temp_mean) - 1;

  chart.innerHTML = '<div class="chart-head"><span>Borough</span><span>Avg. surface temperature</span>' +
    '<span></span><span>Trees / km²</span></div>';

  rows.forEach(function (f) {
    const p = f.properties;
    const width = 100 * (p.temp_mean - low) / (max - low);
    const row = document.createElement('button');   // a button, so it also works with the keyboard
    row.type = 'button';
    row.className = 'chart-row';
    row.dataset.name = p.NOM;
    row.innerHTML =
      '<span class="chart-name" title="' + p.NOM + '">' + p.NOM + '</span>' +
      '<span class="chart-track"><span class="chart-bar" style="width:' + width + '%; background:' +
        heatColour(p.temp_mean) + '"></span></span>' +
      '<span class="chart-temp">' + Number(p.temp_mean).toFixed(1) + ' °C</span>' +
      '<span class="chart-trees">' + (hasTreeData(p)
        ? Number(p.trees_per_km2).toLocaleString('en-CA')
        : '<em>No data</em>') + '</span>';
    row.addEventListener('click', function () { selectBorough(p.NOM, true); });
    chart.appendChild(row);
  });

}

// Pick a borough, from the chart (zoom to it) or from the map (you're already looking at it).
// A new pick always replaces the old one, so the map and the chart point at the same borough.
function selectBorough(name, fromChart) {
  selectedName = name;
  heatLayer.setStyle(boroughStyle);   // move the dark outline

  // Show the same borough in the menu, whichever way it was picked (map, chart or menu).
  if (boroughMenu) { boroughMenu.value = name; }
  showSpecies(name);   // the species list switches to this borough

  // Highlight the borough's row in the chart, without scrolling the page to it.
  document.querySelectorAll('.chart-row').forEach(function (row) {
    row.classList.toggle('selected', row.dataset.name === name);
  });

  if (fromChart) {
    if (!map.hasLayer(heatLayer)) { heatLayer.addTo(map); }   // turn the boroughs back on if they were off
    const layer = boroughLayers[name];
    // Zoom so the whole borough fits, but never past the borough-colour level (zoom 12),
    // so small boroughs don't jump straight to the heat zones.
    const bounds = layer.getBounds();
    let zoom = Math.min(map.getBoundsZoom(bounds), ZONE_ZOOM - 1);

    // But if you're already looking at trees (zoom 13 or closer) with a tree type or species picked,
    // keep the zoom and just move to the borough, so the trees you picked stay on the map.
    const treeFilterOn = onlySpecies || shownGroups.size < ALL_GROUP_KEYS.length;
    if (treeFilterOn && map.getZoom() >= TREE_ZOOM && map.hasLayer(treesLayer)) {
      zoom = map.getZoom();
    }

    // Open the popup first: opening it can nudge the map to make room for it.
    // Then centre the map on the borough, so it ends up in the middle of the map.
    layer.openPopup();
    map.setView(bounds.getCenter(), zoom);
  }
}


// ---------- MOST COMMON TREE SPECIES (left column) ----------
// tree_species.json is a small summary made in the notebook: the top species for all boroughs together
// and for each borough. It loads on its own, so if it fails only this list is affected, not the map.
let speciesData = null;

getJSON('../data/tree_species.json')
  .then(function (data) {
    speciesData = data;
    showSpecies(selectedName);
  })
  .catch(function (err) {
    const box = document.getElementById('species');
    if (box) { box.textContent = 'The tree species list did not load. Reload the page to try again.'; }
    console.warn(err.message);
  });

// Show the top species for one borough, or for all boroughs when name is null.
function showSpecies(name) {
  const box = document.getElementById('species');
  const title = document.getElementById('species-title');
  if (!box || !speciesData) { return; }

  const entry = name ? speciesData.boroughs[name] : speciesData.city;
  if (title) {
    title.textContent = name ? 'In ' + name + ':' : 'Across all boroughs with tree data:';
  }
  // Boroughs outside the tree inventory only have a few trees from just over their border: treat as no data.
  const layer = name && boroughLayers[name];
  const noData = layer && !hasTreeData(layer.feature.properties);
  if (!entry || !entry.top.length || noData) {
    box.textContent = 'No tree species data for this borough (it is not in the City’s tree inventory).';
    return;
  }

  const most = entry.top[0][1];   // the biggest count, so the longest bar is full width
  box.innerHTML = entry.top.map(function (row) {
    const species = row[0];
    const count = row[1];
    const pct = 100 * count / entry.total;
    const spot = row[2] ? row[2].join(',') : '';   // where this species is most common, from the notebook
    return '<button type="button" class="species-row' + (species === onlySpecies ? ' selected' : '') + '"' +
      ' data-species="' + species + '" data-spot="' + spot + '">' +
      '<span class="species-name" title="' + species + '">' + species + '</span>' +
      '<span class="species-track"><span class="species-bar" style="width:' + (100 * count / most) + '%; background:' + treeColourFor(species) + '"></span></span>' +
      '<span class="species-pct">' + pct.toFixed(1) + ' %</span>' +
      '</button>';
  }).join('') +
    '<p class="chart-note">Out of ' + entry.total.toLocaleString('en-CA') + ' public trees. ' +
    'Click a species to show only that species on the map.</p>';

  box.querySelectorAll('.species-row').forEach(function (row) {
    row.addEventListener('click', function () { pickSpecies(row.dataset.species, row.dataset.spot); });
  });
}

// Show only one species, and zoom to the cluster level to see where it's grouped.
function pickSpecies(species, spot) {
  onlySpecies = species;
  document.querySelectorAll('.species-row').forEach(function (row) {
    row.classList.toggle('selected', row.dataset.species === species);
  });
  syncTreeFilter();
  if (!map.hasLayer(treesLayer)) { treesLayer.addTo(map); }   // turn the trees back on if they were off
  map.closePopup();

  // Zoom to the cluster level (13), so you see where this species is grouped across the area.
  // Centred on the chosen borough if there is one, otherwise on where the map already is.
  const centre = selectedName && boroughLayers[selectedName]
    ? boroughLayers[selectedName].getBounds().getCenter()
    : map.getCenter();
  map.setView(centre, TREE_ZOOM);
  updateMap();
}


// ---------- HEAT ZONES AND TREES: shown by zoom ----------

// Every time the map stops moving or zooming, and when a layer is ticked or unticked, refresh.
map.on('moveend', updateMap);
map.on('overlayadd overlayremove', updateMap);

function updateMap() {
  if (!heatLayer) { return; }   // start-up files not loaded yet
  const zoom = map.getZoom();
  const showZones = zoom >= ZONE_ZOOM && map.hasLayer(zonesLayer);

  // Borough names: shown while zoomed out, hidden once the heat zones and trees take over.
  // On phones, only from zoom 12, since at the start the names would crowd each other.
  const showNames = zoom < ZONE_ZOOM && !(SMALL_SCREEN && zoom < 12);
  map.getContainer().classList.toggle('hide-borough-names', !showNames);
  const showTrees = zoom >= TREE_ZOOM && map.hasLayer(treesLayer);

  // Boroughs: full colour when zoomed out, only their outlines once the zones take over.
  heatLayer.setStyle(boroughStyle);

  // Legend: show the temperature ranges for what's on the map right now (boroughs or heat zones).
  const legendBoroughs = document.querySelector('.legend-boroughs');
  const legendZones = document.querySelector('.legend-zones');
  if (legendBoroughs && legendZones) {
    legendBoroughs.hidden = showZones;
    legendZones.hidden = !showZones;
  }

  // Zones: add the picture once, fade it a little when the single tree dots are on top.
  if (showZones) {
    if (!zonesLayer.hasLayer(zoneImage)) {
      zonesLayer.addLayer(zoneImage);
      zoneImage.getElement().style.imageRendering = 'pixelated';   // sharp squares instead of a blur
    }
    zoneImage.setOpacity(zoom >= SINGLE_ZOOM ? 0.5 : 0.75);
  } else {
    zonesLayer.clearLayers();
  }

  if (treeFilterBox) { treeFilterBox.style.display = showTrees ? '' : 'none'; }

  if (!showTrees) {
    clusterLayer.clearLayers();
    dotsLayer.clearLayers();
    if (problems.trees) { setProblem('trees', null); }
    setStatus('Zoom in to see the heat zones and public trees.');
    return;
  }

  const thisRequest = ++requestNumber;
  if (zoom < SINGLE_ZOOM) {
    dotsLayer.clearLayers();
    showClusters(thisRequest);
  } else {
    clusterLayer.clearLayers();
    showSingleTrees(thisRequest);
  }
}


// ---------- CLUSTERS (zoom 13 to 15) ----------
// clusters.json is made in the notebook: for each small area (about 300 m across), how many trees of
// each species it holds. Nearby areas are added together into one cluster per ~70 pixels of screen,
// so zooming in splits clusters into smaller ones. No tree files are downloaded for this.
const CLUSTER_PX = 70;
const CLUSTER_COLOUR = '#2b5d3f';   // forest green circle for clusters of mixed trees (not used by any tree type)

// The cluster colour: the dark green tree for mixed trees, or, when only one species or one tree type
// is shown, that type's own colour, so the clusters match the single dots you see when zooming in.
function clusterColour() {
  if (onlySpecies) { return treeColourFor(onlySpecies); }
  if (shownGroups.size === 1) {
    const key = Array.from(shownGroups)[0];
    const g = TREE_GROUPS.find(function (grp) { return grp.key === key; });
    return g ? g.colour : OTHER_TREE_COLOUR;
  }
  return CLUSTER_COLOUR;
}


function showClusters(thisRequest) {
  const ready = clusterCells
    ? Promise.resolve()
    : getJSON('../data/tree_tiles/clusters.json').then(function (data) { clusterCells = data; });
  if (!clusterCells) { setStatus('Loading trees...'); }

  ready.then(function () {
    if (thisRequest !== requestNumber) { return; }   // the map moved again while loading
    setProblem('trees', null);
    drawClusters();
  }).catch(function (err) {
    setProblem('trees', 'The tree clusters did not load (' + (err.file || 'clusters.json') + '). ' +
      'Zoom in closer to see single trees, or reload the page to try again.');
    console.warn(err.message);
  });
}

function drawClusters() {
  const zoom = map.getZoom();
  const view = map.getBounds().pad(0.1);
  const species = clusterCells.species;
  const groups = {};   // screen square -> cluster being built

  clusterCells.cells.forEach(function (cell) {
    const lat = cell[0];
    const lng = cell[1];
    if (!view.contains([lat, lng])) { return; }

    // Count only the trees the filter shows.
    let total = 0;
    const counts = cell[2];   // [species number, count, species number, count, ...]
    for (let i = 0; i < counts.length; i += 2) {
      const name = species[counts[i]] || null;
      if (!treeShown(name)) { continue; }
      total += counts[i + 1];
    }
    if (!total) { return; }

    // Which ~70 px square of the screen this area falls in.
    const p = map.project([lat, lng], zoom);
    const key = Math.floor(p.x / CLUSTER_PX) + '_' + Math.floor(p.y / CLUSTER_PX);
    const g = groups[key] || (groups[key] = { total: 0, lat: 0, lng: 0 });
    g.total += total;
    g.lat += lat * total;   // weighted, so the cluster sits where its trees are
    g.lng += lng * total;
  });

  clusterLayer.clearLayers();
  const inView = map.getBounds();
  let treesInView = 0;
  const colour = clusterColour();

  Object.keys(groups).forEach(function (key) {
    const g = groups[key];
    const latlng = L.latLng(g.lat / g.total, g.lng / g.total);
    if (inView.contains(latlng)) { treesInView += g.total; }

    // A circle drawn on the map's canvas (fast to draw and pan), with the number of trees as a label on top.
    const circle = L.circleMarker(latlng, {
      ownTree: true,                                        // so points readers add can be kept on top (below)
      radius: Math.min(24, 9 + 4 * Math.log10(g.total)),    // bigger clusters, bigger circles
      color: '#ffffff',
      weight: 2,
      fillColor: colour,
      fillOpacity: 0.9
    });
    circle.bindTooltip(g.total.toLocaleString('en-CA'), {
      permanent: true, direction: 'center', className: 'cluster-label'
    });
    circle.on('click', function (e) {
      e.originalEvent.treeClick = true;   // not a heat zone click
      map.setView(latlng, Math.min(map.getZoom() + 2, SINGLE_ZOOM));   // zoom in on this cluster
    });
    clusterLayer.addLayer(circle);
  });

  keepOtherPointsOnTop();
  setStatus(treesInView.toLocaleString('en-CA') + ' public trees in view, grouped' + filterWords() + '. ' +
    (TOUCH ? 'Tap' : 'Click') + ' a group to zoom in on it.');
}


// ---------- SINGLE TREES (zoom 16 and closer) ----------
// Each tree square's dots are built once and kept. Panning only adds the squares coming into view and
// removes the ones leaving it, instead of rebuilding every dot each time the map moves.
function showSingleTrees(thisRequest) {
  const view = map.getBounds().pad(0.1);
  const tiles = tilesFor(view);

  // Download the squares we don't have yet, all at the same time (each one only once).
  const missing = tiles.filter(function (t) { return !treeCache[t]; });
  if (missing.length) { setStatus('Loading trees...'); }

  let failed = 0;
  Promise.all(missing.map(function (t) {
    return getJSON('../data/tree_tiles/' + t + '.geojson')
      .then(function (data) { treeCache[t] = data; })
      .catch(function (err) {
        failed++;                 // not saved, so the next move tries this square again
        console.warn(err.message);
      });
  })).then(function () {
    if (thisRequest !== requestNumber) { return; }   // the map moved again while downloading
    drawTileDots(tiles.filter(function (t) { return treeCache[t]; }));
    setProblem('trees', failed
      ? 'Some public trees did not load, so trees may be missing from this view. Move the map or reload the page to try again.'
      : null);
  });
}

// The names of the grid squares that touch the view and actually contain trees.
// The names match the notebook: "column_row", where column = floor(longitude / width).
function tilesFor(view) {
  const w = treeGrid.tile_w;
  const h = treeGrid.tile_h;
  const tiles = [];
  for (let col = Math.floor(view.getWest() / w); col <= Math.floor(view.getEast() / w); col++) {
    for (let row = Math.floor(view.getSouth() / h); row <= Math.floor(view.getNorth() / h); row++) {
      const name = col + '_' + row;
      if (treeGrid.available.has(name)) { tiles.push(name); }
    }
  }
  return tiles;
}

// A short text for the current filter: when it changes, the kept dots are rebuilt.
function filterKey() {
  return onlySpecies ? 'species:' + onlySpecies : 'types:' + Array.from(shownGroups).sort().join(',');
}

// The popup for one tree, made only when that tree is clicked (not in advance for every tree).
function treePopup(p) {
  return '<strong>' + (p.Essence_ang || 'Unknown species') + '</strong><br>' +
    'Trunk diameter (DBH): ' + (p.DHP != null ? p.DHP + ' cm' : 'Not recorded') + '<br>' +
    'Planted: ' + (p.Date_Plantation || 'Not recorded');   // the notebook already removed the time
}

function drawTileDots(tiles) {
  // A new filter: throw away the kept dots, so they're rebuilt with only the trees now shown.
  if (filterKey() !== tileFilter) {
    dotsLayer.clearLayers();
    Object.keys(tileLayers).forEach(function (t) { delete tileLayers[t]; });
    tileFilter = filterKey();
  }

  // Remove the squares that left the view (their dots are kept for later), add the ones that entered.
  const wanted = new Set(tiles);
  Object.keys(tileLayers).forEach(function (t) {
    if (!wanted.has(t) && dotsLayer.hasLayer(tileLayers[t])) { dotsLayer.removeLayer(tileLayers[t]); }
  });
  tiles.forEach(function (t) {
    if (!tileLayers[t]) {
      tileLayers[t] = L.geoJSON(treeCache[t], {
        filter: function (f) { return treeShown(f.properties.Essence_ang); },   // the tree type / species filter
        pointToLayer: function (feature, latlng) {
          return L.circleMarker(latlng, {
            ownTree: true,
            radius: TOUCH ? 4 : 2.5,   // a little bigger on touch screens
            color: '#ffffff',          // thin white edge, so every tree colour shows on every heat colour
            weight: 1,
            opacity: 0.9,
            fillOpacity: 0.9,
            fillColor: treeColourFor(feature.properties.Essence_ang)   // the colour of its tree type
          });
        }
      });
      // One click handler per square: it builds the popup of whichever tree was clicked.
      tileLayers[t].on('click', function (e) {
        e.originalEvent.treeClick = true;   // not a heat zone click
        L.popup().setLatLng(e.layer.getLatLng()).setContent(treePopup(e.layer.feature.properties)).openOn(map);
      });
    }
    if (!dotsLayer.hasLayer(tileLayers[t])) { dotsLayer.addLayer(tileLayers[t]); }
  });

  // Count the trees actually on screen, for the status line.
  const inView = map.getBounds();
  let count = 0;
  tiles.forEach(function (t) {
    treeCache[t].features.forEach(function (f) {
      const c = f.geometry.coordinates;   // GeoJSON order: [longitude, latitude]
      if (inView.contains([c[1], c[0]]) && treeShown(f.properties.Essence_ang)) { count++; }
    });
  });

  keepOtherPointsOnTop();
  setStatus(count.toLocaleString('en-CA') + ' public trees in view' + filterWords() + '. ' +
    (TOUCH ? 'Tap' : 'Click') + ' a tree for its species, size and planting date.');
}

// Points readers add (memory.js) are drawn on the same canvas as the trees. Bring them back on top,
// so a tree cluster never hides one.
function keepOtherPointsOnTop() {
  map.eachLayer(function (layer) {
    if (layer instanceof L.CircleMarker && !layer.options.ownTree) { layer.bringToFront(); }
  });
}


// ---------- FOLD AWAY THE "ADD A POINT" PANEL ----------
// memory.js (the course kit) makes the panel; this adds a button to open and close it, like the legend,
// without changing memory.js itself. It runs once the whole page has loaded, after memory.js has run.
window.addEventListener('load', function () {
  const panel = document.querySelector('.memory-panel');
  if (!panel) { return; }   // memory.js didn't load: nothing to fold

  // Move everything memory.js put in the panel into a box that can be hidden.
  const body = document.createElement('div');
  body.className = 'memory-body';
  while (panel.firstChild) { body.appendChild(panel.firstChild); }

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'legend-toggle';   // same look as the Legend and Tree types buttons
  function setOpen(open) {
    body.hidden = !open;
    toggle.textContent = open ? 'Add points ▾' : 'Add points ▸';
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  toggle.addEventListener('click', function () { setOpen(body.hidden); });

  panel.appendChild(toggle);
  panel.appendChild(body);
  setOpen(false);   // starts closed
});