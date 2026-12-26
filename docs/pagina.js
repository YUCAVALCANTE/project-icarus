// Idioma: ?lang= na URL, depois a escolha salva (a mesma da página inicial), depois o navegador.
const raiz = document.documentElement;
const META = JSON.parse(document.getElementById('meta-idiomas').textContent);
const L = (pt, en) => (raiz.lang === 'en' ? en : pt);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const nf = (v, d = 0) => v.toLocaleString(raiz.lang === 'en' ? 'en-US' : 'pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const redesenhar = [];
function aplicarIdioma(id) {
  raiz.lang = id === 'en' ? 'en' : 'pt-BR';
  document.title = META[id].titulo;
  $('meta[name="description"]').content = META[id].descricao;
  for (const b of $$('.idiomas button')) b.setAttribute('aria-pressed', String(b.dataset.lang === id));
  for (const el of $$('[data-en]')) {
    const attr = el.dataset.attr || 'alt';
    if (el.dataset.pt === undefined) el.dataset.pt = el.getAttribute(attr);
    el.setAttribute(attr, id === 'en' ? el.dataset.en : el.dataset.pt);
  }
  redesenhar.forEach((f) => f());
}
let salvo = null;
try { salvo = localStorage.getItem('idioma'); } catch (e) { /* armazenamento bloqueado */ }
const daUrl = new URLSearchParams(location.search).get('lang');
const inicial = [daUrl, salvo].find((x) => x === 'pt' || x === 'en') || ((navigator.language || 'pt').toLowerCase().startsWith('pt') ? 'pt' : 'en');
for (const b of $$('.idiomas button')) b.addEventListener('click', () => {
  aplicarIdioma(b.dataset.lang);
  try { localStorage.setItem('idioma', b.dataset.lang); } catch (e) { /* ignora */ }
  const u = new URL(location.href);
  if (u.searchParams.has('lang')) { u.searchParams.set('lang', b.dataset.lang); history.replaceState(null, '', u); }
});
const pouco = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Fila fictícia calculada minuto a minuto: 120 chegadas concentradas no meio da hora.
const CHEGADAS = Array.from({ length: 60 }, (_, t) => (t < 15 ? 1 : t < 40 ? 3 : t < 55 ? 2 : 0)).map((v) => v); // 15 + 75 + 30 = 120
function simular(postos) {
  const quem = []; let fila = 0; const hist = [];
  const livre = Array(postos).fill(0);
  CHEGADAS.forEach((n, t) => { for (let i = 0; i < n; i++) { livre.sort((a, b) => a - b); const ini = Math.max(t, livre[0]); livre[0] = ini + 1; quem.push({ t, espera: ini - t, ini }); } });
  for (let t = 0; t < 60; t++) hist.push(quem.filter((q) => q.t <= t && q.ini > t).length);
  const media = quem.reduce((s, q) => s + q.espera, 0) / quem.length;
  return { quem, hist, media };
}
const MARGEM = 25, LANCHE = 15;
let postos = 2;
const hora = (m) => { const h = 6 + Math.floor(m / 60); return String(h).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
function celulas(antigo, txt) {
  return `<span class="flaps" aria-hidden="true">${[...txt].map((c, i) => `<i data-c="${c}" data-de="${antigo?.[i] ?? c}">${c === ' ' ? '' : c}</i>`).join('')}</span><span class="so-leitor">${txt}</span>`;
}
// Cada lâmina passa por algumas letras até parar na certa, como no painel de verdade.
const calmo = matchMedia('(prefers-reduced-motion: reduce)'), RODA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
function virar(cel, de, para, passos, atraso) {
  if (calmo.matches) return;
  const seq = Array.from({ length: passos }, (_, k) => RODA[(RODA.indexOf(para) - passos + k + 72) % 36]); seq.push(para);
  let k = 0, atual = de; cel.textContent = de.trim();
  const passo = () => {
    if (!cel.isConnected) return;
    const novo = seq[k++]; cel.textContent = novo.trim();
    const f = document.createElement('u'); f.textContent = atual.trim(); cel.append(f);
    f.animate([{ transform: 'rotateX(0)' }, { transform: 'rotateX(-90deg)' }], { duration: 70, easing: 'ease-in' }).onfinish = () => { f.remove(); atual = novo; if (k < seq.length) passo(); };
  };
  setTimeout(passo, atraso);
}
$$('.tit i').forEach((c, i) => virar(c, ' ', c.dataset.c, 9 + i * 3, 250));
let antes = [];
function desenhar() {
  const r = simular(postos), linhas = [];
  for (const m of [15, 25, 35, 45, 55]) {
    const jan = r.quem.filter((q) => q.t >= m - 5 && q.t <= m), esp = jan.length ? Math.max(...jan.map((q) => q.espera)) : 0;
    linhas.push([hora(m), innerWidth < 700 ? L('INSP', 'SEC ') : L('INSPEÇÃO', 'SECURITY'), String(r.hist[m]).padStart(3), String(Math.round(esp)).padStart(3)]);
  }
  const pior = Math.max(...linhas.map((l) => +l[3]));
  $('#pn').innerHTML = linhas.map((l, i) => `<tr class="${pior > 0 && +l[3] === pior ? 'pior' : ''}">${l.map((c, j) => `<td>${celulas(antes[i]?.[j], c)}</td>`).join('')}</tr>`).join('');
  $$('#pn i').forEach((c, i) => { if (c.dataset.de !== c.dataset.c) virar(c, c.dataset.de, c.dataset.c, 3 + (i % 4), (i % 7) * 25); });
  antes = linhas;
  const comTempo = r.quem.filter((q) => MARGEM - q.espera >= LANCHE).length, venda = comTempo * 0.25 * 32;
  $('#ver').textContent = L(
    `Com ${postos} postos, ${r.media < 0.05 ? 'ninguém espera na inspeção' : `a espera média é de ${nf(r.media, 1)} minutos`}. Dos 120 passageiros, ${comTempo === 120 ? 'todos' : comTempo} chegam ao portão com 15 minutos ou mais, e a venda esperada na praça de alimentação é de R$ ${nf(venda)}.${postos === 4 ? ' O quarto posto não muda o resultado nesta manhã.' : ''}`,
    `With ${postos} lanes, ${r.media < 0.05 ? 'nobody waits at security' : `the average wait is ${nf(r.media, 1)} minutes`}. Of the 120 passengers, ${comTempo === 120 ? 'all' : comTempo} reach the gate with 15 minutes or more, and expected food court sales are R$ ${nf(venda)}.${postos === 4 ? ' The fourth lane changes nothing this morning.' : ''}`);
}
for (const x of $$('.lab .bt')) x.addEventListener('click', () => { postos = +x.dataset.n; $$('.lab .bt').forEach((y) => y.setAttribute('aria-pressed', String(y === x))); desenhar(); });
redesenhar.push(desenhar);

aplicarIdioma(inicial);
