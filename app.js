const { createClient } = supabase;

const SUPABASE_URL = 'https://towavxeajasatiilsxot.supabase.co';
const SUPABASE_KEY = 'sb_publishable_ZR1nC8RC_YXujQwqMJg_-Q_8wtxlbbK';

const db = createClient(SUPABASE_URL, SUPABASE_KEY);

let loteFefoAtual = null;

// NAVEGAÇÃO ENTRE ABAS
function nav(tabId, el) {
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
  document.getElementById(tabId).classList.add('active');
  if (el) el.classList.add('active');

  if (tabId === 'tab-dash') carregarDashboard();
  if (tabId === 'tab-produtos') carregarProdutosDB();
  if (tabId === 'tab-lotes') carregarSelectLotes();
  if (tabId === 'tab-historico') carregarLogs();
}

// REGISTRO DE AUDITORIA
async function registrarLog(tipo, produto, lote, qtd, motivo) {
  await db.from('logs').insert([{
    data_hora: new Date().toLocaleString('pt-BR'),
    tipo,
    produto,
    lote,
    qtd,
    motivo
  }]);
}

// CARREGAR DASHBOARD PRINCIPAL (RELACIONAMENTO AUTOMÁTICO)
async function carregarDashboard() {
  const tb = document.getElementById('tb-dashboard');
  if (!tb) return;
  
  tb.innerHTML = `<tr><td colspan="7" style="text-align:center;">Carregando estoque...</td></tr>`;

  // Busca lotes e junta com a tabela de produtos
  const { data: lotes, error } = await db
    .from('lotes')
    .select('id, ean, lote, validade, qtd, produtos(nome)');

  if (error) {
    console.error(error);
    tb.innerHTML = `<tr><td colspan="7" style="text-align:center; color:red;">Erro ao carregar dados. Veja o console.</td></tr>`;
    return;
  }

  tb.innerHTML = '';
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);

  let totalQtd = 0, critico = 0, vencidos = 0;

  if (!lotes || lotes.length === 0) {
    tb.innerHTML = `<tr><td colspan="7" style="text-align:center;">Nenhum lote registrado no momento.</td></tr>`;
    document.getElementById('st-total').innerText = '0';
    document.getElementById('st-critico').innerText = '0';
    document.getElementById('st-vencidos').innerText = '0';
    return;
  }

  // Ordenação FEFO (A vencer mais cedo primeiro)
  lotes.sort((a, b) => new Date(a.validade) - new Date(b.validade));

  for (const item of lotes) {
    const nomeProd = item.produtos ? item.produtos.nome : 'Produto Sem Nome';
    const venc = new Date(item.validade + 'T00:00:00');
    const diffDias = Math.ceil((venc - hoje) / (1000 * 60 * 60 * 24));

    // Remoção Automática de Vencidos
    if (diffDias < 0) {
      await db.from('lotes').delete().eq('id', item.id);
      await registrarLog('BAIXA AUTOMÁTICA', nomeProd, item.lote, item.qtd, 'Produto Vencido');
      vencidos++;
      continue;
    }

    totalQtd += item.qtd;

    let badge = `<span class="badge badge-ok">${diffDias} dias restantes</span>`;
    if (diffDias <= 7) {
      badge = `<span class="badge badge-warning">Atenção: ${diffDias} dias</span>`;
      critico++;
    }

    const dataFormatada = item.validade.split('-').reverse().join('/');

    tb.innerHTML += `<tr>
      <td><code>${item.ean}</code></td>
      <td><strong>${nomeProd}</strong></td>
      <td>${item.lote}</td>
      <td><strong>${dataFormatada}</strong></td>
      <td><strong>${item.qtd}</strong> un</td>
      <td>${badge}</td>
      <td><button class="btn btn-danger" onclick="deletarLote(${item.id})">Remover</button></td>
    </tr>`;
  }

  document.getElementById('st-total').innerText = totalQtd;
  document.getElementById('st-critico').innerText = critico;
  document.getElementById('st-vencidos').innerText = vencidos;
}

// CADASTRAR PRODUTO NO CATÁLOGO
async function salvarProdutoDB() {
  const sku = document.getElementById('db-sku').value.trim();
  const ean = document.getElementById('db-ean').value.trim();
  const nome = document.getElementById('db-nome').value.trim();
  const qtdInicial = parseInt(document.getElementById('db-qtd').value) || 0;
  const validade = document.getElementById('db-validade').value;

  if (!ean || !nome || !validade) {
    return alert('Preencha os campos obrigatórios: EAN, Nome e Data de Validade!');
  }

  // 1. Inserir ou atualizar produto
  const { error: errProd } = await db.from('produtos').upsert([{ ean, sku, nome }], { onConflict: 'ean' });
  if (errProd) return alert('Erro ao salvar produto: ' + errProd.message);

  // 2. Inserir lote inicial
  const { error: errLote } = await db.from('lotes').insert([{
    ean,
    lote: 'LOTE-INICIAL',
    validade,
    qtd: qtdInicial
  }]);

  if (errLote) return alert('Erro ao registrar lote: ' + errLote.message);

  await registrarLog('CADASTRO', nome, 'LOTE-INICIAL', qtdInicial, 'Novo Produto + Validade');

  document.getElementById('db-sku').value = '';
  document.getElementById('db-ean').value = '';
  document.getElementById('db-nome').value = '';
  document.getElementById('db-qtd').value = '1';
  document.getElementById('db-validade').value = '';

  alert('Produto e lote registrados com sucesso!');
  nav('tab-dash', document.querySelectorAll('.nav-item')[0]);
}

// REGISTRAR NOVO LOTE
async function salvarLote() {
  const ean = document.getElementById('lote-select-prod').value;
  const lote = document.getElementById('lote-num').value.trim();
  const validade = document.getElementById('lote-val').value;
  const qtd = parseInt(document.getElementById('lote-qtd').value);

  if (!ean || !lote || !validade || !qtd) {
    return alert('Preencha todos os campos do lote!');
  }

  const { data: prod } = await db.from('produtos').select('nome').eq('ean', ean).single();

  const { error } = await db.from('lotes').insert([{ ean, lote, validade, qtd }]);
  
  if (error) return alert('Erro ao salvar lote: ' + error.message);

  await registrarLog('ENTRADA', prod ? prod.nome : ean, lote, qtd, 'Entrada Manual');

  document.getElementById('lote-num').value = '';
  document.getElementById('lote-qtd').value = '1';
  document.getElementById('lote-val').value = '';

  alert('Lote registrado!');
  nav('tab-dash', document.querySelectorAll('.nav-item')[0]);
}

// EXCLUIR LOTE
async function deletarLote(id) {
  if (confirm('Deseja excluir este lote?')) {
    await db.from('lotes').delete().eq('id', id);
    await carregarDashboard();
  }
}

// CARREGAR CATÁLOGO
async function carregarProdutosDB() {
  const { data: prods } = await db.from('produtos').select('*');
  const tb = document.getElementById('tb-produtos-db');
  if (!tb) return;
  tb.innerHTML = '';

  prods.forEach(p => {
    tb.innerHTML += `<tr>
      <td><code>${p.sku || '-'}</code></td>
      <td><code>${p.ean}</code></td>
      <td><strong>${p.nome}</strong></td>
      <td><button class="btn btn-danger" onclick="deletarProduto('${p.ean}')">Excluir</button></td>
    </tr>`;
  });
}

// EXCLUIR PRODUTO E SEUS LOTES
async function deletarProduto(ean) {
  if (confirm(`Remover produto ${ean} e todos os seus lotes?`)) {
    await db.from('produtos').delete().eq('ean', ean);
    await carregarProdutosDB();
    await carregarDashboard();
  }
}

// CARREGAR SELECT DA TELA DE LOTES
async function carregarSelectLotes() {
  const { data: prods } = await db.from('produtos').select('ean, nome');
  const sel = document.getElementById('lote-select-prod');
  if (!sel) return;
  sel.innerHTML = '';

  if (!prods || prods.length === 0) {
    sel.innerHTML = `<option value="">Nenhum produto cadastrado</option>`;
    return;
  }

  prods.forEach(p => {
    sel.innerHTML += `<option value="${p.ean}">${p.nome} (${p.ean})</option>`;
  });
}

// HISTÓRICO DE LOGS
async function carregarLogs() {
  const { data: logs } = await db.from('logs').select('*').order('id', { ascending: false });
  const tb = document.getElementById('tb-logs');
  if (!tb) return;
  tb.innerHTML = '';

  logs.forEach(l => {
    tb.innerHTML += `<tr>
      <td>${l.data_hora}</td>
      <td><strong>${l.tipo}</strong></td>
      <td>${l.produto}</td>
      <td>${l.lote || '-'}</td>
      <td>${l.qtd}</td>
      <td>${l.motivo || '-'}</td>
    </tr>`;
  });
}

// INICIALIZAÇÃO
document.addEventListener('DOMContentLoaded', () => {
  carregarDashboard();
});