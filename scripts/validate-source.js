'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const ignoredDirs = new Set(['node_modules', '.git', '.vercel', '.firebase']);
const failures = [];
const passes = [];

function collectJavaScript(directory) {
  const found = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!ignoredDirs.has(entry.name)) found.push(...collectJavaScript(path.join(directory, entry.name)));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      found.push(path.join(directory, entry.name));
    }
  }
  return found;
}

function check(label, callback) {
  try { callback(); passes.push(label); }
  catch (error) { failures.push(`${label}: ${error.message}`); }
}

for (const file of collectJavaScript(root)) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  const relative = path.relative(root, file);
  if (result.status !== 0) failures.push(`JavaScript syntax ${relative}: ${(result.stderr || result.stdout || 'node --check failed').trim()}`);
  else passes.push(`JavaScript syntax ${relative}`);
}

for (const file of ['firebase.json', 'firestore.indexes.json', 'package.json']) {
  check(`JSON parse ${file}`, () => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')));
}

check('Firestore rules file exists', () => {
  const rules = fs.readFileSync(path.join(root, 'firestore.rules'), 'utf8');
  if (!rules.includes("rules_version = '2';") || !rules.includes('service cloud.firestore')) throw new Error('Firestore rules header is missing.');
});

check('New modules are loaded by index.html', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  for (const script of ['universal-config.js', 'universal-experience.js', 'universal-hub.js', 'universal-chat.js', 'agent37-widget.js']) {
    if (!html.includes(`src="${script}"`)) throw new Error(`${script} is not included in index.html.`);
  }
});

check('Navbar has one expandable More menu and one Messages control', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
  const chat = fs.readFileSync(path.join(root, 'universal-chat.js'), 'utf8');
  if ((html.match(/id="navMessagesBtn"/g) || []).length !== 1) throw new Error('Expected exactly one Messages button in the navbar.');
  if (!html.includes('id="navMoreBtn"') || !html.includes('id="navMorePanel"') || !html.includes('id="navMoreLinks"')) throw new Error('Expandable More navigation is incomplete.');
  if (!script.includes('closeMoreMenu()') || !script.includes('aria-expanded')) throw new Error('More menu state handling is missing.');
  if (chat.includes('uctLaunch') || chat.includes('uct-launch')) throw new Error('The duplicate floating chat launcher must not be present.');
  if (html.includes('feature-rail')) throw new Error('The second always-visible quick-access navigation rail should be removed.');
});

check('Expected feature flags are enabled', () => {
  const config = fs.readFileSync(path.join(root, 'universal-config.js'), 'utf8');
  for (const flag of ['profile: true', 'profilePrivacy: true', 'directMessaging: true', 'groupMessaging: true', 'attachments: true', 'aiChatbot: true', 'aiActions: true', 'aiHistory: true', 'notifications: true', 'settings: true', 'activityHistory: true']) {
    if (!config.includes(flag)) throw new Error(`Missing enabled flag ${flag}.`);
  }
});

check('Secure chat APIs and private bucket configuration exist', () => {
  for (const file of ['api/group-chat.js', 'api/chat-upload-sign.js', 'api/chat-file.js', 'api/agent37-action.js']) {
    if (!fs.existsSync(path.join(root, file))) throw new Error(`Missing ${file}.`);
  }
  const storage = fs.readFileSync(path.join(root, 'supabase-config.js'), 'utf8');
  if (!storage.includes("privateBucket: 'unitrade-private'")) throw new Error('Private chat bucket default is missing.');
});

if (failures.length) {
  console.error(`\n${failures.length} validation failure(s):`);
  failures.forEach(item => console.error(`  FAIL  ${item}`));
  process.exitCode = 1;
} else {
  console.log(`\n${passes.length} source checks passed.`);
  passes.forEach(item => console.log(`  PASS  ${item}`));
}
