// Article layout approved by Morgan on 2026-11-29 from /preview/article-test/.
// Rules are in claude-memory agents/dsdd/DESIGN-PLAN.md, "Visual standard".
// The article words never change here: this only adds classes, ids and cards around them.
import fs from 'fs';
import path from 'path';

const strip = s => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const slugify = s => strip(s).toLowerCase().replace(/&[a-z]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const escAttr = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function loadQuickAnswers(root) {
  const dir = path.join(root, 'build', 'quick-answers');
  const out = {};
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()) Object.assign(out, JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  return out;
}

// "Main title (long tail)" -> ["Main title", "long tail"]
export function splitTitle(title) {
  const m = title.match(/^(.{12,}?)\s*\(([^()]{8,})\)\s*$/);
  return m ? [m[1].trim(), m[2].trim()] : [title, ''];
}

// Keep only bullets whose two parts are word for word in the article. Returns [bullets, rejected].
export function checkQuick(bullets, body) {
  const text = strip(body).replace(/&nbsp;/g, ' ');
  const ok = [], bad = [];
  for (const b of bullets || []) {
    if (Array.isArray(b) && b.length === 2 && b.every(part => typeof part === 'string' && part.length > 5 && text.includes(part.replace(/\s+/g, ' ').trim()) && !part.includes('—'))) ok.push(b);
    else bad.push(b);
  }
  return [ok.slice(0, 3), bad];
}

const HOLIDAY = /christmas|thanksgiving|halloween|holiday|daylight-saving/;
const TRAVEL = /road-trip|boarding|sitter|travel|back-to-school|summer|winter|cold|salt|coat/;
const PUPPY = /puppy|crate|first-30|3-3-3|introduce-two/;
export function offerHeadline(slug, tag) {
  if (HOLIDAY.test(slug)) return 'Going away for the holidays?';
  if (TRAVEL.test(slug)) return 'Going away soon?';
  if (PUPPY.test(slug) || tag === 'Puppies') return 'Leaving your new dog with someone?';
  if (tag === 'Training') return 'Someone else watching your dog?';
  return 'Who looks after your dog when you are away?';
}

// Adds ids, step, related, tick-list and vet classes. Returns { html, heads }.
export function dressBody(body) {
  const heads = [];
  const used = new Set();
  let html = body.replace(/<h2(\s[^>]*)?>([\s\S]*?)<\/h2>/g, (all, attrs = '', inner) => {
    let id = (attrs.match(/id="([^"]+)"/) || [])[1];
    if (!id) { id = slugify(inner) || 'section'; let n = 2; while (used.has(id)) id = slugify(inner) + '-' + n++; attrs = (attrs || '') + ` id="${id}"`; }
    used.add(id);
    const plain = strip(inner);
    const own = plain.match(/^\s*(\d+)[.)]\s+/);
    if (own && !/class=/.test(attrs)) attrs += ' class="at-own-num"';
    // In the contents list the badge is the number, so drop the written one when the two agree.
    heads.push({ id, text: own && Number(own[1]) === heads.length + 1 ? plain.slice(own[0].length) : plain });
    return `<h2${attrs}>${inner}</h2>`;
  });
  // one style of numbering per article: when the writer numbered the headings, no heading gets a
  // badge, so a closing "The bottom line" does not show a lone yellow 9 after eight written numbers.
  if (html.includes('class="at-own-num"')) html = html.replace(/<h2(?![^>]*\bclass=)([^>]*)>/g, '<h2$1 class="at-own-num">');
  html = html.replace(/<p><strong>(?!Related)/g, '<p class="at-step"><strong>');
  html = html.replace(/<p class="related">Related reading:\s*([\s\S]*?)(\.?)<\/p>/g, (all, link, dot) => `<p class="related"><span class="at-k">Related reading:</span> ${link}${dot ? '<span class="at-end">.</span>' : ''}</p>`);
  // A plain list right under a heading that says checklist, or after a "check each one off" line, becomes real tick boxes.
  html = html.replace(/(<h2[^>]*>[^<]*checklist[^<]*<\/h2>\s*(?:<p>[^<]*<\/p>\s*)?)<ul>([\s\S]*?)<\/ul>/gi, (all, lead, items) => {
    if (/<(ul|ol|a)\b/.test(items)) return all;
    const lis = [...items.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(m => m[1]);
    if (lis.length < 3) return all;
    return `${lead}<ul class="at-ticks">\n${lis.map(t => `<li><label><input type="checkbox"><span>${t}</span></label></li>`).join('\n')}\n</ul>`;
  });
  // The first paragraph under a "when to call the vet" heading becomes the caution box.
  html = html.replace(/(<h2[^>]*>[^<]*(?:call (?:the|your) vet|talk to a vet|need the vet)[^<]*<\/h2>\s*)<p>/gi, '$1<p class="at-vet">');
  return { html, heads };
}

// Split the dressed body for the mid-article offer: after section 1, never right above a checklist heading.
export function splitForOffer(html) {
  const starts = [...html.matchAll(/<h2[\s>]/g)].map(m => m.index);
  if (starts.length < 3) return [html, ''];
  for (let k = 1; k < starts.length; k++) {
    const next = html.slice(starts[k], html.indexOf('</h2>', starts[k]));
    if (!/checklist/i.test(next)) return [html.slice(0, starts[k]), html.slice(starts[k])];
  }
  return [html, ''];
}

const ICON_ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
const PAW = '<svg class="at-paw" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="19" r="7"/><circle cx="7" cy="11" r="3"/><circle cx="13" cy="6" r="3"/><circle cx="21" cy="7" r="3"/><circle cx="26" cy="13" r="3"/></svg>';
const COPY = 'Get the free Dog Travel and Sitter Checklist: what to pack, what to book, and what your sitter needs to know.';
export const CHECKLIST_IMG = '/images/checklist-sheet.png';

export function quickBox(bullets) {
  if (!bullets.length) return '';
  return `<section class="at-quick" aria-labelledby="quickAnswer">
      <h2 id="quickAnswer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 2.5 5 13.6h5.6L9.4 21.5 19 10h-5.9z"/></svg>Quick answer</h2>
      <ul>
        ${bullets.map(([lead, line]) => `<li><strong>${lead}</strong> ${line}</li>`).join('\n        ')}
      </ul>
    </section>`;
}

export function tocBox(heads) {
  if (heads.length < 3) return '';
  return `<details class="at-toc">
      <summary><svg class="at-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5"/></svg>On this page<span class="at-chev" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></span></summary>
      <ol>
        ${heads.map(h => `<li><a href="#${h.id}">${escAttr(h.text)}</a></li>`).join('\n        ')}
      </ol>
    </details>`;
}

export function offerMid(headline) {
  return `<aside class="at-offer at-offer-mid" aria-labelledby="offerMid">
      <h2 id="offerMid">${headline}</h2>
      <p class="at-offer-copy">${COPY}</p>
      <a class="at-offer-pic" href="/start/" tabindex="-1" aria-hidden="true"><img src="${CHECKLIST_IMG}" alt="" width="560" height="538" loading="lazy" decoding="async"></a>
      <p class="at-offer-btn"><a class="pill-btn orange" href="/start/">Get the free checklist${ICON_ARROW}</a></p>
    </aside>`;
}

export function offerEnd() {
  return `<section class="at-offer at-offer-end" aria-labelledby="offerEnd">${PAW}<h2 id="offerEnd">Leaving your dog with a sitter or at boarding?</h2><p>${COPY}</p><p class="at-offer-btn"><a class="pill-btn orange" href="/start/">Get the free checklist${ICON_ARROW}</a></p></section>`;
}

export const OFFER_JS = `<script>
(function(){
  var card=document.querySelector('.at-offer-mid');
  if(!card||!('IntersectionObserver' in window)||!window.matchMedia||!window.matchMedia('(prefers-reduced-motion: no-preference)').matches)return;
  card.classList.add('at-wait');
  var seen=new IntersectionObserver(function(entries){entries.forEach(function(entry){if(entry.isIntersecting){card.classList.remove('at-wait');seen.disconnect();}});},{threshold:.5});
  seen.observe(card);
})();
</script>`;

// Lifted from preview/article-test/index.html. Article rules are scoped under .at-art so no other page moves.
export const ARTICLE_CSS = `
/* --- article layout (approved 2026-11-29) --- */
:root{--ink:#1a1a1a;--text:#2a2a2a;--muted:#5f5f5f;--line:#e6e3d8;--tint:#fff7cc;--mark:#ffe45c;--press:.12s;}
.nav-right{display:none;align-items:center;gap:6px;}
.nav-logo{min-height:44px;}
.nav-start{position:relative;display:inline-flex;align-items:center;height:36px;padding:0 14px;background:var(--orange);color:var(--ink);border:2px solid var(--ink);border-radius:999px;box-shadow:2px 2px 0 var(--ink);font-weight:900;font-size:.8rem;white-space:nowrap;text-decoration:none;transition:transform var(--press),box-shadow var(--press);-webkit-tap-highlight-color:transparent;}
.nav-start::after{content:'';position:absolute;inset:-8px -5px;}
.nav-start:active{transform:translate(2px,2px);box-shadow:0 0 0 var(--ink);}
.nav-start:focus-visible{outline:3px solid var(--ink);outline-offset:3px;}
@media(max-width:768px){.nav-right{display:flex;}}
@media(max-width:359px){.nav-logo{font-size:.86rem;gap:6px;}.brand-mark{width:22px;height:22px;flex-basis:22px;}.nav-start{padding:0 9px;font-size:.72rem;}}

.at-crumbs{color:var(--muted);}
.at-crumbs a{position:relative;}
.at-crumbs a::after{content:'';position:absolute;inset:-14px -6px;}
@media(max-width:640px){
  .at-crumbs li:nth-child(3):not(:last-child){display:flex;}
  .at-crumbs li:last-child{display:none;}
}

.at-art{counter-reset:sec;}
@media(max-width:640px){.at-art{padding:0 16px 64px;}}
.at-art .hero-article{height:auto;aspect-ratio:2 / 1;margin-top:2px;border:var(--border);border-radius:14px;box-shadow:var(--shadow);background:#e9e4d6;}
.at-art .hero-article img{position:absolute;inset:0;object-position:center 30%;}
.at-art .hero-article .article-badge{top:10px;left:10px;box-shadow:2px 2px 0 var(--ink);}
@media(min-width:600px){.at-art .hero-article{aspect-ratio:16 / 9;margin-top:6px;}.at-art .hero-article img{object-position:center;}}

.at-head{padding:20px 0 0;border-bottom:0;margin-bottom:0;}
.at-head h1{font-size:clamp(1.85rem,8.6vw,2.6rem);line-height:1.02;margin-bottom:8px;text-wrap:balance;}
.at-sub{font-size:1rem;font-weight:800;line-height:1.35;color:#3d3d3d;margin-bottom:10px;text-wrap:pretty;}
.at-meta{gap:4px 8px;font-size:.8125rem;font-weight:700;color:var(--muted);}
.at-meta a{position:relative;color:var(--ink);}
.at-meta a::after{content:'';position:absolute;inset:-14px -6px;}

.at-quick{position:relative;margin-top:34px;padding:28px 16px 8px;background:var(--tint);border:var(--border);border-radius:var(--radius);box-shadow:var(--shadow);}
.at-quick h2{position:absolute;top:-18px;left:12px;display:inline-flex;align-items:center;gap:6px;height:34px;margin:0;padding:0 13px 0 9px;background:var(--yellow);border:var(--border);border-radius:9px;box-shadow:2px 2px 0 var(--ink);font-family:var(--font-display);font-weight:400;font-size:1.2rem;letter-spacing:1px;line-height:1;color:var(--ink);transform:rotate(-2deg);}
.at-quick h2 svg{width:16px;height:16px;fill:var(--ink);stroke:var(--ink);stroke-width:1.5;stroke-linejoin:round;}
.at-quick ul{list-style:none;margin:0;}
.at-quick li{position:relative;padding-left:31px;margin-bottom:11px;font-size:.94rem;line-height:1.45;font-weight:600;color:var(--text);}
.at-quick li::before{content:'';position:absolute;left:0;top:1px;width:21px;height:21px;border-radius:50%;background:var(--ink) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M5.5 12.5l4.3 4.3L18.5 7.6' fill='none' stroke='%23FFD600' stroke-width='3.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/13px no-repeat;}
.at-quick li strong{font-weight:900;color:var(--ink);}

.at-toc{margin-top:20px;background:#fff;border:2px solid var(--ink);border-radius:12px;}
.at-toc summary{display:flex;align-items:center;gap:10px;min-height:50px;padding:0 11px 0 14px;font-weight:900;font-size:.95rem;cursor:pointer;list-style:none;border-radius:10px;-webkit-tap-highlight-color:transparent;}
.at-toc summary::-webkit-details-marker{display:none;}
.at-toc summary:focus-visible{outline:3px solid var(--ink);outline-offset:3px;}
.at-toc summary:active{background:#f4f1e6;}
.at-ico{flex:0 0 18px;width:18px;height:18px;fill:none;stroke:var(--ink);stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round;}
.at-chev{flex:0 0 28px;display:grid;place-items:center;width:28px;height:28px;margin-left:auto;background:var(--yellow);border:2px solid var(--ink);border-radius:50%;transition:transform .2s;}
.at-chev svg{width:14px;height:14px;fill:none;stroke:var(--ink);stroke-width:3;stroke-linecap:round;stroke-linejoin:round;}
.at-toc[open] .at-chev{transform:rotate(180deg);}
.at-toc ol{list-style:none;counter-reset:toc;margin:0;padding:0 14px 4px;}
.at-toc li{counter-increment:toc;border-top:1.5px solid var(--line);}
.at-toc a{display:flex;align-items:center;gap:11px;min-height:50px;padding:8px 0;font-weight:800;font-size:.94rem;line-height:1.3;color:var(--ink);text-decoration:none;-webkit-tap-highlight-color:transparent;}
.at-toc a::before{content:counter(toc);flex:0 0 26px;display:grid;place-items:center;width:26px;height:26px;background:var(--yellow);border:2px solid var(--ink);border-radius:50%;font-family:var(--font-display);font-weight:400;font-size:.95rem;line-height:1;}
.at-toc a:active{color:#000;text-decoration:underline;text-decoration-color:var(--orange);text-decoration-thickness:2px;text-underline-offset:3px;}
.at-toc a:focus-visible{outline:3px solid var(--ink);outline-offset:-2px;border-radius:6px;}

.at-art .article-body{padding-top:24px;}
.at-art .at-offer+.article-body{padding-top:0;}
.at-art .article-body p{font-size:1.0625rem;line-height:1.7;margin-bottom:18px;font-weight:500;color:var(--text);}
.at-art .article-body .lead{font-size:1.14rem;line-height:1.55;font-weight:600;color:var(--ink);margin-bottom:20px;}
.at-art .article-body a{text-decoration:underline;text-decoration-color:var(--orange);text-decoration-thickness:2px;text-underline-offset:3px;}
.at-art .article-body h2:not(#sources-title){counter-increment:sec;display:grid;grid-template-columns:34px 1fr;column-gap:11px;align-items:start;margin:36px 0 14px;padding-top:28px;border-top:2px solid var(--line);font-size:1.4rem;line-height:1.22;letter-spacing:-.01em;text-wrap:balance;}
.at-art .article-body h2[id]{scroll-margin-top:66px;}
.at-art .article-body h2:not(#sources-title)::before{content:counter(sec);display:grid;place-items:center;width:34px;height:34px;margin-top:-3px;background:var(--yellow);border:var(--border);border-radius:50%;box-shadow:2px 2px 0 var(--ink);font-family:var(--font-display);font-weight:400;font-size:1.2rem;letter-spacing:0;line-height:1;}
.at-art .article-body .search-intent-section h2:not(#sources-title),.at-art .article-body .article-next h2:not(#sources-title){display:block;margin-top:0;padding-top:0;border-top:0;counter-increment:none;}
.at-art .article-body .search-intent-section h2:not(#sources-title)::before,.at-art .article-body .article-next h2:not(#sources-title)::before{content:none;}
.at-art .article-body h2.at-own-num:not(#sources-title){display:block;}
.at-art .article-body h2.at-own-num:not(#sources-title)::before{content:none;}
.at-art .article-body p.at-step>strong:first-child{font-weight:900;color:var(--ink);background:linear-gradient(transparent 60%,var(--mark) 60%,var(--mark) 93%,transparent 93%);-webkit-box-decoration-break:clone;box-decoration-break:clone;}
.at-art .article-body p.at-step>strong:first-child::after{content:'\\A';white-space:pre;}
.at-art .article-body p.related{position:relative;display:flex;flex-direction:column;justify-content:center;min-height:52px;margin:2px 0 22px;padding:10px 44px 11px 18px;background:#fff;border-radius:10px;box-shadow:inset 5px 0 0 var(--orange),0 0 0 1.5px var(--line);font-size:.95rem;line-height:1.35;color:var(--ink);}
.at-art .article-body p.related .at-k{display:block;margin-bottom:2px;font-size:.7rem;font-weight:900;letter-spacing:.09em;text-transform:uppercase;color:var(--muted);}
.at-art .article-body p.related a{font-weight:800;-webkit-tap-highlight-color:transparent;}
.at-art .article-body p.related a::after{content:'';position:absolute;inset:0;border-radius:10px;}
.at-art .article-body p.related a:focus-visible{outline:none;}
.at-art .article-body p.related a:focus-visible::after{outline:3px solid var(--ink);outline-offset:2px;}
.at-art .article-body p.related::after{content:'';position:absolute;right:14px;top:50%;width:18px;height:18px;margin-top:-9px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M4 12h15M13 6l6 6-6 6' fill='none' stroke='%231a1a1a' stroke-width='2.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/contain no-repeat;}
.at-end{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;}
.at-ticks{list-style:none;margin:4px 0 24px;padding:2px 14px;background:#fff;border:2px solid var(--ink);border-radius:12px;}
.at-ticks li{border-top:1.5px solid var(--line);}
.at-ticks li:first-child{border-top:0;}
.at-ticks label{display:flex;align-items:center;gap:12px;min-height:48px;padding:8px 0;font-size:1rem;line-height:1.35;font-weight:700;color:var(--ink);cursor:pointer;-webkit-tap-highlight-color:transparent;}
.at-ticks input{-webkit-appearance:none;appearance:none;flex:0 0 24px;width:24px;height:24px;margin:0;background:#fff;border:var(--border);border-radius:7px;cursor:pointer;}
.at-ticks input:checked{background:var(--yellow) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M5 12.5l4.5 4.5L19 7.5' fill='none' stroke='%231a1a1a' stroke-width='3.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/16px no-repeat;animation:at-pop .22s ease-out;}
.at-ticks input:checked+span{color:var(--muted);text-decoration:line-through;text-decoration-thickness:2px;}
.at-ticks input:focus-visible{outline:3px solid var(--ink);outline-offset:2px;}
@keyframes at-pop{0%{transform:scale(.8);}60%{transform:scale(1.16);}100%{transform:scale(1);}}
.at-art .article-body p.at-vet{position:relative;padding:14px 14px 14px 52px;background:#fff0ee;border:2px solid var(--ink);border-radius:12px;font-size:1rem;line-height:1.6;font-weight:600;color:var(--ink);}
.at-art .article-body p.at-vet::before{content:'';position:absolute;left:12px;top:15px;width:28px;height:28px;border:2px solid var(--ink);border-radius:50%;background:var(--red) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 5.5v13M5.5 12h13' fill='none' stroke='%23fff' stroke-width='4' stroke-linecap='round'/%3E%3C/svg%3E") center/15px no-repeat;}

.at-offer{position:relative;margin:34px 0 4px;padding:20px 16px 22px;border:var(--border);border-radius:var(--radius);box-shadow:var(--shadow);}
.at-offer h2{margin:0;font-family:var(--font-display);font-weight:400;font-size:1.75rem;line-height:1.04;letter-spacing:1px;text-wrap:balance;}
.at-offer p{margin:0;font-size:.95rem;line-height:1.45;font-weight:700;}
.at-offer .pill-btn{display:flex;width:100%;min-height:52px;gap:8px;padding:0 22px;background:var(--orange);color:var(--ink);font-size:1rem;font-weight:900;box-shadow:var(--shadow);transition:transform var(--press),box-shadow var(--press);-webkit-tap-highlight-color:transparent;}
.at-offer .pill-btn svg{flex:0 0 18px;width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2.8;stroke-linecap:round;stroke-linejoin:round;transition:transform .15s;}
.at-offer .pill-btn:hover{transform:none;box-shadow:var(--shadow);}
.at-offer .pill-btn:active{transform:translate(3px,3px);box-shadow:1px 1px 0 var(--ink);}
.at-offer .pill-btn:active svg{transform:translateX(3px);}
.at-offer .pill-btn:focus-visible{outline:3px solid var(--ink);outline-offset:3px;}
@media(hover:hover){
  .at-offer .pill-btn:hover{transform:translate(-2px,-2px);box-shadow:var(--shadow-hover);}
  .at-offer .pill-btn:hover svg{transform:translateX(3px);}
  .at-offer .pill-btn:active{transform:translate(3px,3px);box-shadow:1px 1px 0 var(--ink);}
}
.at-offer-mid{display:grid;grid-template-columns:minmax(0,1fr) 132px;grid-template-areas:"head head" "copy pic" "btn btn";column-gap:16px;row-gap:12px;align-items:center;background:var(--yellow);color:var(--ink);}
.at-offer-mid h2{grid-area:head;}
.at-offer-mid .at-offer-copy{grid-area:copy;}
.at-offer-mid .at-offer-btn{grid-area:btn;margin-top:6px;}
.at-offer-pic{grid-area:pic;display:block;background:#fff;border:var(--border);border-radius:8px;box-shadow:3px 3px 0 var(--ink);overflow:hidden;transform:rotate(3deg);transition:transform .6s cubic-bezier(.3,1.5,.5,1);}
.at-offer-pic img{display:block;width:100%;height:auto;}
.at-wait .at-offer-pic{transform:rotate(-5deg) translateY(8px);}
.at-offer-end{margin-top:40px;padding:22px 18px 24px;background:var(--ink);color:#fff;box-shadow:4px 4px 0 var(--orange);overflow:hidden;}
.at-offer-end h2{position:relative;color:var(--yellow);}
.at-offer-end p{position:relative;margin-top:8px;font-weight:600;color:#fff;}
.at-offer-end p.at-offer-btn{margin-top:18px;}
.at-offer-end .pill-btn,.at-offer-end .pill-btn:hover{box-shadow:4px 4px 0 var(--yellow);}
.at-offer-end .pill-btn:active{box-shadow:1px 1px 0 var(--yellow);}
.at-offer-end .pill-btn:focus-visible{outline-color:#fff;}
@media(hover:hover){.at-offer-end .pill-btn:hover{box-shadow:6px 6px 0 var(--yellow);}.at-offer-end .pill-btn:active{box-shadow:1px 1px 0 var(--yellow);}}
.at-paw{position:absolute;right:-20px;top:-26px;width:104px;height:104px;fill:#282828;transform:rotate(18deg);pointer-events:none;}
@media(min-width:600px){
  .at-offer{padding:24px;}
  .at-offer .pill-btn{display:inline-flex;width:auto;}
  .at-offer-mid{grid-template-columns:minmax(0,1fr) 190px;grid-template-areas:"head pic" "copy pic" "btn pic";column-gap:28px;}
  .at-offer-mid h2{align-self:end;}
  .at-offer-mid .at-offer-btn{align-self:start;}
}

.at-back{margin:30px 0 0;}
.at-back .article-back{display:inline-flex;align-items:center;min-height:44px;margin:0;-webkit-tap-highlight-color:transparent;transition:transform var(--press),box-shadow var(--press);}
.at-back .article-back:active{transform:translate(2px,2px);box-shadow:0 0 0 var(--ink);}
.at-back .article-back:focus-visible{outline:3px solid var(--ink);outline-offset:3px;}
.at-art .article-related{margin-top:36px;}
.at-art .related-h{font-size:1.7rem;margin-bottom:14px;}
.at-art .article-related .blog-card .card-meta{color:var(--muted);}
.at-art .article-related .blog-card .read-more{color:var(--ink);text-decoration:underline;text-decoration-color:var(--orange);text-decoration-thickness:2px;text-underline-offset:3px;}
@media(max-width:640px){
  .at-art .article-related .grid-3{gap:14px;}
  .at-art .article-related .blog-card{display:grid;grid-template-columns:104px minmax(0,1fr);min-height:104px;}
  .at-art .article-related .blog-card .card-img{height:auto;min-height:100%;border-bottom:0;border-right:var(--border);}
  .at-art .article-related .blog-card .card-img .badge{display:none;}
  .at-art .article-related .blog-card .card-body{display:flex;flex-direction:column;justify-content:center;padding:10px 12px 11px;}
  .at-art .article-related .blog-card .card-meta{justify-content:flex-start;gap:6px;margin-bottom:4px;font-size:.72rem;}
  .at-art .article-related .blog-card h3{margin:0;font-size:.98rem;line-height:1.28;}
  .at-art .article-related .blog-card .card-excerpt,.at-art .article-related .blog-card .read-more{display:none;}
}
@media(prefers-reduced-motion:reduce){
  html{scroll-behavior:auto;}
  .nav-start,.at-chev,.at-offer .pill-btn,.at-offer .pill-btn svg,.at-offer-pic,.at-back .article-back{transition:none;}
  .at-ticks input:checked{animation:none;}
}
`;
