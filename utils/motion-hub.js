const fs = require('fs');
const path = require('path');

const SKILLS_ROOT = 'C:/Users/gpprz/.gemini/config/skills';
const CREADORES_DATA = 'C:/Users/gpprz/.gemini/antigravity/scratch/motion-studio/data/creadores-ia-gratis.json';
const MOTION_HUB_EXPORT = 'C:/Users/gpprz/.gemini/antigravity/scratch/motion-studio/public/hub-data.json';

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(SKILLS_ROOT, rel), 'utf8'));
}

function getMotionHubStats() {
  if (fs.existsSync(MOTION_HUB_EXPORT)) {
    const exported = JSON.parse(fs.readFileSync(MOTION_HUB_EXPORT, 'utf8'));
    if (exported && exported.stats) return exported.stats;
  }
  const codearia = readJson('codearia-animations/catalog.json');
  const awesome = readJson('awesome-video-prompts/data.json').entries || [];
  const motif = (readJson('motif-createmotion/explore-page-1.json').catalog || {}).entries || [];
  const scenes = readJson('scenes-library/lib.json');
  const mgTxt = fs.readFileSync(path.join(SKILLS_ROOT, 'motion-graphics-org/prompts_extract.txt'), 'utf8');
  const mgCount = (mgTxt.match(/^@/gm) || []).length;
  const creadores = fs.existsSync(CREADORES_DATA)
    ? (JSON.parse(fs.readFileSync(CREADORES_DATA, 'utf8')).resources || [])
    : [];

  return {
    codearia: codearia.length,
    awesome: awesome.length,
    motif: motif.length,
    'motion-graphics': mgCount,
    scenes: scenes.length,
    'creadores-ia': creadores.length,
  };
}

function searchMotionHub(query = '', source = 'all', limit = 15) {
  const q = query.trim().toLowerCase();
  const pools = {};

  if (source === 'all' || source === 'codearia') {
    pools.codearia = readJson('codearia-animations/catalog.json').map((c) => ({
      source: 'codearia',
      id: c.slug,
      title: c.title,
      category: c.category,
      description: c.description,
    }));
  }
  if (source === 'all' || source === 'awesome') {
    pools.awesome = (readJson('awesome-video-prompts/data.json').entries || []).map((e) => ({
      source: 'awesome',
      id: e.id,
      title: e.title,
      category: e.category,
      description: e.description,
    }));
  }
  if (source === 'all' || source === 'motif') {
    pools.motif = ((readJson('motif-createmotion/explore-page-1.json').catalog || {}).entries || []).map((m) => ({
      source: 'motif',
      id: m.slug || m.id,
      title: m.title,
      category: m.category,
      description: m.description,
    }));
  }
  if (source === 'all' || source === 'scenes') {
    pools.scenes = readJson('scenes-library/lib.json').map((s) => ({
      source: 'scenes',
      id: s.id,
      title: s.title,
      category: s.category,
      description: s.blurb,
    }));
  }
  if ((source === 'all' || source === 'creadores-ia') && fs.existsSync(CREADORES_DATA)) {
    const cr = JSON.parse(fs.readFileSync(CREADORES_DATA, 'utf8'));
    pools['creadores-ia'] = (cr.resources || []).map((r) => ({
      source: 'creadores-ia',
      id: r.id,
      title: r.title,
      category: r.category,
      description: r.summary,
      url: r.url,
    }));
  }

  const all = Object.values(pools).flat();
  const matches = q ? all.filter((x) => JSON.stringify(x).toLowerCase().includes(q)) : all;
  return matches.slice(0, limit);
}

if (require.main === module) {
  const [, , cmd = 'stats', arg1 = '', arg2 = 'all'] = process.argv;
  if (cmd === 'stats') {
    console.table(getMotionHubStats());
  } else if (cmd === 'search') {
    console.log(JSON.stringify(searchMotionHub(arg1, arg2, 15), null, 2));
  }
}

module.exports = { getMotionHubStats, searchMotionHub };
