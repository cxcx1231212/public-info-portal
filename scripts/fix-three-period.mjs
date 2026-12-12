import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { selectThreePeriodGroups } from '../assets/three-period-v1.js';

const hash = value => createHash('sha256').update(value).digest('hex');
const marker = '/* three-period-hk-daily-v1 */';
const filename = 'backend-sync.js';
let backend = await readFile(filename, 'utf8');
if (!backend.includes(marker)) {
  if (hash(backend) !== 'fc5c9954e651c124dfbc7e91f852bbd7d17cfa5459261aabc26fadf49201731c') throw new Error('Unexpected three-period backend baseline');
  const replace = (before, after) => {
    if (backend.split(before).length !== 2) throw new Error('Three-period patch anchor mismatch');
    backend = backend.replace(before, after);
  };
  replace("  const state={content:new Map(),ready:false};", `  ${marker}\n  const selectThreePeriodGroups=${selectThreePeriodGroups.toString()};\n  const state={content:new Map(),ready:false};`);
  replace('  function hydrate(records,masters){', '  function hydrate(records,masters){\n    records=selectThreePeriodGroups(records||[],currentLotteryType());');
  replace("    const rules=await import('/assets/draw-results-v1.js');", `    const rules=await import('/assets/draw-results-v1.js');
    if(type!==5){
      if(!latest){
        try{
          const response=await fetch('/api/public/lottery-latest?lotteryType='+type,{cache:'no-store'});
          if(response.ok)latest=(await response.json()).data;
        }catch{}
      }
      if(token!==homeDrawToken||type!==currentLotteryType())return;
      const section=document.querySelector('[data-section-key="threeperiod"]');
      const before=state.content.get('threeperiod')||[];
      const filtered=selectThreePeriodGroups(before,type,latest);
      state.content.set('threeperiod',filtered);
      if(section){
        const prior=section.querySelector('.record-history-btn.active')?.dataset.page;
        let selected=latestButton(section,'threeperiod');
        const retained=[...section.querySelectorAll('.record-history-btn')].find(button=>button.dataset.page===prior);
        if(retained){selected?.classList.remove('active');retained.classList.add('active');selected=retained;}
        if(filtered.length)renderSection(section,selected);
        else section.querySelector('.feature-list').textContent='暂无三期资料';
      }
      // Reconcile this board first: unrelated columns can require a full year's history.
      const periods=rules.wantedContentPeriods(filtered);
      try{
        const draws=await rules.loadSameOriginDraws(type,periods,latest,()=>token===homeDrawToken&&type===currentLotteryType());
        if(token!==homeDrawToken||type!==currentLotteryType())return;
        state.content.set('threeperiod',filtered.map(row=>rules.reconcileContentRow(row,draws)));
        if(section&&filtered.length)renderSection(section,section.querySelector('.active'));
      }catch{}
    }`);
  await writeFile(filename, backend);
}

let site = await readFile('site-sync.js', 'utf8');
if (!site.includes(marker)) {
  if (hash(site) !== 'fc12768b4d164c66d0d4220d6031d58e896d9c2630d7a8d99d0f13c0a7ab9103') throw new Error('Unexpected three-period navigation baseline');
  const anchor = "document.querySelectorAll('[data-section-key]:not([data-section-key=\"five\"])').forEach(section=>{";
  if (site.split(anchor).length !== 2) throw new Error('Three-period navigation anchor mismatch');
  site = site.replace(anchor, anchor + `\n      ${marker}\n      if(section.dataset.sectionKey==='threeperiod'&&currentType()!==5)return;`);
  await writeFile('site-sync.js', site);
}

// A content fingerprint avoids the existing long-lived CDN browser script cache.
const asset = 'backend-sync-three-period-' + hash(backend).slice(0, 16) + '.js';
await writeFile(asset, backend);
let html = await readFile('index.html', 'utf8');
html = html.replace(/src="(?:backend-sync\.js\?v=\d+|backend-sync-three-period-[a-f0-9]{16}\.js)"/, 'src="'+asset+'"');
await writeFile('index.html', html);

// Preserve the homepage initial-data injection after renaming the browser asset.
let worker = await readFile('src/index.js', 'utf8');
const pattern = '/<script src="backend-sync\\.js\\?v=[^"]+"><\\/script>/';
const updated = '/<script src="(?:backend-sync\\.js\\?v=[^"]+|backend-sync-three-period-[a-f0-9]{16}\\.js)"><\\/script>/';
if (worker.includes(pattern)) worker=worker.replace(pattern,updated);
else if (!worker.includes(updated)) throw new Error('Homepage initial-data anchor mismatch');
await writeFile('src/index.js', worker);
