import { readFileSync, writeFileSync } from 'node:fs';

const readSource = name => readFileSync(new URL('./src/' + name, import.meta.url), 'utf8');
const sections = {
  FONT_LICENSE: '/*\n' + readSource('font-license.txt').trimEnd() + '\n*/',
  FONT_CSS: readSource('font.css').trimEnd(),
  STYLE_CSS: readSource('style.css'),
  APP_JS: readSource('app.js'),
};

const template = readSource('template.html');
for (const key of Object.keys(sections)) {
  if (template.split('{{' + key + '}}').length !== 2) {
    throw new Error('模板需要恰好一个 {{' + key + '}} 占位符');
  }
}
const html = template.replace(/\{\{(FONT_LICENSE|FONT_CSS|STYLE_CSS|APP_JS)\}\}/g, (_, key) => sections[key]);
writeFileSync(new URL('./index.html', import.meta.url), html);
