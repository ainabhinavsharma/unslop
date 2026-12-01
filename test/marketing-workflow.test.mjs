import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');
const skillUrl = new URL('../skills/unslop/SKILL.md', import.meta.url);
const skill = existsSync(skillUrl) ? await readFile(skillUrl, 'utf8') : null;
const workflow = await readFile(new URL('../skills/unslop/workflows/marketing-website.md', import.meta.url), 'utf8');
const contentGuide = await readFile(new URL('../skills/unslop/references/marketing-content.md', import.meta.url), 'utf8');
const seoGuide = await readFile(new URL('../skills/unslop/references/marketing-seo.md', import.meta.url), 'utf8');
const conversionGuide = await readFile(new URL('../skills/unslop/references/marketing-conversion.md', import.meta.url), 'utf8');

const requiredDocs = [
  'skills/unslop/workflows/marketing-website.md',
  'skills/unslop/workflows/content-audit.md',
  'skills/unslop/references/marketing-content.md',
  'skills/unslop/references/marketing-seo.md',
  'skills/unslop/references/marketing-conversion.md',
  'examples/marketing/saas-brief.md',
  'examples/marketing/homepage-content.md',
];

test('marketing docs referenced by the skill exist', () => {
  for (const relativePath of requiredDocs) {
    assert.ok(existsSync(new URL(`../${relativePath}`, import.meta.url)), `${relativePath} should exist`);
  }
});

test('marketing workflow protects source facts and approval boundaries', () => {
  assert.match(workflow, /Do not invent product functionality/i);
  assert.match(workflow, /verified, user-provided, hypothesis or unknown/i);
  assert.match(workflow, /for review when scope is broader/i);
});

test('content guidance requires evidence and specific messaging', () => {
  assert.match(contentGuide, /fact ledger/i);
  assert.match(contentGuide, /Never fabricate/i);
  assert.match(contentGuide, /page-specific/i);
});

test('SEO guidance avoids ranking and traffic guarantees', () => {
  assert.match(seoGuide, /never promise rankings or traffic/i);
  assert.match(seoGuide, /keyword stuffing/i);
});

test('conversion guidance rejects fake urgency and unsupported lifts', () => {
  assert.match(conversionGuide, /fake urgency/i);
  assert.match(conversionGuide, /Do not predict a conversion lift as a fact/i);
});

test('README and skill expose the marketing workflow while preserving visual work', () => {
  assert.match(readme, /Existing visual-design workflow/);
  assert.match(readme, /Marketing website workflow/);
  if (skill !== null) assert.match(skill, /Marketing website quality gate/);
});
