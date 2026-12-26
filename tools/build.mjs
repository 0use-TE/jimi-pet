// 三个入口共用同一份页面样式、动画、像素图和养成规则。
import { build, transform } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const read = path => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
const write = (path, content) => writeFileSync(path, content);
const copy = (from, to) => copyFileSync(from, to);
const mkdir = path => mkdirSync(path, { recursive: true });
const html = read('index.html');
const version = JSON.parse(read('package.json')).version;
const scripts = [...html.matchAll(/<script src="([\w-]+\.js)"><\/script>/g)].map(m => m[1]);
const styles = html.match(/<style>([\s\S]*?)<\/style>/)[1];
const banner = '/*! 基米桌宠 v' + version + ' | https://github.com/0use-TE/jimi-pet | 猫叫 Dcrosby / Tobias Puderer (CC BY-SA 3.0，已剪辑) · 呼噜 Mysid (PD) | https://0use.net/jimi-pet/embed/CREDITS.txt */';
const es = { bundle: true, minify: true, charset: 'utf8', target: ['es2020'], legalComments: 'none' };
const credits = read('README.md').split('## 素材说明')[1].trim() + '\n';
const data = name => 'data:' + (name.endsWith('.png') ? 'image/png' : 'audio/mpeg') +
  ';base64,' + readFileSync('pet/' + name).toString('base64');

async function windows() {
  const out = 'build/windows';
  mkdir(out);
  for (const dir of ['sprites', 'sounds']) {
    mkdir(out + '/' + dir);
    for (const f of readdirSync('pet/' + dir)) {
      if (/\.(png|mp3)$/.test(f)) copy('pet/' + dir + '/' + f, out + '/' + dir + '/' + f);
    }
  }
  for (const f of scripts) copy('pet/' + f, out + '/' + f);
  // 原网页的小屏断点按整张桌面计算。独立小铺按窗口内容区计算。
  const custom = '\n' + read('windows/style.css');
  write(out + '/style.css', styles + custom);
  write(out + '/shop.css', styles.replaceAll('max-width: 639px', 'max-width: 520px')
    .replace('max-height: 500px', 'max-height: 290px') + custom);
  write(out + '/CREDITS.txt', credits);
  function page(name, title, body, files) {
    const tags = files.map(f => '<script src="' + f + '"></script>').join('\n');
    write(out + '/' + name + '.html', '<!doctype html>\n<html lang="zh-CN"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1"><title>' + title +
      '</title><link rel="stylesheet" href="' + (name === 'shop' ? 'shop' : 'style') + '.css"></head>\n<body class="native-' + name + '">' +
      body + '\n' + tags + '\n<script src="native-' + name + '.js"></script>\n</body></html>\n');
  }
  page('index', '基米桌宠', '<div id="wins"></div>', scripts);
  page('shop', '基米小铺', '<main class="win" id="store" aria-label="基米小铺"></main>', [
    'sprites.js','food.js','hunt.js','art.js','pond.js','shop.js',
  ]);
  copy('art/head.png', out + '/head.png');
  copy('windows/tray.css', out + '/tray.css');
  copy('windows/tray.html', out + '/tray.html');
  for (const name of ['index', 'shop', 'tray']) await build({
    ...es, entryPoints: ['windows/' + name + '.js'], outfile: out + '/native-' + name + '.js',
    format: 'iife',
  });
}

// 把旧式脚本放进实例作用域。编译时绑定 DOM 和定时器，不向接入方写入游戏全局变量。
function runtimeSource() {
  const source = scripts.filter(f => f !== 'save.js').map(f => read('pet/' + f)).join('\n')
    .replace(/sprites\/[\w-]+\.png|sounds\/[\w-]+\.mp3/g, data);
  const env = 'document,localStorage,addEventListener,removeEventListener,requestAnimationFrame,cancelAnimationFrame,setTimeout,clearTimeout,setInterval';
  const aliases = 'createPetArt,createJimi,createHome,createCare,createPond,createShop,createHunt,createSound,JIMI_FOODS,JIMI_FUR,JIMI_THINGS';
  return 'export function start({' + env + '}, options){\nconst window={};\n' +
    source + '\nconst {' + aliases + '}=window;\nreturn window.startJimiDesktop(options);\n}';
}

async function embed() {
  const out = 'release/web';
  mkdir(out);
  const widgetCss = styles.replace(':root {', '#stage {').replace('html, body { height: 100%; }', '')
    .replace('body { margin:', '#stage { height:100%; pointer-events:none; margin:')
    .replace('background: #7fb3cf;', 'background: transparent;') + '\n' + read('embed/widget.css');
  const css = (await transform(widgetCss, { loader:'css', minify:true, charset:'utf8' })).code;
  const plugin = {name: 'jimi', setup(ctx) {
    ctx.onResolve({filter:/^jimi:/}, ({path}) => ({namespace:'jimi', path}));
    ctx.onLoad({filter:/.*/, namespace:'jimi'}, ({path}) => path === 'jimi:style'
      ? { contents:css, loader:'text' } : { contents:runtimeSource(), loader:'js' });
  }};
  for (const [from, to, format] of [['script.js','jimi.js','iife'],['index.js','jimi.esm.js','esm']])
    await build({...es, entryPoints:['embed/' + from], outfile:out + '/' + to,
      format, plugins:[plugin], banner:{js:banner}});
  for (const f of ['index.d.ts', 'README.md']) copy('embed/' + f, out + '/' + f);
  write(out + '/index.html', read('embed/index.html').replaceAll('__VERSION__', version));
  write(out + '/CREDITS.txt', credits);
  const pkg = {
    name: 'jimi-pet-web', version, private:true, description:'基米像素猫 · 网页挂件',
    type:'module', main:'./jimi.esm.js', types:'./index.d.ts', sideEffects:false,
    exports: {'.': {types:'./index.d.ts', import:'./jimi.esm.js', default:'./jimi.esm.js'}},
    files: ['jimi.esm.js','index.d.ts','jimi.js','CREDITS.txt','README.md'],
  };
  write(out + '/package.json', JSON.stringify(pkg, null, 2) + '\n');
  const sri = 'sha384-' + createHash('sha384').update(readFileSync(out + '/jimi.js')).digest('base64');
  write(out + '/integrity.txt', sri + '\n');
  if (!process.env.npm_execpath) throw new Error('请使用 npm run build:embed');
  execFileSync(process.execPath, [process.env.npm_execpath, 'pack', '--ignore-scripts', '--pack-destination', '..', '--silent'],
    {cwd:out, stdio:'inherit'});
  execFileSync('python', ['-B', '-X', 'utf8', 'tools/web_zip.py', version], {stdio:'inherit'});
  console.log('网页接入文件已生成', out + '/jimi.js');
}

function release() {
  mkdir('release');
  const version = JSON.parse(read('src-tauri/tauri.conf.json')).version;
  const dir = 'src-tauri/target/release';
  const installer = readdirSync(dir + '/bundle/nsis').find(n => n.endsWith('-setup.exe') && n.includes(version));
  if (!installer) throw new Error('未找到当前版本的 NSIS 安装包');
  copy(dir + '/bundle/nsis/' + installer, 'release/Jimi-' + version + '-setup.exe');
  copy(dir + '/jimi-pet.exe', 'release/Jimi.exe');
  write('release/CREDITS.txt', credits);
  copy('windows/README.md','release/Windows使用说明.md');
}

const tasks = { windows, embed, release };
const mode = process.argv[2];
if (!Object.hasOwn(tasks, mode)) throw new Error('请选择 windows、embed 或 release');
await tasks[mode]();
