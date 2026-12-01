// HTML antigo em cache com este script novo: recarrega uma única vez para buscar a página atual
if (document.getElementById('ownRef')) {
    sessionStorage.removeItem('sppharma_reload');
} else if (!sessionStorage.getItem('sppharma_reload')) {
    sessionStorage.setItem('sppharma_reload', '1');
    location.reload();
}

// CONTROLES APP
let isDarkMode = localStorage.getItem('sppharma_darkmode') === 'true';
if (isDarkMode) document.body.classList.add('dark-mode');

function toggleTheme() {
    document.body.classList.toggle('dark-mode');
    localStorage.setItem('sppharma_darkmode', document.body.classList.contains('dark-mode'));
}

let historicoConsultas = JSON.parse(localStorage.getItem('sppharma_history') || '[]');

function salvarHistorico(itemName, eanNum, top3Array, sugestaoValor, nossosArray) {
    const registro = {
        id: Date.now(),
        data: new Date().toLocaleString('pt-BR'),
        item: itemName,
        ean: eanNum,
        top3: top3Array.map(t => ({ farmacia: t.farmacia, preco: t.preco, count: t.count })),
        nossos: nossosArray.map(n => ({ preco: n.preco, count: n.count })),
        sugestao: sugestaoValor
    };
    historicoConsultas.unshift(registro);
    if (historicoConsultas.length > 50) historicoConsultas.pop();
    localStorage.setItem('sppharma_history', JSON.stringify(historicoConsultas));
}

function abrirHistorico() {
    document.getElementById('mainHome').style.display = 'none';
    document.body.classList.remove('com-resultado');
    document.getElementById('historyView').style.display = 'block';
    document.getElementById('btnHist').style.display = 'none';
    document.getElementById('btnHome').style.display = 'flex';
    document.getElementById('historySearch').value = "";
    renderHistorico();
}

function fecharHistorico() {
    document.getElementById('historyView').style.display = 'none';
    document.getElementById('mainHome').style.display = '';
    if (document.getElementById('results').style.display === 'block') document.body.classList.add('com-resultado');
    document.getElementById('btnHome').style.display = 'none';
    document.getElementById('btnHist').style.display = 'flex';
}

function limparAnalise() {
    document.getElementById('dados').value = '';
    document.getElementById('results').style.display = 'none';
    document.body.classList.remove('com-resultado');
    analiseAtual = null;
    document.getElementById('btnPdf').style.display = 'none';
    document.getElementById('currentEanTag').style.display = 'none';
    document.getElementById('dados').focus();
}

function limparHistorico() {
    if (confirm('Tem certeza que deseja apagar todo o histórico de buscas?')) {
        historicoConsultas = [];
        localStorage.setItem('sppharma_history', JSON.stringify(historicoConsultas));
        renderHistorico();
    }
}

function renderHistorico() {
    const grid = document.getElementById('historyGrid');
    let query = document.getElementById('historySearch').value.toLowerCase().trim();
    let dadosFiltrados = query ? historicoConsultas.filter(h => (h.item && h.item.toLowerCase().includes(query)) || (h.ean && h.ean.includes(query))) : historicoConsultas;

    if (dadosFiltrados.length === 0) {
        grid.innerHTML = '<p style="color:var(--text-muted); grid-column:1/-1; text-align:center; font-size:1.1rem;">Nenhum resultado.</p>';
        document.querySelector('#historyView button[onclick="limparHistorico()"]').style.display = 'none';
        return;
    }

    document.querySelector('#historyView button[onclick="limparHistorico()"]').style.display = 'flex';

    grid.innerHTML = '';
    dadosFiltrados.forEach(h => {
        let rows = h.top3.map((t, idx) => {
            let countLabel = t.count ? ` <span style="font-size:0.75rem; display:inline-block; font-weight:600; color:var(--text-main); background:var(--glass-bg); border: 1px solid var(--glass-border); padding:0.1rem 0.5rem; border-radius:12px; margin-left:0.5rem; transform: translateY(-1px);">🔥 ${t.count}x</span>` : '';
            return `
                    <div class="history-row">
                        <span class="history-row-pharma">${idx + 1}º ${escapar(t.farmacia)}${countLabel}</span>
                        <span class="history-row-price">R$ ${t.preco.toFixed(2).replace('.', ',')}</span>
                    </div>`
        }).join('');

        // Consultas antigas não possuem 'nossos'
        rows += (h.nossos || []).map((n, idx) => `
                    <div class="history-row">
                        <span class="history-row-pharma">★ Nosso ${idx + 1}º (${n.count}x)</span>
                        <span class="history-row-price">R$ ${formatarPreco(n.preco)}</span>
                    </div>`).join('');

        let suggestStr = `R$ ${h.sugestao.toFixed(2).replace('.', ',')}`;
        let eanHtml = h.ean ? `<span class="history-ean-tag">EAN: ${escapar(h.ean)}</span>` : '';

        grid.innerHTML += `
                    <div class="history-card">
                        <div class="history-date"><span>${h.data}</span>${eanHtml}</div>
                        <div class="history-title">${escapar(h.item)}</div>
                        <div class="history-top3">${rows}</div>
                        <div class="history-suggested">Sugestão: ${suggestStr}</div>
                    </div>`;
    });
}

// ALGORITMOS NÚCLEO
function escapar(texto) {
    return String(texto).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function formatarPreco(valor) {
    return valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// Maior final ,49 ou ,99 estritamente abaixo do preço (em centavos, sem erro de arredondamento)
function aplicarPrecoPsicologico(preco) {
    const centavos = Math.round(preco * 100);
    const base = Math.floor(centavos / 100) * 100;
    const alvo = [base + 99, base + 49, base - 1].find(c => c > 0 && c < centavos);
    return (alvo || Math.max(1, centavos - 1)) / 100;
}

// REGRA DE DECISÃO: o alvo é sempre o final ,49 ou ,99 logo abaixo do 1º em aparições
const DIFERENCA_PARA_SUBIR = 4; // % abaixo do 1º a partir da qual sugere subir

function decidirPreco(nosso, referencia) {
    const n = Math.round(nosso * 100);
    const r = Math.round(referencia * 100);
    const alvo = aplicarPrecoPsicologico(referencia);
    const a = Math.round(alvo * 100);
    if (n >= r) return { acao: 'baixar', texto: `Baixar para R$ ${formatarPreco(alvo)}` };
    if ((r - n) * 100 >= r * DIFERENCA_PARA_SUBIR && a > n) return { acao: 'subir', texto: `Subir para R$ ${formatarPreco(alvo)}` };
    return { acao: 'manter', texto: 'Manter' };
}

function ehNossaRede(nome) {
    if (!nome) return false;
    const normalized = normalizarNome(nome);
    if (normalized === "GRUPO DPSP") return false; // Drogaria São Paulo é concorrente
    if (normalized === "REDE DE FARMÁCIAS SÃO PAULO") return true;
    const upper = nome.toUpperCase();
    return upper.includes("SÃO PAULO") || upper.includes("SAO PAULO") || upper.includes("FARMAPAULO") || upper.includes("FARMA PAULO");
}

function normalizarNome(nome) {
    const regras = {
        "RAIA": "RD SAÚDE",
        "DROGA RAIA": "RD SAÚDE",
        "DROGARIA RAIA": "RD SAÚDE",
        "DROGASIL": "RD SAÚDE",
        "RD SAUDE": "RD SAÚDE",
        "RD SAÚDE": "RD SAÚDE",
        "RAIA DROGASIL": "RD SAÚDE",
        "DROGARIA SÃO PAULO": "GRUPO DPSP",
        "DROGARIA SAO PAULO": "GRUPO DPSP",
        "DROGARIAS SÃO PAULO": "GRUPO DPSP",
        "DROGARIAS SAO PAULO": "GRUPO DPSP",
        "DROGARIAS PACHECO": "GRUPO DPSP",
        "PACHECO": "GRUPO DPSP",
        "DPSP": "GRUPO DPSP",
        "REDE DE FARMÁCIAS SÃO PAULO": "REDE DE FARMÁCIAS SÃO PAULO",
        "REDE DE FARMACIAS SAO PAULO": "REDE DE FARMÁCIAS SÃO PAULO",
        "FARMÁCIAS SÃO PAULO": "REDE DE FARMÁCIAS SÃO PAULO",
        "FARMACIAS SAO PAULO": "REDE DE FARMÁCIAS SÃO PAULO",
        "FARMACIA SAO PAULO": "REDE DE FARMÁCIAS SÃO PAULO",
        "FARMÁCIA SÃO PAULO": "REDE DE FARMÁCIAS SÃO PAULO",
        "REDE SAO PAULO": "REDE DE FARMÁCIAS SÃO PAULO",
        "REDE SÃO PAULO": "REDE DE FARMÁCIAS SÃO PAULO",
        "FARMAPAULO": "REDE DE FARMÁCIAS SÃO PAULO",
        "FARMA PAULO": "REDE DE FARMÁCIAS SÃO PAULO",
        "FARMACIAS FARMAPAULO": "REDE DE FARMÁCIAS SÃO PAULO",
        "FARMÁCIAS FARMAPAULO": "REDE DE FARMÁCIAS SÃO PAULO",
        "FARMAPAULO LTDA": "REDE DE FARMÁCIAS SÃO PAULO",
        "PAGUE MENOS": "GRUPO PAGUE MENOS",
        "EXTRAFARMA": "GRUPO PAGUE MENOS",
        "SÃO JOÃO": "FARMÁCIAS SÃO JOÃO",
        "SAO JOAO": "FARMÁCIAS SÃO JOÃO",
        "FARMÁCIAS SÃO JOÃO": "FARMÁCIAS SÃO JOÃO",
        "FARMACIAS SAO JOAO": "FARMÁCIAS SÃO JOÃO",
        "BRAIR": "FARMÁCIAS SÃO JOÃO",
        "PANVEL": "PANVEL",
        "FARMÁCIAS PANVEL": "PANVEL",
        "DIMED": "PANVEL",
        "NISSEI": "FARMÁCIAS NISSEI",
        "FARMÁCIAS NISSEI": "FARMÁCIAS NISSEI",
        "FARMACIAS NISSEI": "FARMÁCIAS NISSEI",
        "ARAUJO": "DROGARIA ARAUJO",
        "DROGARIA ARAUJO": "DROGARIA ARAUJO",
        "DROGAL": "DROGAL",
        "ULTRAFARMA": "ULTRAFARMA",
        "ULTRAFARMA POPULAR": "ULTRAFARMA",
        "REDEPHARMA": "REDEPHARMA",
        "INDIANA": "FARMÁCIA INDIANA",
        "FARMÁCIA INDIANA": "FARMÁCIA INDIANA",
        "SANTA MARTA": "SANTA MARTA",
        "GLOBO": "FARMÁCIAS GLOBO",
        "FARMÁCIAS GLOBO": "FARMÁCIAS GLOBO",
        "FARMA CONDE": "FARMA CONDE",
        "CONDE": "FARMA CONDE",
        "VENANCIO": "DROGARIAS VENANCIO",
        "DROGARIAS VENANCIO": "DROGARIAS VENANCIO",
        "ROSÁRIO": "DROGARIA ROSÁRIO",
        "ROSARIO": "DROGARIA ROSÁRIO",
        "DROGARIA ROSÁRIO": "DROGARIA ROSÁRIO",
        "PERMANENTE": "FARMÁCIA PERMANENTE",
        "FARMÁCIA PERMANENTE": "FARMÁCIA PERMANENTE",
        "POUPE JÁ": "POUPE JÁ",
        "POUPE JA": "POUPE JÁ",
        "FARMAÚTIL": "FARMAÚTIL",
        "FARMAUTIL": "FARMAÚTIL",
        "MORIFARMA": "MORIFARMA",
        "VALE VERDE": "VALE VERDE",
        "MAXFARMA": "MAXFARMA",
        "UNIPREÇO": "UNIPREÇO",
        "UNIPRECO": "UNIPREÇO",
        "FLEMING": "FARMÁCIAS FLEMING",
        "BRAVA": "FARMÁCIAS BRAVA",
        "FARMÁCIAS BRAVA": "FARMÁCIAS BRAVA",
        "CATARINENSE": "FARMÁCIA CATARINENSE",
        "FARMÁCIA CATARINENSE": "FARMÁCIA CATARINENSE",
        "SANTO REMÉDIO": "SANTO REMÉDIO",
        "SANTO REMEDIO": "SANTO REMÉDIO",
        "FLEXFARMA": "FLEXFARMA",
        "FARMABEM": "FARMABEM",
        "MINAS BRASIL": "FARMÁCIAS MINAS BRASIL",
        "SÃO RAFAEL": "FARMÁCIAS SÃO RAFAEL",
        "SAO RAFAEL": "FARMÁCIAS SÃO RAFAEL",
        "IGUATEMI": "FARMÁCIAS IGUATEMI",
        "TODO DIA": "FARMÁCIA TODO DIA",
        "PREÇO POPULAR": "PREÇO POPULAR",
        "PRECO POPULAR": "PREÇO POPULAR"
    };

    let n = nome.toUpperCase();
    const chaves = Object.keys(regras).sort((a, b) => b.length - a.length);

    for (let chave of chaves) {
        if (n.includes(chave)) return regras[chave];
    }
    return nome;
}

let relatorioAtualNome = "Analítica - Farmácias São Paulo";

function exportarPDF() {
    let tituloOriginal = document.title;
    // O navegador utiliza a tag <title> atual como nome primário do arquivo de PDF
    document.title = relatorioAtualNome;
    window.print();
    // Retorna o título ao padrão após renderização local
    setTimeout(() => { document.title = tituloOriginal; }, 2000);
}

// ALVO EDITÁVEL
let analiseAtual = null;

function lerPreco(texto) {
    let t = texto.replace(/R\$|\s/g, '');
    if (t.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
    if (!/^\d+(\.\d{0,2})?$/.test(t)) return null;
    const valor = parseFloat(t);
    return valor > 0 ? valor : null;
}

// Compara 'nosso' com 'outro': (outro - nosso) / outro
function comparar(nosso, outro) {
    const dif = Math.round(outro * 100) - Math.round(nosso * 100);
    if (dif === 0) return { classe: 'igual', texto: 'mesmo preço' };
    const pct = Math.abs(dif) / Math.round(outro * 100) * 100;
    const pctTexto = pct < 0.1 ? 'menos de 0,1%' : pct.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
    return { classe: dif > 0 ? 'barato' : 'caro', texto: `${pctTexto} mais ${dif > 0 ? 'barato' : 'caro'}` };
}

function atualizarComparacoes() {
    const alvo = lerPreco(document.getElementById('suggestedPrice').value);
    const resumo = document.getElementById('targetDiff');
    document.querySelectorAll('#topCards .rank-diff').forEach((el, i) => {
        const c = alvo ? comparar(alvo, analiseAtual.top3[i].preco) : { classe: 'igual', texto: '—' };
        el.className = 'rank-diff ' + c.classe;
        el.textContent = c.texto;
    });

    const referencia = analiseAtual.referencia;
    if (!referencia) {
        resumo.className = 'target-diff igual';
        resumo.textContent = 'Sem concorrente para comparar';
    } else if (!alvo) {
        resumo.className = 'target-diff caro';
        resumo.textContent = 'Digite um valor válido';
    } else {
        const c = comparar(alvo, referencia.preco);
        resumo.className = 'target-diff ' + c.classe;
        resumo.textContent = `${c.texto} ${c.classe === 'igual' ? 'do' : 'que o'} 1º (${referencia.farmacia} R$ ${formatarPreco(referencia.preco)})`;
    }
    document.getElementById('resetTarget').style.visibility = referencia && alvo !== analiseAtual.sugerido ? 'visible' : 'hidden';
    return alvo;
}

function editarAlvo() {
    if (!analiseAtual) return;
    const alvo = atualizarComparacoes();
    if (!alvo) return;
    analiseAtual.alvo = alvo;
    const registro = historicoConsultas.find(h => h.id === analiseAtual.registroId);
    if (registro) {
        registro.sugestao = alvo;
        localStorage.setItem('sppharma_history', JSON.stringify(historicoConsultas));
    }
}

function definirAlvo(valor) {
    document.getElementById('suggestedPrice').value = formatarPreco(valor);
    editarAlvo();
}

function restaurarAlvo() {
    if (analiseAtual && analiseAtual.sugerido) definirAlvo(analiseAtual.sugerido);
}

function analisar() {
    const texto = document.getElementById('dados').value;

    if (!texto.trim()) { alert("Por favor, cole os dados para analisar."); return; }

    let eanCapturado = "";
    let eanMatches = texto.match(/\b\d{8,14}\b/g);
    if (eanMatches && eanMatches.length > 0) eanCapturado = eanMatches[0];

    const linhas = texto.split('\n').map(l => l.trim()).filter(l => l !== '');
    const entries = [];

    let nomeProdutoCapturado = "Produto Desconhecido";
    let produtoJáCapturado = false;

    for (let i = 0; i < linhas.length; i++) {
        let linha = linhas[i];
        let match = linha.match(/^R\$\s*([\d.]+(?:,\d+)?)$/);

        if (match) {
            let precoStr = match[1].replace(/\./g, '').replace(',', '.');
            let preco = parseFloat(precoStr);

            if (!produtoJáCapturado && (i + 1) < linhas.length) {
                nomeProdutoCapturado = linhas[i + 1];
                produtoJáCapturado = true;
            }

            let farmaciaOriginal = "";
            if (i + 2 < linhas.length) farmaciaOriginal = linhas[i + 2];

            entries.push({ preco: preco, farmaciaOriginal: farmaciaOriginal, farmacia: normalizarNome(farmaciaOriginal) });
        }
    }

    if (entries.length === 0) { alert("Não foram identificados blocos de preços válidos."); return; }

    const freqMap = {};
    entries.forEach(e => {
        let key = e.farmacia + '|' + e.preco;
        if (!freqMap[key]) freqMap[key] = { farmacia: e.farmacia, preco: e.preco, count: 0, original: e.farmaciaOriginal };
        freqMap[key].count++;
    });

    let grouped = Object.values(freqMap);
    grouped.sort((a, b) => a.preco - b.preco);

    let ignorados = [];
    if (grouped.length > 2 && grouped[0].count === 1) ignorados.push(grouped.shift());
    if (grouped.length > 2 && grouped[grouped.length - 1].count === 1) ignorados.push(grouped.pop());

    // Ordenar todos os itens agrupados por frequência descendente e depois preço ascendente
    grouped.sort((a, b) => b.count - a.count || a.preco - b.preco);

    // Filtrar a nossa própria rede para que o TOP 3 contenha APENAS CONCORRENTES
    const concorrentesGrouped = grouped.filter(item => !ehNossaRede(item.farmacia) && !ehNossaRede(item.original));

    // Cada rede ocupa uma posição, com o seu preço mais recorrente
    const porRede = new Map();
    concorrentesGrouped.forEach(item => { if (!porRede.has(item.farmacia)) porRede.set(item.farmacia, item); });
    const top3 = [...porRede.values()].slice(0, 3);

    // A referência é sempre o 1º em aparições (o objetivo não é ser o mais barato)
    const referencia = top3[0] || null;

    const topCards = document.getElementById('topCards');
    topCards.innerHTML = '';

    if (top3.length === 0) {
        topCards.innerHTML = '<p style="color:var(--text-muted); grid-column:1/-1; text-align:center; padding:2rem;">Nenhum concorrente direto encontrado nos dados fornecidos.</p>';
    } else {
        topCards.innerHTML = top3.map((item, index) => `
            <div class="rank-row${index === 0 ? ' first' : ''}">
                <span class="rank-pos">${index + 1}º</span>
                <span class="rank-name" title="${escapar(item.farmacia)}">${escapar(item.farmacia)}</span>
                <span class="rank-price">R$ ${formatarPreco(item.preco)}</span>
                <span class="rank-count">${item.count}x</span>
                <span class="rank-diff"></span>
            </div>`).join('');
    }

    // Nossos 3 preços mais recorrentes, sem passar pelo corte de extremos
    const nossosMap = {};
    entries.filter(e => ehNossaRede(e.farmaciaOriginal)).forEach(e => {
        if (!nossosMap[e.preco]) nossosMap[e.preco] = { preco: e.preco, count: 0 };
        nossosMap[e.preco].count++;
    });
    const nossos = Object.values(nossosMap).sort((a, b) => b.count - a.count || a.preco - b.preco).slice(0, 3);

    document.getElementById('ownRef').textContent = referencia ? `x 1º lugar: ${referencia.farmacia} R$ ${formatarPreco(referencia.preco)}` : '';
    document.getElementById('ownPrices').innerHTML = nossos.length === 0
        ? '<div class="rank-empty">Sem registro nosso nesta busca</div>'
        : nossos.map((n, index) => {
            const c = referencia ? comparar(n.preco, referencia.preco) : { classe: 'igual', texto: '—' };
            const d = referencia ? decidirPreco(n.preco, referencia.preco) : null;
            return `
            <div class="rank-row own">
                <span class="rank-pos">★</span>
                <span class="rank-name">${index + 1}º</span>
                <span class="rank-price">R$ ${formatarPreco(n.preco)}</span>
                <span class="rank-count">${n.count}x</span>
                <span class="rank-diff ${c.classe}">${c.texto}</span>
                ${d ? `<span class="rank-action ${d.acao}">${d.texto}</span>` : ''}
            </div>`;
        }).join('');

    relatorioAtualNome = nomeProdutoCapturado + (eanCapturado ? ` - ${eanCapturado}` : "");

    let eanTag = document.getElementById('currentEanTag');
    eanTag.innerText = "EAN: " + eanCapturado;
    eanTag.style.display = eanCapturado ? "inline-block" : "none";

    const campoAlvo = document.getElementById('suggestedPrice');
    let sugerido = null;
    let orientacao = 'Sem concorrente para sugerir um preço.';
    if (referencia) {
        sugerido = aplicarPrecoPsicologico(referencia.preco);
        orientacao = Math.round(referencia.preco * 100) > 49 ? 'Final ,49 ou ,99 logo abaixo do 1º lugar.' : 'R$ 0,01 abaixo do 1º lugar.';
    }
    document.getElementById('targetAction').textContent = orientacao;
    analiseAtual = { top3: top3, referencia: referencia, sugerido: sugerido, alvo: sugerido, registroId: null };
    campoAlvo.disabled = !sugerido;

    if (sugerido) {
        // Repetir a mesma consulta em menos de 5s substitui o registro em vez de duplicar
        const ultimo = historicoConsultas[0];
        if (ultimo && ultimo.item === nomeProdutoCapturado && ultimo.ean === eanCapturado && Date.now() - ultimo.id <= 5000) historicoConsultas.shift();
        salvarHistorico(nomeProdutoCapturado, eanCapturado, top3, sugerido, nossos);
        analiseAtual.registroId = historicoConsultas[0].id;
        definirAlvo(sugerido);
    } else {
        campoAlvo.value = '';
        atualizarComparacoes();
    }

    ignorados = ignorados.filter(ig => !ehNossaRede(ig.original)); // os nossos preços continuam visíveis
    let ignoredMsg = document.getElementById('ignoredMsg');
    if (ignorados.length > 0) {
        let msg = ignorados.map(ig => `${escapar(ig.farmacia)} (R$ ${ig.preco.toFixed(2).replace('.', ',')})`).join(', ');
        ignoredMsg.innerHTML = `<li>Extremos cortados: ${msg}.</li>`;
    } else {
        ignoredMsg.innerHTML = `<li>Nenhum preço de concorrente removido.</li>`;
    }

    document.getElementById('results').style.display = 'block';
    document.getElementById('btnPdf').style.display = 'flex';
    document.body.classList.add('com-resultado');

    const campo = document.getElementById('dados');
    if (window.matchMedia('(min-width: 1100px)').matches) {
        // Texto selecionado: o próximo Ctrl+V substitui o anterior
        campo.focus({ preventScroll: true });
        campo.select();
        campo.scrollTop = 0;
        window.scrollTo(0, 0);
    } else {
        campo.blur();
        document.getElementById('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

// ENTER no campo de dados gera a análise (Shift+Enter continua quebrando linha)
document.getElementById('dados').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
    e.preventDefault();
    if (!e.repeat) analisar();
});

const campoAlvoEl = document.getElementById('suggestedPrice');
campoAlvoEl.addEventListener('input', editarAlvo);
campoAlvoEl.addEventListener('focus', () => campoAlvoEl.select());
campoAlvoEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') campoAlvoEl.blur(); });
// Ao sair do campo, formata o valor (ou volta ao último válido)
campoAlvoEl.addEventListener('blur', () => { if (analiseAtual && analiseAtual.alvo) definirAlvo(analiseAtual.alvo); });
