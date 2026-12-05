const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, writeFileSync, mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const vm = require('node:vm');
const read = name => readFileSync(path.resolve(__dirname, '..', name), 'utf8');
const posts = [
  { url: 'https://www.instagram.com/p/Ab_1/', title: 'Receita' },
  { url: 'https://www.instagram.com/reel/R-2/', title: '' }
];

test('coleta na grade renderizada, limitada à página de Salvos e à origem', { skip: !process.env.CHROMIUM }, () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'garimpo-fixture-'));
  try {
    const page = path.join(directory, 'fixture.html');
    const script = read('extension/collect.js');
    writeFileSync(page, read('tests/saved.html') + `<pre id="result"></pre><script>
      const collect = location => ${script};
      result.textContent = JSON.stringify(['https://www.instagram.com/perfil/saved/all-posts/',
        'https://www.instagram.com/explore/', 'https://example.org/perfil/saved/']
        .map(address => collect(new URL(address))));
    </script>`);
    const output = execFileSync(process.env.CHROMIUM || 'chrome', ['--headless', '--disable-gpu',
      '--disable-background-networking', '--no-first-run', '--user-data-dir=' + path.join(directory,'profile'),
      '--dump-dom', require('node:url').pathToFileURL(page).href], { encoding:'utf8', timeout:30000 });
    assert.deepEqual(JSON.parse(output.match(/<pre id="result">([^<]+)<\/pre>/)[1]), [posts, [], []]);
  } finally {
    rmSync(directory, { recursive:true, force:true, maxRetries:4, retryDelay:250 });
  }
});

test('o popup cria o arquivo somente após o clique na página de Salvos', async () => {
  const location = new URL('https://www.instagram.com/perfil/saved/all-posts/');
  const anchors = [
    [posts[0].url + '?src=tracking', 'Receita'],
    ['https://www.instagram.com/reel/Ab_1/', 'Duplicado'],
    [posts[1].url, ''],
    ['https://www.instagram.com/p/Oculto/', 'Oculto', false],
    ['https://www.instagram.com/p/Fora/', 'Fora', true, 900],
    ['https://example.org/p/Externo/', 'Externo'],
    ['https://www.instagram.com/perfil/', 'Perfil']
  ].map(([href, title, shown = true, top = 10]) => ({
    href, title, checkVisibility:() => shown,
    getBoundingClientRect:() => ({width:20, height:20, top, bottom:top+20, left:10, right:30})
  }));
  const document = {
    querySelectorAll:() => anchors,
    createTreeWalker:anchor => {
      const nodes = [{textContent:anchor.title, parentElement:anchor}];
      return { nextNode:() => nodes.pop() };
    },
    createRange:() => ({selectNodeContents(){}, getClientRects:() => [anchors[0].getBoundingClientRect()]})
  };
  const page = { location, document, URL, innerWidth:800, innerHeight:600, NodeFilter:{SHOW_TEXT:4} };
  const buttons = { collect:{}, status:{}, download:{removeAttribute(){delete this.href;}} };
  let injections = 0;
  const tab = { id:5, url:'https://example.org/perfil/saved/' };
  const chrome = {
    tabs:{query:async () => [tab]},
    scripting:{executeScript:async ({target, files}) => {
      injections++;
      assert.equal(target.tabId, 5);
      return [{result:vm.runInNewContext(read('extension/' + files[0]), page)}];
    }}
  };
  vm.runInNewContext(read('extension/popup.js'), {document:{getElementById:id => buttons[id]}, chrome, Blob, URL});
  assert.equal(injections, 0);
  await buttons.collect.onclick();
  assert.equal(injections, 0);
  tab.url = location.href;
  await buttons.collect.onclick();
  assert.equal(injections, 1);
  assert.equal(buttons.download.hidden, false);
  try {
    const response = await fetch(buttons.download.href);
    assert.deepEqual(await response.json(), {format:'garimpo.instagram.visible.v1', posts});
  } finally {
    URL.revokeObjectURL(buttons.download.href);
  }
});

test('o Garimpo revisa, confirma com a conta ativa e ignora repetidos', async () => {
  const nodes = new Map();
  const events = {};
  const writes = [];
  const rows = [{ id:'ig-Ab_1', payload:{ ...posts[0], title:'Título editado' } }];
  const document = {
    getElementById(id) {
      if (!nodes.has(id)) nodes.set(id, { showModal(){}, close(){} });
      return nodes.get(id);
    },
    addEventListener(name, handler) { events[name] = handler; }
  };
  const context = vm.createContext({
    document, navigator:{}, localStorage:{ getItem:() => null }, location:{ search:'' },
    URLSearchParams, URL, setTimeout:() => 0, clearTimeout(){},
    fetch:async (url, options) => {
      assert.equal(options.headers.Authorization, 'Bearer fixture');
      if (options.method === 'POST') {
        assert.match(options.headers.Prefer, /ignore-duplicates/);
        writes.push(...JSON.parse(options.body));
        rows.push(...writes);
      }
      return { ok:true, json:async () => rows };
    }
  });
  const run = code => vm.runInContext(code, context);
  run(read('app.js'));
  run("session={user:{id:'fixture-user'},access_token:'fixture',expires_at:Date.now()/1000+3600}");
  await run('pull()');
  document.getElementById('paste').value = '';
  const data = { format:'garimpo.instagram.visible.v1', posts:[...posts, posts[1],
    {url:'https://example.org/p/X/'}, {url:'https://x.com/i/web/status/12345'}] };
  document.getElementById('files').files = [{name:'garimpo.json', text:async () => JSON.stringify(data)}];
  await run('preview()');
  assert.match(document.getElementById('modal').innerHTML, /1<\/b> novos salvos e 1 já cadastrados/);
  assert.equal(writes.length, 0);
  assert.equal(run("sourceRows(" + JSON.stringify(JSON.stringify(data)) + ", 'garimpo.json')[0].title"), 'Receita');
  const button = { dataset:{act:'confirmimport'} };
  await events.click({target:{closest:() => button}});
  assert.equal(writes.length, 1);
  assert.equal(writes[0].id, 'ig-R-2');
  assert.equal(writes[0].user_id, 'fixture-user');
  assert.equal(writes[0].payload.savedAt, '');
  await run('preview()');
  assert.equal(run('importRows.length'), 0);
});
