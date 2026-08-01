#!/usr/bin/env node

/**
 * 生成项目展示网页 index.html，数据来自 data/members.json + GitHub API。
 * 由 update.mjs 在更新榜单时一并调用，或单独运行。
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const DATA_FILE = join(ROOT, 'data', 'members.json');
const OUT_FILE = join(ROOT, 'index.html');

const TOKEN = process.env.GITHUB_TOKEN || '';
const AUTH_HEADER = TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {};

async function fetchAllProjects() {
  const members = JSON.parse(readFileSync(DATA_FILE, 'utf8'));
  const projects = [];

  for (const member of members) {
    for (const repo of member.repos) {
      const url = `https://api.github.com/repos/${member.username}/${repo}`;
      try {
        const res = await fetch(url, { headers: { ...AUTH_HEADER, 'User-Agent': 'hello-hackathon' } });
        if (!res.ok) { console.error(`  ⚠ ${member.username}/${repo} → ${res.status}`); continue; }
        const d = await res.json();
        projects.push({
          name: d.name,
          full_name: d.full_name,
          description: (d.description || '').slice(0, 100),
          stars: d.stargazers_count,
          language: d.language || '',
          url: d.html_url,
          owner: d.owner.login,
          owner_url: d.owner.html_url,
          owner_avatar: d.owner.avatar_url,
          updated_at: d.pushed_at,
        });
      } catch (e) {
        console.error(`  ⚠ ${member.username}/${repo} → ${e.message}`);
      }
    }
  }

  projects.sort((a, b) => b.stars - a.stars);
  return projects;
}

function generateHTML(projects) {
  const projectsJSON = JSON.stringify(projects);
  const totalStars = projects.reduce((s, p) => s + p.stars, 0);
  const today = new Date().toISOString().slice(0, 10);

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>hello 黑客松 — 社区项目墙</title>
<meta name="description" content="hello 黑客松社区项目展示 — ${projects.length} 个项目，${totalStars} Stars">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><text y='25' x='2' font-size='26'>👋</text></svg>">
<style>
:root {
  --bg: #fafafa;
  --bg-card: #fff;
  --text: #1a1a1a;
  --text-secondary: #666;
  --text-muted: #999;
  --border: #eaeaea;
  --accent: #e1624e;
  --star: #e8b430;
  --shadow: 0 1px 3px rgba(0,0,0,0.06);
  --shadow-hover: 0 4px 16px rgba(0,0,0,0.1);
}

@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0d0d0d;
    --bg-card: #161616;
    --text: #e5e5e5;
    --text-secondary: #999;
    --text-muted: #666;
    --border: #262626;
    --shadow: 0 1px 3px rgba(0,0,0,0.3);
    --shadow-hover: 0 4px 20px rgba(0,0,0,0.5);
  }
}

*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

body {
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif;
  background: var(--bg);
  color: var(--text);
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
}

header {
  padding: 3rem 1.5rem 2rem;
  text-align: center;
  border-bottom: 1px solid var(--border);
}

header h1 {
  font-size: clamp(1.5rem, 1rem + 3vw, 2.2rem);
  font-weight: 700;
  letter-spacing: -0.02em;
  margin-bottom: 0.5rem;
}

header p {
  color: var(--text-secondary);
  font-size: 0.95rem;
}

.stats {
  display: flex;
  justify-content: center;
  gap: 1.5rem;
  margin-top: 1rem;
  font-size: 0.85rem;
  color: var(--text-muted);
}

.stats strong {
  color: var(--text);
  font-size: 1.1rem;
}

.search {
  max-width: 480px;
  margin: 1.5rem auto 0;
}

.search input {
  width: 100%;
  padding: 0.65rem 1rem;
  border: 1px solid var(--border);
  border-radius: 0.5rem;
  background: var(--bg-card);
  color: var(--text);
  font-size: 0.9rem;
  outline: none;
  transition: border-color 0.2s;
}

.search input:focus {
  border-color: var(--accent);
}

.container {
  max-width: 1100px;
  margin: 0 auto;
  padding: 1.5rem;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 1rem;
}

.card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 0.6rem;
  padding: 1.25rem;
  box-shadow: var(--shadow);
  transition: box-shadow 0.2s, transform 0.2s;
  cursor: pointer;
  text-decoration: none;
  color: inherit;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.card:hover {
  box-shadow: var(--shadow-hover);
  transform: translateY(-2px);
}

.card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.card-title {
  font-size: 1rem;
  font-weight: 600;
  color: var(--text);
  word-break: break-word;
}

.card-desc {
  font-size: 0.85rem;
  color: var(--text-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  flex: 1;
}

.card-meta {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  font-size: 0.8rem;
  color: var(--text-muted);
}

.card-owner {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.card-owner img {
  width: 18px;
  height: 18px;
  border-radius: 50%;
}

.star-badge {
  display: flex;
  align-items: center;
  gap: 0.2rem;
  color: var(--star);
  font-weight: 600;
}

.lang-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}

footer {
  text-align: center;
  padding: 3rem 1.5rem;
  color: var(--text-muted);
  font-size: 0.82rem;
  border-top: 1px solid var(--border);
  margin-top: 2rem;
}

footer a {
  color: var(--accent);
  text-decoration: none;
}

.empty {
  text-align: center;
  padding: 3rem;
  color: var(--text-muted);
}

.rank {
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--text-muted);
  min-width: 1.2rem;
}
</style>
</head>
<body>

<header>
  <h1>👋 hello 黑客松 · 项目墙</h1>
  <p>社区成员的开源项目，按 Star 自动排名</p>
  <div class="stats">
    <span><strong>${projects.length}</strong> 个项目</span>
    <span><strong>${totalStars.toLocaleString()}</strong> Stars</span>
    <span>更新于 ${today}</span>
  </div>
  <div class="search">
    <input type="text" id="search" placeholder="搜索项目、作者、语言..." autocomplete="off">
  </div>
</header>

<div class="container">
  <div class="grid" id="grid"></div>
  <div class="empty" id="empty" style="display:none">没有匹配的项目</div>
</div>

<footer>
  <p>Made with ❤️ by <a href="https://github.com/HELLOHACKATHON">HELLOHACKATHON</a> ·
  <a href="https://github.com/HELLOHACKATHON/awesome-hello-hackathon/issues/new/choose">加入项目墙</a> ·
  <a href="https://github.com/HELLOHACKATHON/awesome-hello-hackathon">GitHub</a></p>
</footer>

<script>
const PROJECTS = ${projectsJSON};

const LANG_COLORS = {
  JavaScript:'#f7df1e', TypeScript:'#3178c6', Python:'#3572a5', CSS:'#563d7c',
  HTML:'#e34c26', Shell:'#89e051', Swift:'#f05138', Java:'#b07219',
  Go:'#00add8', Rust:'#dea584', Ruby:'#701516', 'C#':'#178600',
  'C++':'#f34b7d', C:'#555', Vue:'#41b883', Svelte:'#ff3e00',
};

function langColor(lang) { return LANG_COLORS[lang] || '#888'; }

function timeAgo(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const now = new Date();
  const diff = Math.floor((now - d) / (1000 * 60 * 60 * 24));
  if (diff < 1) return '今天';
  if (diff < 30) return diff + '天前';
  if (diff < 365) return Math.floor(diff / 30) + '个月前';
  return Math.floor(diff / 365) + '年前';
}

function render(projects) {
  const grid = document.getElementById('grid');
  const empty = document.getElementById('empty');
  if (projects.length === 0) {
    grid.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';
  grid.innerHTML = projects.map((p, i) => \`
    <a class="card" href="\${p.url}" target="_blank" rel="noopener">
      <div class="card-top">
        <span class="card-title">\${p.name}</span>
        <span class="star-badge">★ \${p.stars}</span>
      </div>
      <div class="card-desc">\${p.description || '暂无简介'}</div>
      <div class="card-meta">
        <span class="rank">#\${i + 1}</span>
        \${p.language ? \`<span class="lang-dot" style="background:\${langColor(p.language)}" title="\${p.language}"></span> \${p.language}\` : ''}
        <span class="card-owner">
          <img src="\${p.owner_avatar}&s=36" alt="" loading="lazy">
          @\${p.owner}
        </span>
        <span style="margin-left:auto">\${timeAgo(p.updated_at)}</span>
      </div>
    </a>
  \`).join('');
}

document.getElementById('search').addEventListener('input', function(e) {
  const q = e.target.value.toLowerCase();
  render(PROJECTS.filter(p =>
    p.name.toLowerCase().includes(q) ||
    p.owner.toLowerCase().includes(q) ||
    (p.language || '').toLowerCase().includes(q) ||
    (p.description || '').toLowerCase().includes(q)
  ));
});

render(PROJECTS);
</script>
</body>
</html>`;
}

async function main() {
  console.log('🖥  生成展示网页...\n');
  const projects = await fetchAllProjects();
  console.log(`  → ${projects.length} 个项目`);
  const html = generateHTML(projects);
  writeFileSync(OUT_FILE, html);
  console.log(`✅ index.html 已生成 (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);
}

main().catch(err => { console.error('❌', err); process.exit(1); });
