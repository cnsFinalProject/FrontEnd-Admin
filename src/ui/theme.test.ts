// 디자인 규칙 검사: 색은 theme.ts 에서만, CSS 변수는 theme.ts 에 있는 것만, 화면 문구에 가운데 점 금지
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import { colors, cssVariables, status } from './theme.ts';

const SRC = join(import.meta.dirname, '..');

function files(dir: string, ext: RegExp): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path, ext);
    return ext.test(name) ? [path] : [];
  });
}

const sourceFiles = files(SRC, /\.(css|tsx)$/);

/** 주석을 지운 본문 */
function code(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
}

test('.css 와 .tsx 에 # 색값을 직접 쓰지 않는다(theme.ts 만)', () => {
  const offenders = sourceFiles.filter((path) => /#[0-9a-fA-F]{3,8}\b/.test(code(readFileSync(path, 'utf8'))));
  assert.deepEqual(offenders.map((p) => relative(SRC, p)), []);
});

test('.css 가 쓰는 var(--...) 는 모두 theme.ts 에 있다', () => {
  const known = new Set(Object.keys(cssVariables()));
  const missing: string[] = [];
  for (const path of sourceFiles.filter((p) => p.endsWith('.css'))) {
    for (const [, name] of readFileSync(path, 'utf8').matchAll(/var\((--[a-z0-9-]+)\)/g)) {
      if (!known.has(name)) missing.push(`${relative(SRC, path)} ${name}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('화면 문구(.tsx, .ts 의 주석 밖 본문)에 가운데 점을 쓰지 않는다(디자인 규칙 8)', () => {
  const offenders = files(SRC, /\.tsx?$/)
    .filter((path) => !path.endsWith('.test.ts'))
    .filter((path) => code(readFileSync(path, 'utf8')).includes('\u00B7'));
  assert.deepEqual(offenders.map((p) => relative(SRC, p)), []);
});

test('색 값은 모두 #RRGGBB 이다', () => {
  const values = [...Object.values(colors), ...Object.values(status).flatMap((set) => Object.values(set))];
  for (const value of values) assert.match(value, /^#[0-9A-F]{6}$/);
});
