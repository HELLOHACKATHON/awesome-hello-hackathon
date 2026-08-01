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
<meta name="color-scheme" content="dark">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><text y='25' x='2' font-size='26'>⚡</text></svg>">
<style>
:root {
  --bg: #0a0a0c;
  --bg-card: #111115;
  --text: #e0e0e0;
  --text-secondary: #9090a0;
  --text-muted: #585868;
  --border: #1e1e28;
  --border-glow: #2a2a38;
  --accent: #00ff88;
  --accent2: #7b61ff;
  --accent3: #ff5e5e;
  --star: #ffbe3f;
  --glow-green: rgba(0,255,136,0.12);
  --glow-purple: rgba(123,97,255,0.08);
}

*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

body {
  font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "JetBrains Mono", "Noto Sans SC", monospace;
  background: var(--bg);
  color: var(--text);
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
  overflow-x: hidden;
}

/* 背景动效：扫描线 */
body::before {
  content: "";
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: -1;
  background:
    radial-gradient(ellipse 120% 60% at 50% -10%, rgba(123,97,255,0.06), transparent 60%),
    radial-gradient(ellipse 80% 40% at 80% 80%, rgba(0,255,136,0.04), transparent 50%);
}

/* 背景网格 */
body::after {
  content: "";
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: -1;
  background-image:
    linear-gradient(rgba(255,255,255,0.015) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255,255,255,0.015) 1px, transparent 1px);
  background-size: 60px 60px;
  mask-image: radial-gradient(ellipse 100% 100% at 50% 0%, black 30%, transparent 70%);
}

header {
  padding: 3.5rem 1.5rem 2.5rem;
  text-align: center;
  position: relative;
}

header::after {
  content: "";
  position: absolute;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  width: min(400px, 80vw);
  height: 1px;
  background: linear-gradient(90deg, transparent, var(--border-glow), transparent);
}

header h1 {
  font-size: clamp(1.6rem, 1rem + 3.5vw, 2.4rem);
  font-weight: 700;
  letter-spacing: -0.02em;
  margin-bottom: 0.5rem;
  background: linear-gradient(135deg, var(--accent) 0%, var(--accent2) 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

header h1 span { color: var(--text); -webkit-text-fill-color: var(--text); }

header p {
  color: var(--text-secondary);
  font-size: 0.88rem;
}

.stats {
  display: flex;
  justify-content: center;
  gap: 2rem;
  margin-top: 1.2rem;
  font-size: 0.82rem;
  color: var(--text-muted);
}

.stats strong {
  display: block;
  color: var(--accent);
  font-size: 1.3rem;
  font-weight: 700;
}

.search {
  max-width: 440px;
  margin: 1.8rem auto 0;
  position: relative;
}

.search input {
  width: 100%;
  padding: 0.7rem 1rem 0.7rem 2.4rem;
  border: 1px solid var(--border);
  border-radius: 0.4rem;
  background: var(--bg-card);
  color: var(--text);
  font-family: inherit;
  font-size: 0.85rem;
  outline: none;
  transition: border-color 0.25s, box-shadow 0.25s;
}

.search input:focus {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--glow-green);
}

.search::before {
  content: ">";
  position: absolute;
  left: 0.9rem;
  top: 50%;
  transform: translateY(-50%);
  color: var(--accent);
  font-weight: 700;
  font-size: 0.85rem;
  pointer-events: none;
}

.container {
  max-width: 1100px;
  margin: 0 auto;
  padding: 1.5rem 1.5rem 3rem;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
  gap: 0.9rem;
}

.card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 0.5rem;
  padding: 1.2rem;
  transition: border-color 0.25s, box-shadow 0.25s, transform 0.25s;
  cursor: pointer;
  text-decoration: none;
  color: inherit;
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  position: relative;
  overflow: hidden;
}

/* 卡片 hover 发光线 */
.card::before {
  content: "";
  position: absolute;
  inset: -1px;
  border-radius: inherit;
  background: linear-gradient(135deg, var(--accent), var(--accent2));
  opacity: 0;
  transition: opacity 0.25s;
  z-index: -1;
}

.card:hover {
  border-color: var(--accent);
  box-shadow: 0 0 24px var(--glow-green), 0 4px 16px rgba(0,0,0,0.4);
  transform: translateY(-2px);
}

.card:hover::before {
  opacity: 0.08;
}

.card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem;
}

.card-title {
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--text);
  word-break: break-word;
}

.card-title::before {
  content: "$ ";
  color: var(--accent);
  font-weight: 400;
}

.star-badge {
  display: flex;
  align-items: center;
  gap: 0.15rem;
  color: var(--star);
  font-size: 0.8rem;
  font-weight: 700;
  flex-shrink: 0;
  background: rgba(255,190,63,0.1);
  padding: 0.15rem 0.5rem;
  border-radius: 0.25rem;
}

.card-desc {
  font-size: 0.82rem;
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
  gap: 0.6rem;
  font-size: 0.75rem;
  color: var(--text-muted);
}

.rank-tag {
  font-size: 0.68rem;
  font-weight: 700;
  color: var(--accent2);
  border: 1px solid var(--border);
  padding: 0.1rem 0.4rem;
  border-radius: 0.2rem;
}

.lang-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  border: 1px solid var(--border);
  padding: 0.12rem 0.45rem;
  border-radius: 0.2rem;
  font-size: 0.7rem;
}

.lang-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

.card-owner {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.card-owner img {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 1px solid var(--border-glow);
}

footer {
  text-align: center;
  padding: 3rem 1.5rem;
  color: var(--text-muted);
  font-size: 0.78rem;
  border-top: 1px solid var(--border);
  position: relative;
}

footer::before {
  content: "";
  position: absolute;
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  width: min(300px, 60vw);
  height: 1px;
  background: linear-gradient(90deg, transparent, var(--border-glow), transparent);
}

footer a {
  color: var(--accent);
  text-decoration: none;
}

footer a:hover { text-decoration: underline; }

.empty {
  text-align: center;
  padding: 4rem 2rem;
  color: var(--text-muted);
}

@media (max-width: 640px) {
  .grid { grid-template-columns: 1fr; }
  header { padding: 2.5rem 1rem 2rem; }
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
        <span class="star-badge">\${p.stars}</span>
      </div>
      <div class="card-desc">\${p.description || '// 暂无简介'}</div>
      <div class="card-meta">
        <span class="rank-tag">#\${i + 1}</span>
        \${p.language ? \`<span class="lang-tag"><span class="lang-dot" style="background:\${langColor(p.language)}"></span>\${p.language}</span>\` : ''}
        <span class="card-owner">
          <img src="\${p.owner_avatar}&s=32" alt="" loading="lazy">
          @\${p.owner}
        </span>
        <span style="margin-left:auto;color:var(--text-muted)">\${timeAgo(p.updated_at)}</span>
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
