# US Administrative Hierarchy Visualizer

> **Federal → State → County → City/Unincorporated**  
> An interactive D3.js tree visualization of the United States administrative structure.  
> Built as part of **Bridge to Bridge Studio** — *where engineering meets art.*

---

## 🛠 Features

| Feature | Details |
|---|---|
| **Collapsible Tree** | Start with just the 50 states. Click any node to drill down through Counties → Cities |
| **Side Drawer Panel** | Click any node to open a detailed info panel showing type, population, status, and "Famous For" |
| **Search Bar** | Type any state, county, or city name — tree auto-navigates and highlights the path |
| **Incorporated vs Unincorporated** | Cities are visually distinguished: solid dots (incorporated) vs dashed-ring dots (unincorporated) |
| **Multi-shape Nodes** | Each administrative level uses a unique geometry: Hexagon (Federal) · Diamond (State) · Circle (County) · Dot (City) |
| **Zoom & Pan** | Scroll to zoom, drag to pan. Use the control panel (bottom-left) for reset/zoom/collapse |
| **Dark Mode** | Full slate-900 dark theme with noise texture, glassmorphism panels, and glow effects |
| **Gradient Links** | Connection lines use the target node's color for visual hierarchy depth |
| **Keyboard Shortcuts** | Press `/` to focus the search bar · `Esc` to close panels |

---

## 📂 File Structure

```
us-hierarchy/
├── index.html      # Main UI, SVG container, drawer markup
├── script.js       # D3.js v7 tree logic, zoom, search, navigation
├── style.css       # Dark theme, animations, glassmorphism, node styles
├── data.json       # Hierarchical US administrative data (Tree Structure)
└── README.md       # This file
```

---

## 🚀 Quick Start

### Option A — Live Server (Recommended)
1. Install the **Live Server** extension in VS Code  
2. Open the `us-hierarchy/` folder in VS Code  
3. Right-click `index.html` → **"Open with Live Server"**  
4. Browser opens automatically at `http://127.0.0.1:5500`

### Option B — Python HTTP Server
```bash
cd us-hierarchy
python3 -m http.server 8080
# Then open: http://localhost:8080
```

### Option C — Node.js
```bash
cd us-hierarchy
npx serve .
# Then follow the URL shown in terminal
```

> ⚠️ **Why not just open `index.html` directly?**  
> Browsers block `fetch()` requests to local files (`file://` protocol) for security reasons. A local server bypasses this. Live Server is the easiest solution.

---

## 🗺 Data Architecture (`data.json`)

The data follows a **recursive tree structure**:

```json
{
  "id": "unique-identifier",
  "name": "Display Name",
  "type": "federal | state | county | city",
  "description": "Short description of the region",
  "famous_for": "What this place is known for",
  "population": 123456,
  "incorporated": true,          // city-level only
  "color": "#fbbf24",            // state-level only (used for link gradients)
  "children": [ ...nested nodes ]
}
```

### Administrative Hierarchy Depth

```
Level 0 · Federal    — United States of America
Level 1 · State      — 50 states (+ DC placeholder)
Level 2 · County     — Counties / Parishes / Boroughs
Level 3 · City       — Incorporated cities & unincorporated communities
```

---

## 📊 Data Coverage

| State | Counties | Cities | Status |
|---|---|---|---|
| **California** | 5 (LA, SF, Santa Clara, San Diego, Alameda) | 20+ | ✅ Full detail |
| **New York** | 6 (Manhattan, Brooklyn, Queens, Bronx, Westchester, Erie) | 15+ | ✅ Full detail |
| **Texas** | 5 (Harris, Dallas, Travis, Bexar, Tarrant) | 18+ | ✅ Full detail |
| **Washington** | 4 (King, Pierce, Snohomish, Spokane) | 12+ | ✅ Full detail |
| **All other 46 states** | 1 major county each | 1–2 major cities | 🔄 Placeholder (extensible) |

> Total nodes in dataset: **~200+ nodes** covering all 50 states with at least one county and city.

---

## 🎨 Visual Design System

### Node Shapes by Administrative Level

| Level | Shape | Color | Size |
|---|---|---|---|
| Federal | ⬡ Hexagon | White/Silver | 24px radius |
| State | ◆ Diamond (rotated square) | Gold (#fbbf24) | 18px |
| County | ● Circle | Blue (#60a5fa) | 12px |
| City (incorporated) | • Solid dot | Green (#4ade80) | 8px |
| City (unincorporated) | ◌ Dashed-ring dot | Purple (#a78bfa) | 8px |

### Color Palette
- **Background:** `slate-900` (#0f172a) with noise texture overlay
- **Panels:** Glassmorphism with `backdrop-filter: blur(20px)`
- **Accent:** Sky blue (#38bdf8) for interactive elements
- **Typography:** Syne (headings) + Space Mono (data/labels)

---

## ⌨️ Controls & Interactions

| Action | How |
|---|---|
| **Expand/Collapse node** | Click any node |
| **View details** | Click any node → opens side drawer |
| **Search** | Type in the search bar, click a result |
| **Focus search** | Press `/` key |
| **Close drawer** | Click ✕ or press `Esc` |
| **Pan** | Click and drag the canvas |
| **Zoom** | Mouse scroll wheel or `+`/`−` buttons |
| **Reset view** | Click `⟳` button (bottom-left) |
| **Collapse all** | Click `⊟` button (bottom-left) |

---

## 🔧 Extending the Data

To add more counties/cities to a state, find the state's `children` array in `data.json` and follow this template:

```json
{
  "id": "state-county-name",
  "name": "County Name",
  "type": "county",
  "description": "Brief description",
  "famous_for": "What it's known for",
  "population": 500000,
  "children": [
    {
      "id": "state-county-city",
      "name": "City Name",
      "type": "city",
      "incorporated": true,
      "description": "City description",
      "famous_for": "City's famous aspect",
      "population": 200000
    }
  ]
}
```

---

## ⚡ Performance Notes

This project uses **D3.js SVG rendering** with a virtual DOM approach:

- Only **visible nodes** are rendered to the DOM (collapsed branches = no DOM elements)
- `d3.hierarchy` + `d3.tree()` compute layout lazily — only expanded nodes are positioned
- The current dataset (~200 nodes) renders smoothly. For full US data (19,000+ cities), consider:
  - **Canvas rendering** (replace SVG with `<canvas>`) for >5,000 simultaneous nodes
  - **Virtualized rendering** — render only nodes within the current viewport
  - **Level-of-detail** — hide city labels when zoom < 0.5x

---

## 📐 Architecture Notes (Engineering)

```
init()
  └─ fetch('data.json')
  └─ d3.hierarchy(root)        # builds parent-child relationships
  └─ d3.tree().nodeSize(...)   # computes x,y coordinates
  └─ update(root)              # renders nodes + links
       ├─ D3 enter/update/exit pattern
       ├─ appendShape()         # polymorphic shape per node type
       └─ transitions()         # smooth 500ms animations

onNodeClick(d)
  ├─ toggle d.children / d._children
  ├─ update(d)                 # re-render from that node
  ├─ openDrawer(d)             # populate side panel
  └─ svg.transition → zoom.translateTo(d.y, d.x)

navigateTo(target)
  ├─ expand all ancestors
  ├─ update(target)
  ├─ zoom.transform → center on target
  ├─ openDrawer(target)
  └─ highlightPath(target)     # dim non-ancestors
```

---

## 🎯 About Bridge to Bridge Studio

This project is built under **Bridge to Bridge Studio** — a creative engineering studio that builds bridges between art and engineering. Every visualization is designed to be both technically rigorous and aesthetically intentional.

*"Engineering is the art of making the complex understandable."*

---

## 📝 License

MIT License — Free to use, extend, and remix. Attribution appreciated.
