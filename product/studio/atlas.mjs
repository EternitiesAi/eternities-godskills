import {count, label} from './model.mjs';

export function svg(tag, attributes, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}

function gradient(id, colors, attributes = {}) {
  return svg('radialGradient', {id, ...attributes},
    ...colors.map(([offset, color, opacity]) =>
      svg('stop', {offset, 'stop-color': color, 'stop-opacity': opacity})));
}

// A deterministic copperplate sky. The separate atlas diagram below shows catalog data.
export function sky() {
  let seed = 417;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const gold = '#ebc07e';
  const scene = svg('svg', {viewBox: '0 0 800 310', fill: 'none'},
    svg('defs', {},
      gradient('corona', [[0, gold, .2], [.52, '#bc8648', .12], [1, gold, 0]]),
      gradient('spark', [[0, '#fff7ce', 1], [.045, '#ffda96', .95], [.2, '#efaa57', .3], [1, gold, 0]]),
      gradient('planet', [[0,'#101116',1], [.58,'#19181a',1], [.87,'#2b231d',.99], [1,'#795c3b',1]],
        {cx: '.45', cy: '.42', r: '.61'})));
  const stars = svg('path', {stroke: '#ffe7be', 'stroke-width': 1.2, 'stroke-linecap':'round', opacity:.45});
  let d = '';
  for (let i = 0; i < 620; i++) d += `M${Math.floor(random()*800)} ${Math.floor(random()*310)}h.01`;
  stars.setAttribute('d', d);
  scene.append(stars);
  const globe = svg('g', {transform: 'translate(453 158) rotate(-19)'});
  scene.append(globe);
  const circle = (r, attrs) => svg('circle', {r, ...attrs});
  const orbit = (rx, ry, angle, width, opacity, gaps = '') =>
    svg('ellipse', {rx, ry, transform: `rotate(${angle})`, stroke: gold, opacity,
      'stroke-width':width, 'stroke-dasharray':gaps || 'none'});
  globe.append(circle(275, {fill:'url(#corona)'}),
    circle(163, {stroke:gold, opacity:.46, 'stroke-width':5, 'stroke-dasharray':'.55 4.1'}),
    orbit(156,156,0,.6,.4), orbit(172,172,0,.6,.45),
    orbit(194,194,0,.5,.5,'1 4'), orbit(200,200,0,.6,.27),
    orbit(269,71,37,.8,.55), orbit(364,50,6,.5,.6), orbit(327,67,6,1,.36,'1.4 5.1'),
    orbit(235,86,-23,.55,.6), orbit(209,121,65,.5,.45));
  const radius = 131;
  globe.append(circle(radius,{fill:'url(#planet)',stroke:gold, 'stroke-width':1.1}));
  // Orthographic projection of the visible hemisphere, tilted toward the viewer.
  const line = (point, color, width, opacity, dash = 'none') => {
    let d = '', drawing = false;
    for (let j = 0; j <= 170; j++) {
      const [u,v] = point(j/170);
      const x = Math.cos(u)*Math.cos(v), y = Math.sin(v), z = Math.sin(u)*Math.cos(v);
      if (z*.94-y*.34 < 0) { drawing=false; continue; }
      d += `${drawing?'L':'M'}${(x*radius).toFixed(1)} ${((y*.94+z*.34)*radius).toFixed(1)}`;
      drawing = true;
    }
    if (d) globe.append(svg('path', {d, stroke:color, 'stroke-width':width, opacity, 'stroke-dasharray':dash}));
  };
  for (let i=0; i<32; i++) line(t => [i*Math.PI/16+.1,(t-.5)*Math.PI],gold,.6,.32);
  for (let i=-9; i<=9; i++) line(t => [t*2*Math.PI,i*Math.PI/20],gold,.55,.35);
  for (let i=-32; i<=32; i++) line(t => {
    const u = 2*t*Math.PI, v = i/22;
    return [u,v + .12*Math.cos(3*u+v*5)+.03*Math.sin(12*u-v*9)+.03*Math.cos(17*u+v*6)];
  }, '#ffd298', 1.1, .46, '.8 3.2');

  globe.append(orbit(364,50,6,.8,.7,'1100 760'), orbit(269,71,37,.9,.68,'650 530'),
    orbit(235,86,-23,.6,.7,'650 460'), orbit(135,135,0,.5,.8));
  const dots = [[-300,-47,4],[-248,-19,8],[-152,-82,4],[-74,-61,10],[-53,-12,5],
    [7,-32,14],[63,12,5],[97,-46,6],[184,2,13],[218,-11,4],[242,63,6],[117,72,8],
    [82,124,5],[20,92,6],[19,141,3],[-64,80,7],[-147,31,6],[-186,70,13],[-264,76,5]];
  const connections = [[0,1,2,3,4,5,6,7,8,9],[1,16,17,18],[3,5,7],[4,16,15,13,6,11,12,13,14],
    [4,15],[16,3],[11,8,10],[1,3],[13,5],[2,16]];
  for (const indexes of connections) {
    globe.append(svg('polyline', {points:indexes.map(i => dots[i].slice(0,2).join(',')).join(' '),
      stroke:'#ffda94',opacity:.63,'stroke-width':.85}));
  }
  for (const [x,y,r] of dots) {
    const star = svg('g', {transform:`translate(${x} ${y}) rotate(19)`},
      circle(r*2.8, {fill:'url(#spark)'}), circle(r*.24, {fill:'#fff5cf'}));
    if (r>7) star.append(circle(r*.68, {stroke:gold, 'stroke-width':.7}),
      svg('path',{d:`M${-r*1.5} 0H${r*1.5} M0 ${-r*1.5}V${r*1.5}`, stroke:'#ffde9f','stroke-width':.7}));
    globe.append(star);
  }
  return scene;
}

// Up to six neighbors, with enough space for the full category name at phone widths.
export function diagram(focus, links, compact) {
  const width = compact ? 320 : 700;
  const mid = width/2, h = compact ? 338 : 320;
  const cx = mid, cy = h/2;
  const root = svg('svg', {viewBox: `0 0 ${width} ${h}`, class:'diagram',
    role:'group', 'aria-label':`Strongest category links to ${label(focus)}`});
  const nodes = links.slice(0,6).map(([category,strength],index) => {
    const side = index%2 ? 1 : -1;
    const angle = Math.floor(index/2)-1;
    const x = cx+side*(compact ? (angle ? 77 : 102) : (angle ? 188 : 230));
    const y = cy + angle * (compact ? 120 : 103);
    return {category,strength,x,y,side};
  });
  for (const r of [55,95,135,175,215]) {
    root.append(svg('circle',{cx,cy,r,fill:'none',stroke:'#dfc090','stroke-opacity':.18,'stroke-dasharray':'2 5'}));
  }
  for (const {x,y,side,strength} of nodes) {
    root.append(svg('path',{d:`M${cx} ${cy} Q${cx+side*(compact?74:108)} ${cy} ${x} ${y}`,
      stroke:'#eac081','stroke-opacity':.55,'stroke-width':1+6*strength/links[0][1],fill:'none'}));
  }
  root.append(svg('circle',{cx,cy,r:compact?45:65,fill:'#27211b',stroke:'#c59e65'}),
    svg('text',{x:cx,y:cy+5,'text-anchor':'middle',class:'core'},label(focus)));
  for (const {category,strength,x,y} of nodes) {
    const size = compact ? 103 : 180;
    root.append(svg('a',{href:`#atlas/${category}`, 'aria-label':`${label(category)}, ${count(strength,'link')}`},
      svg('rect',{x:x-size/2,y:y-26, width:size,height:52,rx:9}),
      svg('text',{x,y:y-2,'text-anchor':'middle'},label(category)),
      svg('text',{x,y:y+15,'text-anchor':'middle',class:'strength'},count(strength,'link'))));
  }
  return root;
}
