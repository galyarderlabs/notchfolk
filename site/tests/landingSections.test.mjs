// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const landingDir = path.join(siteRoot, 'components/landing');
const read = (name) => {
  const file = path.join(landingDir, name);
  assert.ok(existsSync(file), `missing components/landing/${name}`);
  return readFileSync(file, 'utf8');
};
const landingSources = () => readdirSync(landingDir)
  .filter((name) => /\.tsx?$/.test(name))
  .map((name) => [name, readFileSync(path.join(landingDir, name), 'utf8')]);

test('look, why, and features keep their observed structure and language', () => {
  const look = read('LookSection.tsx');
  assert.match(look, /Black or/);
  assert.match(look, /glass/);
  assert.match(look, /id="new"|id='new'/);
  const why = read('WhySection.tsx');
  assert.match(why, /Why Notchfolk/);
  assert.match(why, /id="why"|id='why'/);
  assert.match(look, /600/);
  assert.match(look, /720/);
  assert.match(why, /type="radio"|type='radio'/);
  const features = read('FeaturesSection.tsx');
  assert.match(features, /Features/);
  assert.match(features, /id="features"|id='features'/);
});

test('assistant and pages are labelled fixtures without unsupported execution', () => {
  const assistant = read('AssistantSection.tsx');
  assert.match(assistant, /id="assistant"|id='assistant'/);
  assert.match(assistant, /fixture/i);
  assert.match(assistant, /no provider|not connected/i);
  const pages = read('PagesSection.tsx') + read('PagesDemo.tsx');
  assert.match(pages, /id="pages"|id='pages'/);
  for (const page of ['Music', 'Lyrics', 'Notifications', 'Focus', 'Calendar', 'Shelf', 'Devices', 'Usage']) {
    assert.match(pages, new RegExp(`\\b${page}\\b`, 'i'), page);
  }
  assert.doesNotMatch(pages, /\bJoin\b/);
});

test('craft keeps its language and labels any retained measurement as historical', () => {
  const craft = read('CraftSection.tsx');
  assert.match(craft, /Private/);
  assert.match(craft, /In your control/);
  assert.match(craft, /Open source/);
  assert.doesNotMatch(craft, /15 MB/);
  if (/11 MB/.test(craft)) {
    assert.match(craft, /Measured with Notchfolk 1\.8\.0 on Linux/);
  }
});

test('install is one factual Linux/GNOME path with real release links', () => {
  const install = read('InstallSection.tsx') + read('InstallActions.tsx');
  assert.match(install, /id="install"|id='install'/);
  assert.match(install, /INSTALL_COMMAND/);
  assert.match(install, /RELEASE\.deb/);
  assert.match(install, /RELEASE\.rpm/);
  assert.match(install, /packaging\/aur/);
  assert.match(install, /not published to AUR/);
  assert.match(install, /Linux/);
  assert.match(install, /GNOME/);
  assert.doesNotMatch(install, /role="tablist"|role='tablist'/);
});

test('faq has exactly ten disclosure questions with factual answers', () => {
  const faq = read('FaqSection.tsx');
  assert.match(faq, /Questions,/); assert.match(faq, /answered\./);
  const questionIds = ['L131', 'L132', 'L133', 'L134', 'L135', 'L137', 'L138', 'L139', 'L141', 'L142'];
  for (const id of questionIds) assert.ok(faq.includes(`'${id}'`) || faq.includes(`"${id}"`), id);
  const list = read('FaqList.tsx');
  assert.match(list, /Disclosure/);
  assert.match(list, /heading/);
});

test('closing and footer keep their copy without Credits', () => {
  const footer = read('ClosingFooter.tsx');
  assert.match(footer, /Look up\./);
  assert.match(footer, /Get Notchfolk free/);
  assert.match(footer, /Star on GitHub/);
  assert.match(footer, /GPL-3\.0-or-later/);
  assert.match(footer, /1\.9\.0|RELEASE\.version/);
});

test('removed and stale copy never returns anywhere on the landing', () => {
  for (const [name, source] of landingSources()) {
    assert.doesNotMatch(source, /\bWindows\b/, name);
    assert.doesNotMatch(source, /Record screen/, name);
    assert.doesNotMatch(source, /\bCredits\b/, name);
    assert.doesNotMatch(source, /Pick one|shape picker|face picker/i, name);
    assert.doesNotMatch(source, /shapes\.js/, name);
    if (name !== 'CraftSection.tsx') {
      assert.doesNotMatch(source, /1\.8\.0/, name);
    }
  }
});
