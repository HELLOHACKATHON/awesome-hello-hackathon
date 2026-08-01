#!/usr/bin/env node

/**
 * 解析 Issue 表单内容，更新 data/members.json。
 * 由 .github/workflows/process-submission.yml 在 Issue 创建时触发。
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const DATA_FILE = join(ROOT, 'data', 'members.json');

const body = process.env.ISSUE_BODY || '';

// 解析 Issue 表单：### 标题 / 空行 / 内容 / 空行 / ### 下一个标题
function parseForm(body) {
  const sections = body.split(/### /g).filter(Boolean);
  const result = {};
  for (const section of sections) {
    const lines = section.split('\n');
    const key = lines[0].trim();
    const value = lines.slice(1).filter((l) => l.trim() !== '').join('\n').trim();
    result[key] = value;
  }
  return result;
}

const parsed = parseForm(body);
const username = (parsed['GitHub 用户名'] || '').trim();
const repoList = (parsed['仓库名，一行一个'] || '')
  .split('\n')
  .map((r) => r.trim())
  .filter(Boolean);

if (!username) {
  console.error('❌ 未找到 GitHub 用户名');
  process.exit(1);
}
if (repoList.length === 0) {
  console.error('❌ 未找到仓库名');
  process.exit(1);
}

console.log(`👤 ${username}`);
console.log(`📦 ${repoList.join(', ')}`);

const members = JSON.parse(readFileSync(DATA_FILE, 'utf8'));

// 查找或创建成员条目
let member = members.find((m) => m.username.toLowerCase() === username.toLowerCase());
if (!member) {
  member = { username, repos: [] };
  members.push(member);
  console.log('  → 新成员');
}

// 追加新仓库（去重）
let added = 0;
for (const repo of repoList) {
  if (!member.repos.includes(repo)) {
    member.repos.push(repo);
    added++;
  }
}

console.log(`  → 新增 ${added} 个仓库，现有 ${member.repos.length} 个`);

writeFileSync(DATA_FILE, JSON.stringify(members, null, 2) + '\n');
console.log('✅ members.json 已更新');
