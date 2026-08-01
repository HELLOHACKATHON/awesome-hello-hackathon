#!/usr/bin/env node

/**
 * 读取 data/members.json，调用 GitHub API 拉取每个仓库的 star 数和描述，
 * 按 star 降序排列，更新 README.md 中的榜单区域。
 *
 * 使用方式：node scripts/update.mjs
 * CI 中使用 GITHUB_TOKEN 环境变量避免限流。
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const DATA_FILE = join(ROOT, 'data', 'members.json');
const README_FILE = join(ROOT, 'README.md');

const TOKEN = process.env.GITHUB_TOKEN || '';
const AUTH_HEADER = TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {};

async function fetchRepo(owner, repo) {
  const url = `https://api.github.com/repos/${owner}/${repo}`;
  const res = await fetch(url, { headers: { ...AUTH_HEADER, 'User-Agent': 'awesome-hello-hackathon' } });
  if (!res.ok) {
    console.error(`  ⚠ ${owner}/${repo} → ${res.status}`);
    return null;
  }
  const d = await res.json();
  return {
    owner,
    repo: d.name,
    full_name: d.full_name,
    description: d.description || '',
    stars: d.stargazers_count,
    language: d.language || '',
    html_url: d.html_url,
    owner_url: d.owner?.html_url || `https://github.com/${owner}`,
    updated_at: d.pushed_at,
  };
}

function generateTable(projects) {
  const rows = projects
    .map((p, i) => {
      const desc = (p.description || '').slice(0, 60);
      return `| ${i + 1} | [${p.repo}](${p.html_url}) | [@${p.owner}](${p.owner_url}) | ⭐${p.stars} | ${p.language || '-'} | ${desc} |`;
    });

  return [
    '| 排名 | 项目 | 作者 | Stars | 语言 | 简介 |',
    '|------|------|------|-------|------|------|',
    ...rows,
  ].join('\n');
}

function generateMemberList(members, projectMap) {
  const sections = [];
  for (const m of members) {
    const repos = (m.repos || [])
      .map((r) => projectMap[`${m.username}/${r}`])
      .filter(Boolean)
      .sort((a, b) => b.stars - a.stars);

    if (repos.length === 0) continue;

    const rows = repos
      .map((p) => {
        const desc = (p.description || '').slice(0, 80);
        return `| [${p.repo}](${p.html_url}) | ⭐${p.stars} | ${p.language || '-'} | ${desc} |`;
      });

    sections.push(
      `### [@${m.username}](https://github.com/${m.username})\n`,
      `| 项目 | Stars | 语言 | 简介 |`,
      `|------|-------|------|------|`,
      ...rows,
      '',
    );
  }
  return sections.join('\n');
}

async function main() {
  console.log('📊 更新榜单数据...\n');

  const members = JSON.parse(readFileSync(DATA_FILE, 'utf8'));
  const allProjects = [];

  for (const member of members) {
    console.log(`👤 ${member.username} (${member.repos.length} repos)`);
    for (const repo of member.repos) {
      const p = await fetchRepo(member.username, repo);
      if (p) allProjects.push(p);
    }
  }

  // 按 star 降序
  allProjects.sort((a, b) => b.stars - a.stars);

  console.log(`\n✅ 共获取 ${allProjects.length} 个项目`);

  // 构建 project map
  const projectMap = {};
  for (const p of allProjects) {
    projectMap[p.full_name] = p;
  }

  // 生成榜单表格
  const rankingTable = generateTable(allProjects);

  // 生成成员项目列表
  const memberList = generateMemberList(members, projectMap);

  // 更新日期
  const today = new Date().toISOString().slice(0, 10);

  // 读取并更新 README
  let readme = readFileSync(README_FILE, 'utf8');

  // 替换榜单区域
  readme = readme.replace(
    /<!-- RANKING_START -->[\s\S]*<!-- RANKING_END -->/,
    `<!-- RANKING_START -->\n> 数据更新时间：${today}\n\n${rankingTable}\n\n<!-- RANKING_END -->`,
  );

  // 替换成员列表区域
  readme = readme.replace(
    /<!-- MEMBER_LIST_START -->[\s\S]*<!-- MEMBER_LIST_END -->/,
    `<!-- MEMBER_LIST_START -->\n\n${memberList}\n<!-- MEMBER_LIST_END -->`,
  );

  writeFileSync(README_FILE, readme);
  console.log('✅ README.md 已更新');
}

main().catch((err) => {
  console.error('❌', err);
  process.exit(1);
});
