/* ─────────────────────────────────────────────
   US Administrative Hierarchy · script.js
   D3.js v7 Collapsible Tree Visualization
   ───────────────────────────────────────────── */

'use strict';

// ─── CONFIG ───────────────────────────────────
const CFG = {
  nodeRadius: { federal: 24, state: 18, county: 12, city: 8 },
  nodeSpacingX: 260,
  nodeSpacingY: 50,
  transitionDuration: 500,
  colors: {
    federal: '#e2e8f0',
    state:   '#fbbf24',
    county:  '#60a5fa',
    city:    '#4ade80',
    'city-uninc': '#a78bfa',
  },
  linkGradients: {},
};

// ─── STATE ────────────────────────────────────
let svg, g, zoom, root, treeFn;
let selectedNode = null;
let searchResults = [];

// ─── DOM REFS ─────────────────────────────────
const svgEl       = document.getElementById('tree-svg');
const gEl         = document.getElementById('root-g');
const drawer      = document.getElementById('drawer');
const tooltip     = document.getElementById('tooltip');
const searchInput = document.getElementById('searchInput');
const searchDD    = document.getElementById('searchDropdown');
const statNodes   = document.getElementById('statNodes');
const statDepth   = document.getElementById('statDepth');
const statSel     = document.getElementById('statSelected');

// ─── INIT ─────────────────────────────────────
async function init() {
  const raw = await fetch('data.json').then(r => r.json());

  svg = d3.select('#tree-svg');
  g   = d3.select('#root-g');

  // zoom & pan
  zoom = d3.zoom()
    .scaleExtent([0.05, 4])
    .on('zoom', e => g.attr('transform', e.transform));
  svg.call(zoom);

  // tree layout (left-to-right horizontal)
  treeFn = d3.tree().nodeSize([CFG.nodeSpacingY, CFG.nodeSpacingX]);

  // build hierarchy
  root = d3.hierarchy(raw);
  root.x0 = 0; root.y0 = 0;

  // collapse all children except root
  root.descendants().forEach(d => {
    d._children = d.children;   // store
    if (d.depth > 0) d.children = null;   // collapse
  });

  // build flat search index
  buildSearchIndex(root);

  update(root);
  centerRoot();
  updateStats();

  // bind controls
  document.getElementById('btnReset').onclick = () => {
    collapseAll(root);
    update(root);
    centerRoot();
    closeDrawer();
  };
  document.getElementById('btnZoomIn').onclick  = () => svg.transition().call(zoom.scaleBy, 1.5);
  document.getElementById('btnZoomOut').onclick = () => svg.transition().call(zoom.scaleBy, 0.67);
  document.getElementById('btnCollapseAll').onclick = () => {
    collapseAll(root);
    update(root);
    centerRoot();
    closeDrawer();
  };
  document.getElementById('drawerClose').onclick = closeDrawer;

  searchInput.addEventListener('input', onSearch);
  searchInput.addEventListener('keydown', e => { if (e.key === 'Escape') clearSearch(); });
  document.addEventListener('click', e => {
    if (!e.target.closest('.search-wrap')) clearSearch();
  });
}

// ─── COLLAPSE HELPERS ──────────────────────────
function collapse(d) {
  if (d.children) { d._children = d.children; d.children = null; }
  if (d._children) d._children.forEach(collapse);
}
function collapseAll(d) {
  d.children?.forEach(collapse);
  d.children?.forEach(collapseAll);
}

// ─── COLOR HELPER ──────────────────────────────
function nodeColor(d) {
  const t = d.data.type;
  if (t === 'city' && d.data.incorporated === false) return CFG.colors['city-uninc'];
  return CFG.colors[t] || '#94a3b8';
}

// ─── SHAPE: different geometry per depth ───────
function appendShape(sel) {
  sel.each(function(d) {
    const el = d3.select(this);
    const t  = d.data.type;
    const c  = nodeColor(d);

    if (t === 'federal') {
      // hexagon
      const r = CFG.nodeRadius.federal;
      const pts = hexPoints(r);
      el.append('polygon')
        .attr('points', pts)
        .attr('fill', c)
        .attr('fill-opacity', 0.25)
        .attr('stroke', c)
        .attr('stroke-width', 2.5)
        .attr('filter', 'url(#glow)');
    } else if (t === 'state') {
      // diamond (rotated square)
      const r = CFG.nodeRadius.state;
      el.append('rect')
        .attr('x', -r).attr('y', -r)
        .attr('width', r*2).attr('height', r*2)
        .attr('rx', 3)
        .attr('transform', 'rotate(45)')
        .attr('fill', c)
        .attr('fill-opacity', 0.2)
        .attr('stroke', c)
        .attr('stroke-width', 2);
    } else if (t === 'county') {
      // circle
      el.append('circle')
        .attr('r', CFG.nodeRadius.county)
        .attr('fill', c)
        .attr('fill-opacity', 0.2)
        .attr('stroke', c)
        .attr('stroke-width', 1.8);
    } else {
      // city: small solid dot
      const r = d.data.incorporated === false ? CFG.nodeRadius.city - 1 : CFG.nodeRadius.city;
      el.append('circle')
        .attr('r', r)
        .attr('fill', c)
        .attr('fill-opacity', d.data.incorporated === false ? 0.5 : 0.85)
        .attr('stroke', c)
        .attr('stroke-width', 1.2);
      // unincorporated: dashed ring
      if (d.data.incorporated === false) {
        el.append('circle')
          .attr('r', r + 4)
          .attr('fill', 'none')
          .attr('stroke', c)
          .attr('stroke-width', 1)
          .attr('stroke-dasharray', '3,3')
          .attr('stroke-opacity', 0.6);
      }
    }
  });
}

function hexPoints(r) {
  return Array.from({length: 6}, (_, i) => {
    const a = Math.PI / 180 * (60 * i - 30);
    return `${r * Math.cos(a)},${r * Math.sin(a)}`;
  }).join(' ');
}

// ─── UPDATE (main D3 render) ───────────────────
let uid = 0;
function update(source) {
  const treeData = treeFn(root);
  const nodes    = treeData.descendants();
  const links    = treeData.links();

  // svg dimensions for dynamic sizing
  const W = svgEl.clientWidth;
  const H = svgEl.clientHeight;

  // ── LINKS ──
  const link = g.selectAll('path.link')
    .data(links, d => d.target.data.id);

  const linkEnter = link.enter().append('path')
    .attr('class', 'link')
    .attr('d', () => {
      const o = {x: source.x0, y: source.y0};
      return diagonal({source: o, target: o});
    })
    .attr('stroke', d => {
      const sc = nodeColor(d.source);
      const tc = nodeColor(d.target);
      return tc;
    })
    .attr('stroke-opacity', CFG.link_opacity || 0.3)
    .attr('stroke-width', d => Math.max(1, 3 - d.target.depth * 0.5));

  const linkUpdate = linkEnter.merge(link);
  linkUpdate.transition().duration(CFG.transitionDuration)
    .attr('d', diagonal)
    .attr('stroke-opacity', d => {
      const base = [0, 0.5, 0.35, 0.25, 0.2];
      return base[d.target.depth] ?? 0.2;
    });

  link.exit().transition().duration(CFG.transitionDuration)
    .attr('d', () => {
      const o = {x: source.x, y: source.y};
      return diagonal({source: o, target: o});
    })
    .remove();

  // ── NODES ──
  const node = g.selectAll('g.node')
    .data(nodes, d => d.data.id || (d.data.id = ++uid));

  const nodeEnter = node.enter().append('g')
    .attr('class', 'node')
    .attr('transform', `translate(${source.y0},${source.x0})`)
    .attr('opacity', 0)
    .on('click', (event, d) => { event.stopPropagation(); onNodeClick(d); })
    .on('mouseenter', (event, d) => showTooltip(event, d))
    .on('mouseleave', () => hideTooltip());

  // append shape based on type
  appendShape(nodeEnter);

  // expand indicator for collapsible nodes
  nodeEnter.filter(d => d._children || d.children)
    .append('circle')
    .attr('class', 'expand-dot')
    .attr('r', 4)
    .attr('cx', d => {
      const r = CFG.nodeRadius[d.data.type] || 8;
      return r + 6;
    })
    .attr('cy', 0)
    .attr('fill', d => nodeColor(d))
    .attr('fill-opacity', 0.6)
    .attr('stroke', d => nodeColor(d))
    .attr('stroke-opacity', 0.8);

  // labels
  nodeEnter.append('text')
    .attr('class', d => `node-label ${d.data.type}-label`)
    .attr('x', d => {
      const r = CFG.nodeRadius[d.data.type] || 8;
      return (d.children || d._children) ? -(r + 10) : (r + 8);
    })
    .attr('dy', '0.35em')
    .attr('text-anchor', d => (d.children || d._children) ? 'end' : 'start')
    .text(d => truncate(d.data.name, d.depth < 2 ? 28 : 20))
    .attr('fill', d => d.depth === 0 ? 'var(--c-federal)' : 'var(--text)')
    .attr('fill-opacity', d => [1, 1, 0.9, 0.75][d.depth] ?? 0.65);

  // merge + transition
  const nodeUpdate = nodeEnter.merge(node);
  nodeUpdate.transition().duration(CFG.transitionDuration)
    .attr('transform', d => `translate(${d.y},${d.x})`)
    .attr('opacity', 1);

  // update expand-dot visibility
  nodeUpdate.select('.expand-dot')
    .attr('fill-opacity', d => (d._children ? 0.9 : 0.3));

  // update label position after toggle
  nodeUpdate.select('text.node-label')
    .attr('x', d => {
      const r = CFG.nodeRadius[d.data.type] || 8;
      return (d.children || d._children) ? -(r + 10) : (r + 8);
    })
    .attr('text-anchor', d => (d.children || d._children) ? 'end' : 'start');

  // exit
  node.exit().transition().duration(CFG.transitionDuration)
    .attr('transform', `translate(${source.y},${source.x})`)
    .attr('opacity', 0)
    .remove();

  // store positions
  nodes.forEach(d => { d.x0 = d.x; d.y0 = d.y; });

  updateStats(nodes.length);
}

// ─── PATH CURVE ────────────────────────────────
function diagonal(d) {
  const {source: s, target: t} = d;
  return `M${s.y},${s.x}
          C${(s.y + t.y) / 2},${s.x}
           ${(s.y + t.y) / 2},${t.x}
           ${t.y},${t.x}`;
}

// ─── NODE CLICK ────────────────────────────────
function onNodeClick(d) {
  // toggle expand
  if (d.children) {
    d._children = d.children;
    d.children = null;
  } else if (d._children) {
    d.children = d._children;
    d._children = null;
  }

  update(d);
  openDrawer(d);
  selectedNode = d;
  updateStats();

  // pan to node
  const W = svgEl.clientWidth;
  const H = svgEl.clientHeight;
  const scale = d3.zoomTransform(svgEl).k;
  svg.transition().duration(CFG.transitionDuration)
    .call(zoom.translateTo, d.y, d.x);
}

// ─── DRAWER ────────────────────────────────────
function openDrawer(d) {
  const data = d.data;
  document.getElementById('drawerBadge').className = `drawer-badge ${data.type}`;
  document.getElementById('drawerBadge').textContent = data.type.toUpperCase();
  document.getElementById('drawerName').textContent = data.name;
  document.getElementById('drawerDesc').textContent = data.description || '—';
  document.getElementById('drawerPop').textContent = data.population ? data.population.toLocaleString() : 'N/A';
  document.getElementById('drawerType').textContent = capitalize(data.type);
  document.getElementById('drawerStatus').textContent =
    data.type === 'city'
      ? (data.incorporated === false ? '⬡ Unincorporated' : '✓ Incorporated')
      : '—';
  const childCount = (d.children?.length || 0) + (d._children?.length || 0);
  document.getElementById('drawerChildren').textContent = childCount > 0 ? `${childCount} sub-regions` : 'Leaf node';
  document.getElementById('drawerFamous').textContent = data.famous_for || 'No information available';

  // breadcrumb path
  const ancestors = d.ancestors().reverse();
  const pathEl = document.getElementById('drawerPath');
  pathEl.innerHTML = ancestors.map((a, i) =>
    `<span class="path-crumb ${i === ancestors.length - 1 ? 'current' : ''}"><span>${a.data.name}</span></span>`
  ).join('');

  drawer.classList.add('open');
  statSel.textContent = `Selected: ${data.name}`;
}

function closeDrawer() {
  drawer.classList.remove('open');
  selectedNode = null;
  statSel.textContent = 'Selected: —';
  clearHighlights();
}

// ─── TOOLTIP ───────────────────────────────────
function showTooltip(event, d) {
  const data = d.data;
  tooltip.innerHTML = `
    <div class="tooltip-name">${data.name}</div>
    <div class="tooltip-meta">${capitalize(data.type)} · Pop: ${data.population ? data.population.toLocaleString() : 'N/A'}</div>
  `;
  tooltip.style.opacity = 1;
  moveTooltip(event);
}

function moveTooltip(event) {
  tooltip.style.left = (event.clientX + 14) + 'px';
  tooltip.style.top  = (event.clientY - 10) + 'px';
}

function hideTooltip() {
  tooltip.style.opacity = 0;
}

// ─── SEARCH ────────────────────────────────────
let searchIndex = [];

function buildSearchIndex(r) {
  searchIndex = [];
  r.descendants().forEach(d => {
    searchIndex.push({
      node: d,
      name: d.data.name.toLowerCase(),
      type: d.data.type,
      path: d.ancestors().reverse().map(a => a.data.name).join(' › '),
    });
  });
}

function onSearch() {
  const q = searchInput.value.trim().toLowerCase();
  if (!q) { clearSearch(); return; }

  const results = searchIndex
    .filter(s => s.name.includes(q))
    .slice(0, 12);

  if (results.length === 0) {
    searchDD.innerHTML = '<div class="search-item" style="color:var(--text-dim)">No results found</div>';
  } else {
    searchDD.innerHTML = results.map((r, i) => `
      <div class="search-item" data-idx="${i}">
        <span class="search-item-icon">${typeIcon(r.type)}</span>
        <div>
          <div class="search-item-name">${r.node.data.name}</div>
          <div class="search-item-path">${r.path}</div>
        </div>
      </div>
    `).join('');

    searchDD.querySelectorAll('.search-item').forEach((el, i) => {
      el.addEventListener('click', () => {
        navigateTo(results[i].node);
        clearSearch();
      });
    });
  }
  searchDD.classList.add('active');
  searchResults = results;
}

function clearSearch() {
  searchInput.value = '';
  searchDD.innerHTML = '';
  searchDD.classList.remove('active');
  searchResults = [];
  clearHighlights();
}

function navigateTo(target) {
  // expand ancestors
  const ancestors = target.ancestors().slice(1); // exclude self
  ancestors.forEach(a => {
    if (!a.children && a._children) {
      a.children = a._children;
      a._children = null;
    }
  });
  // expand target if has children
  if (!target.children && target._children) {
    target.children = target._children;
    target._children = null;
  }
  update(target);

  // pan & zoom to node
  const k = target.data.type === 'city' ? 1.8 : target.data.type === 'county' ? 1.3 : 0.9;
  svg.transition().duration(700)
    .call(zoom.transform, d3.zoomIdentity
      .translate(svgEl.clientWidth / 2, svgEl.clientHeight / 2)
      .scale(k)
      .translate(-target.y, -target.x)
    );

  openDrawer(target);
  highlightPath(target);
}

// ─── HIGHLIGHT PATH ────────────────────────────
function clearHighlights() {
  g.selectAll('g.node').classed('highlighted', false).classed('dimmed', false);
  g.selectAll('path.link').classed('highlighted', false).classed('dimmed', false);
}

function highlightPath(target) {
  clearHighlights();
  const ancestors = new Set(target.ancestors().map(d => d.data.id));

  g.selectAll('g.node').each(function(d) {
    if (ancestors.has(d.data.id) || d.data.id === target.data.id) {
      d3.select(this).classed('highlighted', true);
    } else {
      d3.select(this).classed('dimmed', true);
    }
  });

  g.selectAll('path.link').each(function(d) {
    if (ancestors.has(d.target.data.id)) {
      d3.select(this).classed('highlighted', true);
    } else {
      d3.select(this).classed('dimmed', true);
    }
  });
}

// ─── CENTER ROOT ───────────────────────────────
function centerRoot() {
  const W = svgEl.clientWidth;
  const H = svgEl.clientHeight;
  svg.transition().duration(600)
    .call(zoom.transform, d3.zoomIdentity
      .translate(W * 0.12, H / 2)
      .scale(0.75)
    );
}

// ─── STATS ─────────────────────────────────────
function updateStats(nodeCount) {
  const visibleNodes = g.selectAll('g.node').size();
  statNodes.textContent = `Nodes: ${visibleNodes}`;

  const maxDepth = root.descendants()
    .filter(d => d.children || !d._children)
    .reduce((m, d) => Math.max(m, d.depth), 0);
  statDepth.textContent = `Depth: ${maxDepth}`;
}

// ─── UTILS ─────────────────────────────────────
function capitalize(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

function truncate(s, n) {
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

function typeIcon(type) {
  return { federal: '🏛', state: '⭐', county: '🗺', city: '🏙' }[type] || '📍';
}

// ─── KEYBOARD SHORTCUTS ────────────────────────
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeDrawer(); clearSearch(); }
  if (e.key === '/' && document.activeElement !== searchInput) {
    e.preventDefault(); searchInput.focus();
  }
});

// ─── LAUNCH ───────────────────────────────────
window.addEventListener('DOMContentLoaded', init);
