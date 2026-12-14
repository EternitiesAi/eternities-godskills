import {svg, sky, diagram} from './atlas.mjs';
import {
  atlas, command, count, defaultBudget, label, library, matches, maxBudget, maxSkills,
  number, pinnedLink, preview, unique
} from './model.mjs';

const $ = selector => document.querySelector(selector);
const mobile = $('#mobile'), panel = $('#panel'), details = $('#details');
const query = $('#query'), tray = $('#tray'), listing = $('#listing'), filters = $('#filters');
const compact = matchMedia('(max-width: 600px)');
const single = matchMedia('(max-width: 940px)');
const views = {
  library: ['Skill', 'library', 'Search skills, categories or keywords'],
  packages: ['Local', 'packages', 'Search methods, tools or repositories'],
  missions: ['Curated', 'missions', 'Search missions or steps'],
  atlas: ['Capability', 'atlas', 'Filter skills in this category'],
  sources: ['Source', 'observatory', 'Search repositories, skills or licenses']
};
let catalog, byId, categories, sources, sourceSkills, linked, packages;
let view, category, task, sort, license, repository;
let budget = defaultBudget;
const selected = [];

const lines = {
  library:'M4 4v16M9 4v16M13 5l4-1 4 15-4 1z',
  flag:'M5 21V4c6-4 8 4 15 0v10c-7 4-9-4-15 0',
  atlas:'M7 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M16 9a3 3 0 1 1 6 0 3 3 0 0 1-6 0M10 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M7 6.5l9 2M5 9l2 6M10 17l7-6',
  source:'M8 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M21 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M14.5 19a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M5.5 8c0 7 6.5 2 6.5 8M18.5 8c0 7-6.5 2-6.5 8',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3M12 17v.2',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15.5 15.5L21 21',
  spark:'M10 4q0 9 8 9-8 0-8 9 0-9-8-9 8 0 8-9M19 2v6M16 5h6',
  layers:'M2 7 12 2l10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  plus:'M5 12h14M12 5v14', check:'m5 12 4 4 10-10', close:'M6 6l12 12M6 18 18 6',
  right:'M4 12h16M14 6l6 6-6 6', up:'M6 15l6-6 6 6', down:'M6 9l6 6 6-6',
  link:'M6 18 18 6M7 6h11v11', copy:'M8 8h12v13H8zM15 5V3H3v13h2',
  save:'M12 2v13M6 9l6 6 6-6M4 16v5h16v-5',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  cross:'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0M12 2v5M12 17v5M2 12h5M17 12h5',
  sort:'M8 20V4L4 8M16 4v16l4-4',
  engineering:'M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18',
  design:'M3 3l12 3 4 8-5 5-8-4zM3 3l7 7M12 21l9-9M13 11a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  science:'M9 3h6M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M8 13h8',
  security:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 11l3 3 5-5',
  audio:'M3 10v4M7 7v10M12 3v18M17 6v12M21 10v4',
  data:'M21 6a9 3 0 1 1-18 0 9 3 0 1 1 18 0M3 6v12a9 3 0 1 0 18 0V6M3 12a9 3 0 1 0 18 0',
  writing:'M3 21l2-6L17 3l4 4L9 19zM14 6l4 4M5 15l4 4M15 21h6',
  business:'M3 7h18v14H3zM9 7V3h6v4M3 13h18M12 11v4',
  games:'M12 3l9 5v9l-9 5-9-5V8zM3 8l9 5 9-5M12 13v9M7.5 5.5l9 5',
  personal:'M17 8a5 5 0 1 1-10 0 5 5 0 1 1 10 0M4 21q1-6 8-6t8 6',
  finance:'M4 19V9M10 19V4M16 19v-6M2 19h20',
  education:'M1 9l11-6 11 6-11 6zM5 12v5l7 4 7-4v-5M22 10v7',
  memory:'M7 20L2 12l5-8h10l5 8-5 8zM7 4l5 8-5 8M17 4l-5 8 5 8',
};
Object.assign(lines, {
  'agent-workflows':lines.atlas, automation:lines.source, research:lines.search, release:lines.flag,
  models:lines.memory, agriculture:lines.spark, legal:lines.library, marketing:lines.cross, social:lines.personal
});

// All catalog text enters the page through text nodes. Markdown stays inert.
function el(tag, attrs = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (typeof value === 'function') element.addEventListener(key, value);
    else if (value !== false && value != null) element.setAttribute(key, value);
  }
  element.append(...children.flat().filter(child => child !== false && child != null));
  return element;
}
const div = (className, ...children) => el('div', {class:className}, ...children);
const span = (className, ...children) => el('span', {class:className}, ...children);
const p = (...children) => el('p', {}, ...children);
const heading = text => el('h3', {}, text);
const icon = (name, size = 18) => svg('svg', {
  'aria-hidden':'true', width:size, height:size, viewBox:'0 0 24 24', fill:'none',
  stroke:'currentColor', 'stroke-width':1.65,'stroke-linecap':'round','stroke-linejoin':'round'
}, svg('path', {d:lines[name] ?? lines.spark}));
const button = (className, click, ...children) =>
  el('button', {type:'button', class:className, click}, ...children);
const iconButton = (name, title, click) =>
  el('button', {type:'button', class:'icon-only', title, 'aria-label':title, click}, icon(name));
const close = dialog => iconButton('close', 'Close', () => dialog.close());
const sigil = category => span(`sigil ${category}`, icon(category,23));
const cost = n => span('cost', `~${number(n)} tokens`);
const paragraphs = items => el('ul', {}, items.map(item => el('li', {}, item)));
const oneSkill = s => button('text-link', () => inspect(s), s.title, icon('right',15));

function choose(title, symbol, options, current, change) {
  const select = el('select', {'aria-label':title, change:e => change(e.target.value)},
    options.map(([value, text]) => el('option', {value, selected:current === value}, text)));
  return el('label', {class:`picker ${symbol}`}, icon(symbol,16), select, icon('down',14));
}
function field(title, symbol, items, current, change) {
  return choose(title, symbol, [['', title], ...items.map(id => [id,label(id)])], current, change);
}

async function api(path, body) {
  const response = await fetch('/api/' + path, body && {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'The local server did not respond.');
  if (catalog && data.releaseId && catalog.releaseId !== data.releaseId)
    throw new Error('The local release changed. Reload Studio to continue.');
  return data;
}
let timer;
function notify(message) {
  clearTimeout(timer);
  const box = notice;
  ([details, panel, mobile].find(d => d.open) || document.body).append(box);
  box.textContent = message;
  timer = setTimeout(() => { box.textContent = ''; }, 3200);
}
function copy(label, content) {
  return button('secondary', async () => {
    try { await navigator.clipboard.writeText(content); notify('Copied to clipboard'); }
    catch { notify('Clipboard unavailable. Select the text to copy it manually.'); }
  }, icon('copy',16), label);
}
function download(filename, type, text) {
  const href = URL.createObjectURL(new Blob([text], {type}));
  el('a', {href, download:filename}).click();
  setTimeout(() => URL.revokeObjectURL(href), 5000);
}
function show(dialog, title, ...children) {
  dialog.replaceChildren(el('header', {}, el('h2', {id:`${dialog.id}-title`}, title), close(dialog)), ...children);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function guide() {
  show(panel, 'Studio guide', div('pad prose',
    heading('Find a method'),
    p('Library, missions, task plans and the tray use the ',count(byId.size,'native skill'),'. Open Packages to inspect ',count(packages.length,'bundled method'),' from upstream projects, including local source files and licenses. Sources lists separate GitHub references.'),
    heading('Compose an ordered tray'),
    p('Add up to 20 skills. Studio estimates one token per four bytes in each SKILL.md, rounded up. Move essential skills first. If a file exceeds the remaining budget, Studio skips it and checks the next one. Model token counts vary.'),
    heading('Export for your agent'),
    p('Review the Markdown or save a JSON recipe with the release ID. Use the command from the product folder. References stay in the original pack. Studio never installs or activates a skill.'),
    heading('Privacy and navigation'),
    p('Studio keeps your tray in this tab until reload. Task descriptions go to your local server. GitHub links open externally when you choose them.'),
    p(el('kbd', {}, '/'), ' or ', el('kbd', {}, 'Ctrl / ⌘ K'), ' focuses search. ', el('kbd', {}, 'Esc'), ' closes an open panel.'),
    heading('Release ID'), el('code', {}, catalog.releaseId)));
}

function route() {
  const [section, focus] = location.hash.slice(1).split('/');
  view = Object.hasOwn(views, section) ? section : 'library';
  category = categories.includes(focus) ? focus : '';
  if (view === 'atlas' && !category) category = categories.includes('engineering') ? 'engineering' : categories[0];
  for (const d of [details,panel,mobile]) if (d.open) d.close();
  task = license = repository = query.value = '';
  sort = 'featured';
  const [title, subtitle, placeholder] = views[view];
  document.title = `${title} ${subtitle} · GODSKILLS Studio`;
  for (const a of document.querySelectorAll('nav a')) {
    if (a.hash === '#'+view) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  $('#heading').replaceChildren(title+' ', el('em', {}, subtitle));
  $('#scope').replaceChildren(...({
    library:[count(byId.size,'native skill'), span('dot'), `${categories.length} categories`],
    packages:[count(packages.length,'method'),span('dot'),unique(packages.map(s => s.source.repository)).length+' repositories'],
    missions:[count(catalog.missions.length,'mission'), span('dot'), 'Ordered skill sets'],
    atlas:[`${categories.length} categories`, span('dot'), 'Skill relationships'],
    sources:[count(sourceSkills.length,'reference'),span('dot'),`${sources.length} repositories`]
  })[view]);
  searchHint();
  query.setAttribute('aria-label',placeholder);
  paintFilters();
  paintResults();
  window.scrollTo(0, 0);
}

function searchHint() {
  const short = {library:'Search skills', packages:'Search packages', missions:'Search missions', atlas:'Filter skills', sources:'Search sources'};
  query.placeholder = compact.matches ? short[view] : views[view][2];
}

function paintFilters() {
  const categorySelector = field('All categories','grid',
    view === 'sources' ? unique(sourceSkills.map(s => s.category)) : categories,
    category, value => { category = value; paintResults(); });
  const total = span('total');
  if (view === 'library') filters.replaceChildren(categorySelector,
    field('All tasks','cross',unique(catalog.skills.flatMap(s => s.taskTypes)),task,value => {
      task = value; paintResults();
    }), total, choose('Sort skills','sort',[['featured','Featured'],['name','Name A–Z'],['cost','Least tokens']],
      sort, value => { sort = value; paintResults(); }));
  if (view === 'missions') filters.replaceChildren(el('h2', {},'Mission directory'), total);
  if (view === 'packages') filters.replaceChildren(categorySelector,total,
    choose('Repository','sort',[['','All repositories'],...unique(packages.map(s => s.source.repository)).map(id => [id,id])],
      repository,value => { repository = value; paintResults(); }));
  if (view === 'atlas') filters.replaceChildren(
    choose('Focus category','grid',categories.map(c => [c,label(c)]),category,
      c => { location.hash = 'atlas/'+c; }), total);
  if (view === 'sources') filters.replaceChildren(categorySelector, total,
    choose('License','sort', [['','All licenses'], ...unique(sourceSkills.map(s => s.license.spdx || 'Undeclared')).map(id => [id,id])],
      license, value => { license = value; paintResults(); }));
}

function paintResults() {
  const q = query.value;
  if (view === 'library') $('#filters .sort option').textContent = q.trim() ? 'Best match' : 'Featured';
  let rows, unit;
  if (view === 'library' || view === 'atlas') {
    rows = library(catalog.skills, {query:q, category, task, sort}).map(skillRow);
    unit = 'skill';
  } else if (view === 'packages') {
    rows = packages.filter(s => (!category || s.category === category) &&
      (!repository || s.source.repository === repository) &&
      matches([s.title,s.id,s.summary,s.category,s.source.repository,s.source.license.spdx,
        ...s.taskTypes,...s.triggers,...s.requirements.tools,...s.requirements.runtimes],q))
      .sort((a,b) => a.title.localeCompare(b.title,'en')).map(packageRow);
    unit = 'method';
  } else if (view === 'missions') {
    rows = catalog.missions.filter(m => matches([m.title,m.description,m.id,
      ...m.steps.flatMap(s => [s.id, s.phase, s.reason])], q)).map(missionRow);
    unit = 'mission';
  } else {
    rows = sources.flatMap(source => {
      const hits = source.skills.filter(s => (!category || category === s.category) &&
        (!license || (s.license.spdx || 'Undeclared') === license) &&
        matches([s.name,s.id,s.summary,s.path,s.category,s.license.spdx,source.repository,source.summary,...s.requires],q));
      return hits.length ? [sourceRow(source,hits)] : [];
    });
    if (rows.length) rows[0].open = true;
    unit = 'repository';
  }
  const total = unit === 'repository' && rows.length !== 1 ? `${rows.length} repositories` : count(rows.length,unit);
  $('.total').textContent = $('#matches').textContent = total;
  if (!rows.length) rows.push(div('no-results',icon('search',28),heading('No matches'),
    p('Try another keyword or clear the filters.'),button('secondary', () => {
      route(); query.focus();
    }, 'Reset filters')));
  listing.replaceChildren(...rows);
  if (view === 'atlas') {
    const edges = atlas(catalog.skills,category);
    listing.prepend(div('map', edges.length ? diagram(category,edges,compact.matches) : p('No linked categories.'),
      p('Each link counts a pair of related skills. Select a neighbor to explore its connections.'),
      edges.length > 6 && div('flow', edges.slice(6).map(([id,n]) =>
        el('a', {href:'#atlas/'+id, class:'chip'}, label(id), ' · ',String(n))))));
  }
  if (view === 'packages') listing.prepend(p('Inspect local package files here. Studio keeps task plans and the tray limited to native skills. Opening a file never runs it.'));
  if (view === 'sources') listing.prepend(p('These GitHub references are discovery leads. Visit ',el('a',{href:'#packages'},'Packages'),' to inspect bundled methods.'));
  updateToggles();
}

function toggle(id) {
  return el('button', {class:'toggle', type:'button', 'data-skill':id, click:() => {
    if (selected.includes(id)) remove(id);
    else add([id]);
  }});
}
function updateToggles() {
  for (const element of document.querySelectorAll('[data-skill]')) {
    const id = element.dataset.skill;
    const included = selected.includes(id);
    if (element.getAttribute('aria-pressed') === String(included)) continue;
    const title = byId.get(id).title;
    const text = included ? 'Remove from tray' : 'Add to tray';
    element.setAttribute('aria-label',included ? `Remove ${title} from tray` : `Add ${title} to tray`);
    element.setAttribute('aria-pressed',String(included));
    element.title = text;
    element.replaceChildren(icon(included?'check':'plus',19));
    if (element.classList.contains('wide')) element.append(text);
  }
}

function skillRow(skill) {
  return el('article', {class:'row'},
    button('open-row', () => inspect(skill), sigil(skill.category),
      span('description',
        span('mini',span(skill.category,label(skill.category)),span('dot'),cost(skill.estimatedTokens)),
        span('name',skill.title), span('summary',skill.summary))),
    toggle(skill.id));
}

function packageRow(card) {
  return el('article',{class:'row'},
    button('open-row',() => inspectPackage(card),sigil(card.category),
      span('description',
        span('mini',span(card.category,label(card.category)),span('dot'),card.source.license.spdx,
          span('dot'),count(card.resources.length,'resource')),
        span('name',card.title),span('summary',card.summary),span('phases',card.source.repository)),
      icon('right')));
}

function inspectPackage(card) {
  const {source,requirements} = card;
  const tabs = div('tabs'), body = div('pad prose');
  const base = 'method/'+encodeURIComponent(card.id);
  // One verified file per explicit request. Never interpret Markdown, code or markup.
  async function readText(target,file,kind) {
    target.replaceChildren(p('Checking file…'));
    try {
      const data = await api(base+(kind ? '?'+kind+'='+encodeURIComponent(file.path) : ''));
      if (data.id !== card.id || data.path !== file.path || data.sha256 !== file.sha256 || typeof data.content !== 'string')
        throw new Error('The package changed. Reload Studio to continue.');
      target.replaceChildren(el('code',{},'SHA-256 '+file.sha256),el('pre',{},data.content));
    } catch (error) { target.replaceChildren(p(error.message)); }
  }
  function fileRow(file,kind) {
    const path = file.path.slice(('library/sources/'+source.id+'/').length);
    const output = div('file-content');
    return el('details',{class:'preview',toggle:event => {
      if (event.currentTarget.open && !output.firstChild) readText(output,file,kind);
    }},el('summary',{},file.type === 'code' ? 'Code · ' : '',path),output);
  }
  const sections = {
    Overview() {
      body.replaceChildren(p(card.summary),el('code',{},card.id),
        heading('Requirements'),p('Tools · ',requirements.tools.join(', ') || 'None listed'),
        p('Runtimes · ',requirements.runtimes.join(', ') || 'None listed'),
        p('Check dependencies and permissions in your host. Execution is untested.'),
        heading('When to use it'),paragraphs(card.triggers),
        heading('When to skip it'),paragraphs(card.antiTriggers),
        heading('Check the result'),p(card.verification));
    },
    'SKILL.md'() {
      const output = div('file-content');
      body.replaceChildren(copy('Copy ID',card.id),el('code',{},card.entrypoint),output);
      readText(output,{path:card.entrypoint,sha256:card.entrypointSha256});
    },
    Files() {
      body.replaceChildren(p(card.resources.length
        ? 'Expand a resource to inspect its text. Code is untested and stays inactive.'
        : 'This method has no additional resources. License files are under Source.'),
        ...card.resources.map(file => fileRow(file,'resource')));
    },
    Source() {
      body.replaceChildren(external(source,source,source.repository),heading('Commit'),el('code',{},source.commit),
        heading('Original path'),el('code',{},source.path),heading('Original Git blob'),el('code',{},source.blobSha),
        heading('License and notices'),external(source,source.license,source.license.spdx),
        ...[source.license,...source.notices].map(file => fileRow(file,'notice')),
        heading('Local changes'),...(source.modifications?.length
          ? source.modifications.map(change => div('record',el('code',{},change.path),p(change.reason)))
          : [p('Original files retained.')]));
    }
  };
  function chooseSection(name) {
    sections[name]();
    for (const tab of tabs.children) tab.setAttribute('aria-pressed',String(tab.textContent === name));
    details.scrollTop = 0;
  }
  for (const name of Object.keys(sections)) tabs.append(button('',() => chooseSection(name),name));
  show(details,card.title,
    div('detail-bar',div('mini',label(card.category),span('dot'),cost(card.estimatedTokens),span('dot'),'Inspection only')),
    tabs,body);
  chooseSection('Overview');
}

function missionRow(mission) {
  return el('article', {class:'row'},
    button('open-row', () => {
      show(panel, mission.title, div('pad',
        p(mission.description), div('mini', count(mission.steps.length,'step'),span('dot'),cost(mission.estimatedTokens)),
        el('ol', {class:'steps'}, mission.steps.map(step => {
          const s = byId.get(step.id);
          return el('li', {}, div('step', div('',span('eyebrow',step.phase),oneSkill(s),p(step.reason)),toggle(s.id)));
        })),
        p('Add missing skills in this order. Existing tray positions stay in place.'),
        button('primary full', () => { add(mission.steps.map(s => s.id),true); },icon('plus'),'Add mission to tray')));
      updateToggles();
    },sigil(byId.get(mission.steps[0].id).category),
    span('description',
      span('mini', count(mission.steps.length,'step'),span('dot'),cost(mission.estimatedTokens)),
      span('name',mission.title), span('summary',mission.description),
      span('phases',mission.steps.map(step => step.phase).join('  →  '))),
    icon('right')));
}

function external(source, item, title) {
  const href = pinnedLink(source,item);
  return href ? el('a', {href, target:'_blank',rel:'noopener noreferrer',class:'text-link'},
    title, icon('link',15), span('sr',' (opens GitHub in a new tab)')) : span('',title);
}
function rights(source, s) {
  const license = s.license;
  return div('rights',
    div('mini', external(source,license,license.spdx || 'License undeclared'), span('dot'),
      license.redistribution === 'review' ? 'Review before reuse' : 'Reference only'),
    p(license.notes));
}
function sourceRow(source, hits) {
  return el('details', {class:'source-row'},
    el('summary', {},
      span('description',span('mini',count(hits.length,'reference'),span('dot'),'Checked '+source.checkedAt.slice(0,10)),
        span('name', source.repository), span('summary',source.summary)),
      icon('down')),
    div('source-body',
      p('Commit dated ', source.committedAt.slice(0,10), ' · ', el('code', {}, source.commit)),
      hits.map(s => div('source-item',
        span('mini',label(s.category)), external(source,s,s.name), p(s.summary),
        s.requires.length > 0 && p('Requires ', s.requires.join(' · ')),
        rights(source,s),
        linked.has(s.url) && span('mini','Referenced by local skills'),
        (linked.get(s.url) || []).map(local => oneSkill(local))))));
}

function provenance(record) {
  const ref = sourceSkills.find(s => s.url === record.source);
  return div('record', span('eyebrow', label(record.kind)),
    ref ? external(ref.source, ref, `${ref.source.repository} / ${ref.name}`) : el('code',{},record.source),
    p(record.note), ref && rights(ref.source,ref));
}

async function inspect(skill) {
  const invoker = document.activeElement;
  const tabs = div('tabs'), body = div('pad prose',p('Loading skill…'));
  const addButton = toggle(skill.id);
  addButton.classList.add('wide');
  show(details,skill.title,
    div('detail-bar',div('mini',label(skill.category),span('dot'),cost(skill.estimatedTokens)),addButton),
    tabs,body);
  updateToggles();
  if (invoker?.closest('#details')) $('#details header button').focus();
  try {
    const data = await api('skill/'+encodeURIComponent(skill.id));
    if (!body.isConnected) return;
    if (typeof data.content !== 'string' || data.skill?.entrypointSha256 !== skill.entrypointSha256)
      throw new Error('The skill changed. Reload Studio to continue.');
    const records = data.provenance || skill.provenance;
    const tabsData = {
      Overview: [
        p(skill.summary), div('flow',skill.taskTypes.map(t => span('chip',label(t)))),
        heading('When to use it'), paragraphs(skill.triggers),
        heading('When to skip it'), paragraphs(skill.antiTriggers),
        skill.specializes && heading('Specializes in'), skill.specializes && oneSkill(byId.get(skill.specializes)),
        skill.related.length > 0 && heading('Related skills'),...skill.related.map(id => oneSkill(byId.get(id)))
      ],
      'SKILL.md':[
        div('flow',copy('Copy Markdown',data.content),
          button('secondary',() => download(skill.id+'.md','text/markdown',data.content),icon('save',16),'Download')),
        el('pre',{},data.content),
        data.resources.length > 0 && heading('Optional references in the pack'),
        ...data.resources.map(r => el('code',{},r.path))
      ],
      Provenance:[
        heading('Local entrypoint'),el('code',{},skill.entrypoint),
        heading('SHA-256'),el('code',{},skill.entrypointSha256),
        heading('Review scope'),p(label(skill.maturity),'. This describes the guidance itself. Task performance depends on the agent and setting.'),
        ...records.map(provenance)
      ]
    };
    function chooseTab(tab) {
      body.replaceChildren(...tabsData[tab].filter(Boolean));
      for (const b of tabs.children) b.setAttribute('aria-pressed',String(b.textContent === tab));
      details.scrollTop = 0;
    }
    tabs.append(...Object.keys(tabsData).map(tab => button('', () => chooseTab(tab),tab)));
    chooseTab('Overview');
  } catch (error) { body.replaceChildren(p(error.message)); }
}

function planner() {
  const input = el('textarea', {id:'task',rows:4,maxlength:4096,required:'',
    placeholder:'Example — Audit checkout accessibility and fix keyboard focus.'},query.value);
  const suggest = el('button', {class:'primary', type:'submit'},icon('spark'),'Find skills');
  const output = div('suggestions');
  output.setAttribute('aria-live','polite');
  let revision = 0;
  input.addEventListener('input', () => {
    revision++;
    suggest.disabled = false;
    output.replaceChildren();
  });
  async function submit(event) {
    event.preventDefault();
    if (!input.value.trim()) { input.focus(); return; }
    const request = ++revision;
    suggest.disabled = true;
    output.replaceChildren(p('Matching skills…'));
    try {
      const result = await api('plan',{query:input.value.trim(),budget,limit:5});
      if (request !== revision) return;
      const ids = result.skills.map(s => s.id);
      const entries = result.skills.map(s => div('step',
        div('', oneSkill(byId.get(s.id)), p(s.reason), cost(s.estimatedTokens)), toggle(s.id)));
      output.replaceChildren(
        ids.length ? heading('Review suggested skills') : heading('No skills selected'),
        ...entries,
        ...(result.deferred || []).filter(d => d.reason === 'budget').map(d => p(`${d.title} did not fit the budget.`)),
        ids.length ? button('primary full', () => { add(ids,true); },
          icon('plus'),'Add suggestions to tray') : p('Try a more specific task or adjust your budget. Simple tasks may need no specialist skill.'));
      updateToggles();
    } catch (error) { output.replaceChildren(p(error.message)); }
    finally { if (request === revision) suggest.disabled = false; }
  }
  show(panel,'Plan a task',div('pad',
    el('form',{submit},el('label',{for:'task'},'What do you want to do?'),input,
      p('Local keyword matching uses the ',count(byId.size,'native skill'),' and the full ',number(budget),' token budget for a fresh plan. Nothing runs automatically.'),
      suggest),output));
  input.focus();
}

function add(ids, closePanel = false) {
  const next = [...new Set([...selected,...ids])];
  if (next.length > maxSkills) {
    notify(`The tray holds up to ${maxSkills} skills. Remove some or add individually.`);
    return;
  }
  const added = next.length - selected.length;
  selected.splice(0,selected.length,...next);
  paintTray();
  if (closePanel) panel.close();
  notify(added ? `Added ${count(added,'skill')} to tray` : 'Already in your tray');
}
function remove(id) {
  const index = selected.indexOf(id);
  if (index < 0) return;
  selected.splice(index,1);
  paintTray();
  notify('Removed from tray');
}
function move(id, distance) {
  const index = selected.indexOf(id);
  const to = index + distance;
  selected.splice(index,1);
  selected.splice(to,0,id);
  paintTray();
  const actions = tray.querySelectorAll('.item-controls')[to].children;
  const control = actions[distance === -1 ? 0 : 1];
  (control.disabled ? actions[distance === -1 ? 1 : 0] : control).focus();
}
function selectedRow(id,index) {
  const skill = byId.get(id);
  const up = iconButton('up',`Move ${skill.title} earlier`,() => move(id,-1));
  const down = iconButton('down',`Move ${skill.title} later`,() => move(id,1));
  up.disabled = index === 0;
  down.disabled = index === selected.length-1;
  const drop = iconButton('close',`Remove ${skill.title}`,() => {
    remove(id);
    const items = tray.querySelectorAll('.item-controls');
    (items[Math.min(index,items.length-1)]?.lastChild || tray.querySelector('input')).focus();
  });
  return el('li', {},
    div('', button('item-name',() => inspect(skill),skill.title),
      div('mini',cost(skill.estimatedTokens),span('deferred','· Deferred'))),
    div('item-controls',up,down,drop));
}
// Updating a budget must leave the focused number field and pending clicks intact.
function paintBudget() {
  const {tokens,deferred} = preview(selected.map(id => byId.get(id)),budget);
  $('#tray progress').max = budget;
  $('#tray progress').value = tokens;
  $('#tray .used').textContent = number(tokens);
  $('#tray .remaining').textContent = number(budget-tokens)+' estimated tokens left';
  if (selected.length) {
    tray.querySelectorAll('li').forEach((row,i) => row.classList.toggle('over',deferred.has(selected[i])));
    $('#tray > p').hidden = deferred.size === 0;
    $('#tray .primary').disabled = deferred.size === selected.length;
  }
  $('#mobile-tray').replaceChildren(icon('layers'), 'Context tray',span('counter',String(selected.length)),
    span('', '~'+number(tokens)+' / '+number(budget)),icon('up'));
}

function paintTray() {
  const input = el('input', {type:'number',min:1,max:maxBudget,value:budget,required:'',
    'aria-label':'Token budget',title:'Edit token budget',inputmode:'numeric'});
  input.addEventListener('input', () => {
    if (input.validity.valid) {
      budget = input.valueAsNumber;
      paintBudget();
    }
  });
  input.addEventListener('change', () => {
    if (!input.validity.valid) {
      input.value = budget;
      notify('Enter a whole number between 1 and 1,000,000.');
    }
  });
  input.addEventListener('keydown',e => { if (e.key === 'Enter') input.blur(); });
  const empty = div('empty',
    div('empty-art',icon('layers',38)),
    heading('Your tray is empty'),
    p('Add skills with ',icon('plus',15),' or start with a curated mission.'),
    el('a',{href:'#missions', class:'text-link',click:() => { if (mobile.open) mobile.close(); }},
      'Explore missions',icon('right',15)));
  const total = span('counter',String(selected.length));
  const title = div('tray-title', icon('layers',20), el('h2',{},'Context tray'),total,
    selected.length > 0 && button('clear',() => {
      const old = selected.splice(0);
      paintTray();
      notify('Cleared tray');
      const undo = button('text-link',() => add(old),'Undo');
      notice.append(undo);
      tray.querySelector('input').focus();
    },'Clear'),single.matches && close(mobile));
  const meter = div('meter',
    div('budget',span('', 'Token budget'), div('',span('used'),' / ',input)),
    el('progress', {'aria-label':'Estimated tokens used'}),
    div('remaining'));
  const scrollTop = tray.querySelector('ol')?.scrollTop || 0;
  tray.replaceChildren(title,meter);
  if (selected.length) {
    const exportButton = button('primary full', exportRecipe,'Review export',icon('right'));
    const next = el('ol', {}, selected.map(selectedRow));
    tray.append(next);
    next.scrollTop = scrollTop;
    tray.append(p('Deferred skills stay out of the export. Raise the budget or move them earlier.'));
    tray.append(exportButton);
  } else tray.append(empty);
  tray.append(div('read-only',icon('security',15),'No execution or installation'));
  paintBudget();
  updateToggles();
}

async function exportRecipe() {
  const ids = [...selected];
  const body = div('pad',p('Building the export…'));
  show(panel,'Review export',body);
  try {
    const {markdown,...plan} = await api('plan',{ids,budget});
    const deferred = plan.deferred.map(s => s.title);
    const cli = command(ids,budget);
    if (!plan.skills.length || !markdown) throw new Error('No skills fit this budget.');
    body.replaceChildren(
      div('mini',count(plan.skills.length,'skill'),span('dot'),cost(plan.estimatedTokens)),
      el('ol',{},plan.skills.map(s => el('li',{},s.title))),
      ...(deferred.length ? [heading('Deferred by budget'),paragraphs(deferred)] : []),
      p('Markdown contains full entrypoints in tray order. Optional references stay in the pack. The JSON recipe records the release, skill IDs, order and budget.'),
      div('flow',
        button('primary',() => download('godskills.md','text/markdown',markdown),icon('save',16),'Markdown'),
        button('secondary',() => download('godskills.json','application/json',JSON.stringify({...plan, request:{ids,budget}},null,2)+'\n'),icon('save',16),'JSON recipe'),
        copy('Copy Markdown',markdown)),
      heading('Recreate from the product folder'),el('code',{},cli),copy('Copy command',cli),
      el('details',{class:'preview'},el('summary',{},'Preview Markdown'),el('pre',{},markdown)));
  } catch (error) { body.replaceChildren(p(error.message)); }
}

const notice = $('#notice');
function resizeTray() {
  if (mobile.open) mobile.close();
  (single.matches ? mobile : $('#sidebar')).append(tray);
  paintTray();
}
async function boot() {
  for (const el of document.querySelectorAll('[data-icon]')) el.prepend(icon(el.dataset.icon));
  catalog = await api('catalog');
  packages = (await api('library')).skills;
  byId = new Map(catalog.skills.map(skill => [skill.id,skill]));
  categories = unique(catalog.skills.map(skill => skill.category));
  sources = catalog.sources?.sources || [];
  sourceSkills = sources.flatMap(source => source.skills.map(s => ({...s,source})));
  linked = new Map();
  for (const skill of catalog.skills) for (const ref of skill.provenance || []) {
    if (!linked.has(ref.source)) linked.set(ref.source,[]);
    linked.get(ref.source).push(skill);
  }
  $('#sky').append(sky());
  $('#planner').addEventListener('click',planner);
  $('#guide').addEventListener('click',guide);
  $('#mobile-tray').addEventListener('click',() => mobile.showModal());
  for (const d of [mobile,panel,details]) d.addEventListener('click', e => {
    if (e.target !== d) return;
    const box = d.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) d.close();
  });
  query.addEventListener('input', paintResults);
  for (const a of document.querySelectorAll('.masthead a')) a.addEventListener('click', () => {
    if (a.hash === location.hash) route();
  });
  window.addEventListener('hashchange',route);
  single.addEventListener('change',resizeTray);
  compact.addEventListener('change',() => { searchHint(); if (view === 'atlas') paintResults(); });
  document.addEventListener('keydown', e => {
    if ($('dialog[open]') || e.isComposing) return;
    const slash = e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.matches('input,textarea,select');
    if (slash || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) {
      e.preventDefault();
      query.focus();
      query.select();
      window.scrollTo(0,0);
    }
  });
  route();
  resizeTray();
  $('main').hidden = false;
  $('#loading').remove();
}
boot().catch(error => {
  $('#loading').replaceChildren(p('Could not load Studio. Check that the local server is running.'),p(error.message),
    button('secondary',() => location.reload(),'Retry'));
});
