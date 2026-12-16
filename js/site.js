// Shared behaviour for all three pages. Every page reads its content from data/site.json.
(() => {
'use strict';
window.__mm = 1;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = n => Number(n).toLocaleString('en-US');
// Short form for big numbers. Anything under 10,000 is shown exactly (1,000 reads better than 1K).
const kShort = n => n >= 1e6 ? (Math.floor(n / 1e5) / 10) + 'M' : n >= 1e5 ? Math.floor(n / 1000) + 'K' : n >= 1000 ? (Math.floor(n / 100) / 10) + 'K' : String(n);
const k = n => n < 1e4 ? fmt(n) : kShort(n);
const dt = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const day = s => dt(s).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'});
const month = s => dt(s).toLocaleDateString('en-US', {month: 'long', year: 'numeric'});
const ext = 'target="_blank" rel="noopener"';
const inClaude = /claude|anthropic/.test(location.hostname) || /[?&]preview=1/.test(location.search);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {get(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }, set(key, v) { try { localStorage.setItem(key, v); } catch (e) {} }};
const icon = id => `<span class="ic" style="-webkit-mask-image:url(img/icons/${esc(id)}.svg);mask-image:url(img/icons/${esc(id)}.svg)"></span>`;
// Opens a link the way a tapped link would, which works in more places than window.open.
const openTab = url => { const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove(); };
const chev = '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

// "New" marks anything published since this visitor was last here (or in the past week on a first visit).
const seen = +store.get('mm_seen') || 0;
const isNew = s => { const end = dt(s).getTime() + 864e5; return seen ? end > seen : Date.now() - end < 7 * 864e5; };
const newTag = s => isNew(s) ? '<span class="new">New</span>' : '';
setTimeout(() => store.set('mm_seen', Date.now()), 5000);

function countUp(el, to, f) {
  if (reduce) { el.textContent = f(to); return; }
  const t0 = performance.now(), dur = 1200;
  const step = t => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = f(Math.round(to * e)); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
// Thumbnails: a local copy if the site has one, otherwise YouTube's full-size image, otherwise its smaller one.
// YouTube answers a missing full-size image with a tiny placeholder, so the size is checked after it loads.
function thumb(img, id) {
  const yt = name => 'https://i.ytimg.com/vi/' + id + '/' + name + '.jpg';
  const small = () => { img.onerror = img.onload = null; img.src = yt('hqdefault'); };
  img.onerror = () => { img.onerror = small; img.onload = () => { if (img.naturalWidth < 400) small(); else img.onload = null; }; img.src = yt('maxresdefault'); };
  img.src = 'img/thumbs/' + id + '.webp';
}

function nav() {
  const n = $('.nav'); if (!n) return;
  const on = () => n.classList.toggle('scrolled', scrollY > 8); on(); addEventListener('scroll', on, {passive: true});
  const m = $('#menu'), b = $('#menuBtn');
  if (m && b) {
    const set = o => { m.classList.toggle('open', o); b.setAttribute('aria-expanded', o); document.documentElement.classList.toggle('lock', o); if (o) { const c = $('#menuClose'); c && c.focus(); } else b.focus(); };
    b.onclick = () => set(true);
    const c = $('#menuClose'); if (c) c.onclick = () => set(false);
    $$('a', m).forEach(a => a.addEventListener('click', () => { m.classList.remove('open'); document.documentElement.classList.remove('lock'); b.setAttribute('aria-expanded', false); }));
    addEventListener('keydown', e => { if (e.key === 'Escape' && m.classList.contains('open')) set(false); });
  }
  const links = $$('.nav-links a[href^="#"]');
  if (links.length && 'IntersectionObserver' in window) {
    const map = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { links.forEach(a => a.removeAttribute('aria-current')); const a = map.get(e.target.id); if (a) a.setAttribute('aria-current', 'true'); } }), {rootMargin: '-45% 0px -50% 0px'});
    map.forEach((a, id) => { const el = document.getElementById(id); if (el) io.observe(el); });
  }
}

function reveal() {
  const els = $$('.rv');
  // A count-up keeps one number style from start to finish: exact digits for totals under 10,000, short form (12.6K) above.
  const show = e => { e.classList.add('in'); $$('[data-n]', e).concat(e.matches('[data-n]') ? [e] : []).forEach(b => { if (b._done) return; b._done = 1; countUp(b, +b.dataset.n, b.dataset.f === 'plus' ? v => Math.floor(v / 1000) + 'K+' : b.dataset.f === 'k' ? (+b.dataset.n < 1e4 ? fmt : kShort) : fmt); }); };
  if (reduce || !('IntersectionObserver' in window)) { els.forEach(show); return; }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } }), {rootMargin: '0px 0px -6% 0px', threshold: .04});
  els.forEach(e => io.observe(e));
  setTimeout(() => els.forEach(e => { if (!e.classList.contains('in') && e.getBoundingClientRect().top < innerHeight) show(e); }), 1500);
}

function marquee() {
  if (reduce) return;
  $$('.marq ul').forEach(ul => $$('li', ul).forEach(li => { const c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); ul.appendChild(c); }));
}

function subscribe(url) {
  const send = (inp, note) => {
    const v = inp.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { if (note) note.textContent = 'Enter a valid email address.'; inp.focus(); return false; }
    const to = url + 'subscribe?email=' + encodeURIComponent(v);
    openTab(to);
    if (note) { note.textContent = 'Almost done. Confirm in the Substack tab that just opened. '; const a = document.createElement('a'); a.href = to; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Didn\u2019t open? Tap here.'; note.appendChild(a); }
    return true;
  };
  $$('[data-sub]').forEach(f => { const inp = $('input', f), note = $('.subn', f.parentElement); $('button', f).onclick = () => send(inp, note); inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); send(inp, note); } }; });
  return send;
}

function sticky(send) {
  const s = $('#sticky'); if (!s) return;
  let gone = false; try { gone = sessionStorage.getItem('mm_bar') === 'x'; } catch (e) {}
  const zones = $$('[data-quiet]'); let inZone = 0;
  const upd = () => s.classList.toggle('show', !gone && scrollY > 420 && inZone === 0);
  if ('IntersectionObserver' in window) { const io = new IntersectionObserver(es => { es.forEach(e => { e.target._v = e.isIntersecting; }); inZone = zones.filter(z => z._v).length; upd(); }); zones.forEach(z => io.observe(z)); }
  addEventListener('scroll', upd, {passive: true});
  const dismiss = () => { gone = true; try { sessionStorage.setItem('mm_bar', 'x'); } catch (e) {} upd(); };
  const x = $('.x', s); if (x) x.onclick = dismiss;
  const inp = $('input', s), btn = $('button.btn', s);
  if (inp && btn && send) {
    btn.onclick = () => { if (!s.classList.contains('open')) { s.classList.add('open'); inp.focus(); return; } if (send(inp, null)) { s.classList.remove('open'); inp.value = ''; dismiss(); } else inp.placeholder = 'Enter a valid email'; };
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); btn.click(); } };
  }
}

function mail(d) {
  const a = $('#mail'); if (!a) return;
  a.textContent = d.email; a.href = $('#mailBtn').href = 'mailto:' + d.email;
  $('#copy').onclick = () => {
    const done = () => { $('#copied').textContent = 'Copied to clipboard.'; }, fail = () => { const r = document.createRange(); r.selectNodeContents(a); const s = getSelection(); s.removeAllRanges(); s.addRange(r); $('#copied').textContent = 'Selected. Copy it from above.'; };
    try { navigator.clipboard.writeText(d.email).then(done, fail); } catch (e) { fail(); }
  };
}

const pages = {
  home(d) {
    const total = d.socials.reduce((a, s) => a + s.count, 0);
    $('#ledeTotal').textContent = fmt(Math.floor(total / 1000) * 1000);
    const label = s => s.id === 'substack' ? 'Newsletter subscribers' : s.name + ' ' + s.unit;
    const main = ['linkedin', 'youtube', 'substack', 'instagram'].map(id => d.socials.find(s => s.id === id)).filter(Boolean);
    const tag = s => s.tag ? `<small class="new">${esc(s.tag)}</small>` : '';   // e.g. "New platform", set per platform in site.json
    $('#stats').innerHTML = `<div class="stat"><b data-n="${total}" data-f="plus">0</b><span>people follow my work</span></div>` + main.map(s => `<a class="stat" href="${esc(s.url)}" ${ext}><b data-n="${s.count}" data-f="k">0</b><span>${icon(s.id)}${esc(label(s))}</span>${tag(s)}</a>`).join('');
    $('#logos').innerHTML = d.brands.map(b => `<li><img src="${esc(b.img)}" alt="${esc(b.name)}" style="--h:${+b.h}"></li>`).join('');

    const vids = d.youtube.videos, v = vids[0];
    $('#vtitle').textContent = v.title; $('#vlink').href = 'https://www.youtube.com/watch?v=' + v.id; $('#vnew').innerHTML = newTag(v.published);
    thumb($('#vthumb'), v.id);
    $('#screen').onclick = () => {
      if (inClaude) { openTab('https://www.youtube.com/watch?v=' + v.id); return; }
      const f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/videoseries?list=' + encodeURIComponent(d.youtube.longformPlaylist) + '&autoplay=1&rel=0';
      f.title = 'Latest video from Matt Mike'; f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'; f.allowFullscreen = true;
      $('#screen').replaceChildren(f);
    };
    $('#more').innerHTML = vids.slice(1, 4).map(x => `<a class="card mv" href="https://www.youtube.com/watch?v=${esc(x.id)}" ${ext}><img data-id="${esc(x.id)}" alt="" loading="lazy"><div><b>${esc(x.title)}</b><span class="meta"><span class="mono">${day(x.published)}</span>${newTag(x.published)}</span></div></a>`).join('');
    $$('#more img').forEach(i => thumb(i, i.dataset.id));

    const posts = (d.newsletter && d.newsletter.posts) || [];
    const recent = posts.filter(p => Date.now() - dt(p.date).getTime() < 120 * 864e5).slice(0, 3);
    $('#posts').innerHTML = (recent.length ? recent : posts.slice(0, 1)).map(p => `<li><a href="${esc(p.url)}" ${ext}><span class="meta"><span class="mono">${day(p.date)}</span>${newTag(p.date)}</span><b>${esc(p.title)}</b>${p.sub ? `<span class="sub">${esc(p.sub)}</span>` : ''}</a></li>`).join('');

    $('#igrid').innerHTML = d.work.map(w => `<a class="card post" href="${esc(w.url)}" ${ext}><img src="${esc(w.img)}" alt="${esc(w.alt || '')}" loading="lazy"><div><b>${Math.round(w.impressions / 1000)}K<small>impressions</small></b><span>${esc(w.type)}</span></div></a>`).join('');
    $('#learnGrid').innerHTML = d.learn.map((l, i) => `<div class="learn-col"${l.anchor ? ` id="${esc(l.anchor)}"` : ''}><h3>${esc(l.cat || l.tag)}</h3><article class="card lc"><img src="${esc(l.img)}" alt="" loading="lazy"><div class="in"><h4>${esc(l.title)}</h4><p>${esc(l.blurb)}</p><ul class="chips">${l.meta.map(m => `<li class="chip">${esc(m)}</li>`).join('')}</ul>${i === 0 && d.comingSoon ? `<p class="next"><span class="mono">Coming soon</span><b>${esc(d.comingSoon.title)}</b></p>` : ''}<a class="btn" href="${esc(l.url)}" ${ext}>${esc(l.cta)}</a></div></article></div>`).join('');
  },

  brands(d) {
    const total = d.socials.reduce((a, s) => a + s.count, 0);
    $('#total').dataset.n = total;
    $('#liImp').textContent = k(d.reach.linkedinImpressionsYear); $('#liImpL').textContent = 'LinkedIn impressions in ' + d.reach.linkedinYear;
    $('#ytViews').textContent = k(d.reach.youtubeViews);
    const sub = d.socials.find(s => s.id === 'substack'); if (sub) $('#news').textContent = k(sub.count);
    const ig = d.socials.find(s => s.id === 'instagram');
    if (ig) { $('#igF').textContent = k(ig.count); if (ig.tag) { $('#igTag').textContent = ig.tag; $('#igTag').hidden = false; } } else $('#igCell').hidden = true;
    $('#tiles').innerHTML = d.partners.map(b => `<div class="tile"><img src="${esc(b.img)}" alt="${esc(b.name)}" style="--h:${+b.h}" loading="lazy"></div>`).join('') + '<div class="tile">and many more</div>';
    if (d.repeat) { const r = d.repeat; $('#repeat').hidden = false; $('#repeat').innerHTML = `<div class="who"><span class="mono">Long-term partner</span><img src="${esc(r.logo)}" alt="${esc(r.brand)}"></div><div class="rn"><b>${+r.count}</b><span class="mono">${esc(r.unit)} since ${esc(r.since.split(' ').pop())}</span></div><p>${esc(r.brand)} has sponsored ${+r.count} of my YouTube videos since ${esc(r.since)}. ${esc(r.also)}</p>`; }
    $('#cases').innerHTML = d.cases.map(c => `<a class="card case" href="${esc(c.url)}" ${ext}><img src="${esc(c.img)}" alt="" loading="lazy"><div class="in"><span class="mono">${esc(c.format)}</span><h3>${esc(c.brand)}</h3><p>${esc(c.title)}</p><div class="num"><b>${k(c.count)}</b><span class="mono">${esc(c.metric)}</span></div></div></a>`).join('');
    $('#liCases').innerHTML = (d.linkedinCases || []).map(c => `<a class="card case sq" href="${esc(c.url)}" ${ext}><img src="${esc(c.img)}" alt="" loading="lazy"><div class="in"><span class="mono">${esc(c.format)}</span><h3>${esc(c.brand)}</h3><p>${esc(c.title)}</p><span class="go">View post</span></div></a>`).join('');
    $('#asof').textContent = 'Views as of ' + month(d.reach.asOf) + '.';
    if (d.audience) {
      const a = d.audience, li = a.linkedin, yt = a.youtube;
      const bars = rows => { const mx = Math.max(...rows.map(r => r[1])); return `<div class="bars">${rows.map(r => `<div class="bar"><span>${esc(r[0])}</span><i style="--p:${Math.round(r[1] / mx * 100)}%"></i><b>${+r[1]}%</b></div>`).join('')}</div>`; };
      const chips = xs => `<ul class="chips">${xs.map(x => `<li class="chip">${esc(x)}</li>`).join('')}</ul>`;
      const cnt = id => { const s = d.socials.find(s => s.id === id); return s ? k(s.count) + ' ' + s.unit : ''; };
      $('#acols').innerHTML = `<div class="rv"><div class="ah"><h3>${icon('linkedin')}LinkedIn</h3><span class="mono">${esc(cnt('linkedin'))}</span></div>
        <div class="grp"><span class="mono">Seniority</span>${bars(li.seniority)}</div>
        <p class="fact"><b>${+li.bigCompany}%</b> work at companies with more than 1,000 employees.</p>
        <div class="grp"><span class="mono">Top job titles</span>${chips(li.titles)}</div>
        <div class="grp"><span class="mono">Top industries</span>${chips(li.industries)}</div></div>
      <div class="rv"><div class="ah"><h3>${icon('youtube')}YouTube</h3><span class="mono">${esc(cnt('youtube'))}</span></div>
        <div class="grp"><span class="mono">Viewer age</span>${bars(yt.age)}</div>
        <p class="fact"><b>${+yt.core}%</b> of viewers are 25 to 44.</p>
        <p class="fact"><b>${+yt.men}%</b> men, <b>${+yt.women}%</b> women.</p>
        <div class="grp"><span class="mono">Top countries</span>${chips(yt.countries)}</div>
        <p class="fact"><b>${k(yt.views)}</b> views and <b>${k(yt.hours)}</b> hours watched in ${esc(yt.period)}.</p></div>`;
      $('#audAsOf').textContent = 'LinkedIn follower data and ' + yt.period + ' YouTube viewer data, as of ' + month(a.asOf) + '.';
    }
  },

  resources(d) {
    const r = d.resources, dc = r.datacamp, jr = r.jobright;
    $('#disc').textContent = r.disclosure;
    $('#dcLogo').src = dc.logo; $('#dcBlurb').textContent = dc.blurb;
    $('#rgrid').innerHTML = dc.groups.map(g => `<div class="rg"><h3>${esc(g.title)}</h3><ul>${g.links.map(l => `<li><a href="${esc(l[1])}" target="_blank" rel="sponsored noopener">${esc(l[0])}${chev}</a></li>`).join('')}</ul></div>`).join('');
    $('#jrLogo').src = jr.logo; $('#jrBlurb').textContent = jr.blurb;
    $('#jrBtn').href = jr.url; $('#jrBtn').textContent = jr.cta;
    $('#jrVid').href = jr.video; $('#jrVid').textContent = jr.videoCta;
  }
};

function start(d) {
  const page = document.body.dataset.page;
  if (pages[page]) pages[page](d);
  const fs = $('#footSocial'); if (fs) fs.innerHTML = d.socials.map(s => `<li><a href="${esc(s.url)}" ${ext}>${icon(s.id)}<span>${esc(s.name)}</span></a></li>`).join('');
  mail(d);
  const sub = d.socials.find(s => s.id === 'substack');
  const send = sub ? subscribe(sub.url) : null;
  sticky(send); marquee(); reveal();
}

document.addEventListener('DOMContentLoaded', () => {
  const y = $('#yr'); if (y) y.textContent = new Date().getFullYear();
  nav();
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('ready')));
  fetch('data/site.json', {cache: 'no-cache'}).then(r => r.json()).then(start).catch(e => { console.error(e); document.documentElement.classList.remove('js'); });
});
})();
