const START_DATE = process.env.SISCOM_START_DATE || '2026-12-21';

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) {
    throw new Error('SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY não configuradas na Vercel.');
  }
  return { url, key };
}

async function sbFetch(path, options = {}) {
  const { url, key } = getSupabaseConfig();
  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    'User-Agent': 'realize-pedidos-api/1.0',
    ...(options.headers || {}),
  };
  const res = await fetch(`${url}/rest/v1/${path}`, {
    ...options,
    headers,
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Supabase (${res.status}): ${text}`);
  }
  return text ? JSON.parse(text) : null;
}

function inferCategory(text) {
  const s = (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
  if (/(ACM|FACHADA|TOTEM|LETRA|LUMINOSO|ESTRUTURA)/.test(s)) return 'Fachada & ACM';
  if (/(LONA|BANNER|FAIXA|BACKLIGHT)/.test(s)) return 'Lona & Banner';
  if (/(ADESIVO|VINIL|PLOTAGEM|ENVELOP|PERFURA|ETIQUETA)/.test(s)) return 'Adesivo & Plotagem';
  if (/(ACRIL|MDF|LASER|CAKE|TROFEU|CHAVEIRO|PS\b)/.test(s)) return 'Acrílico & MDF (Laser)';
  if (/(PLACA|SINALIZ|PIX|DISPLAY|PVC|FORRO|REFLETOR)/.test(s)) return 'Placas & Sinalização';
  return 'Brindes';
}

function mapPaymentMethod(forma) {
  const s = (forma || '').toUpperCase();
  if (s.includes('PIX')) return 'PIX';
  if (s.includes('CART') || s.includes('CRED') || s.includes('DEB')) return 'Cartão';
  if (s.includes('BOLET')) return 'Boleto';
  if (s.includes('DINH') || s.includes('AVISTA') || s.includes('A VISTA')) return 'Dinheiro';
  return 'PIX';
}

function formatDimensions(itens) {
  if (!itens || itens.length === 0) return 'Ver detalhes na OS';
  const parts = itens.slice(0, 2).map((it) => {
    const alt = Number(it.altura || 0);
    const lar = Number(it.largura || 0);
    const qtd = Number(it.quantidade || 1);
    const un = (it.unidade || 'UNI').trim();
    if (alt > 0 && lar > 0) {
      const dim = `${alt.toFixed(2).replace('.', ',')} × ${lar.toFixed(2).replace('.', ',')} m`;
      return qtd > 1 ? `${qtd}x (${dim})` : dim;
    }
    return `${qtd} ${un}`;
  });
  if (itens.length > 2) parts.push(`+${itens.length - 2} itens`);
  return parts.join(' • ');
}

function formatTitle(itens, ordem) {
  if (!itens || itens.length === 0) {
    return ordem.situacao || `Ordem de Serviço #${ordem.numero}`;
  }
  const uniqueNames = [...new Set(itens.map((i) => (i.descricao || '').trim()).filter(Boolean))];
  if (uniqueNames.length === 0) return `Ordem de Serviço #${ordem.numero}`;
  if (uniqueNames.length === 1) return uniqueNames[0];
  return `${uniqueNames[0]} + ${uniqueNames.length - 1} item(ns)`;
}

function defaultChecklist(itens) {
  if (itens && itens.length > 0) {
    return itens.slice(0, 6).map((it, idx) => ({
      id: `item-${idx + 1}`,
      text: `${Number(it.quantidade || 1)}x ${(it.descricao || 'Item').trim()}`,
      done: false,
    }));
  }
  return [
    { id: 'step-1', text: 'Conferir arte e medidas', done: false },
    { id: 'step-2', text: 'Produção / acabamento', done: false },
    { id: 'step-3', text: 'Pronto para entrega / instalação', done: false },
  ];
}

function computeStage(ordem, override) {
  const isFinalizadoSiscom = (ordem.controle || '').toUpperCase() === 'F';
  if (isFinalizadoSiscom) {
    // Quando derem baixa no SISCOM, finaliza automaticamente no Kanban
    return 'entregue';
  }
  if (override && override.stage) {
    return override.stage;
  }
  const sit = (ordem.situacao || '').toUpperCase();
  if (ordem.tipo_doc === 'ORCAMENTO' || sit.includes('AGUARDANDO')) {
    return 'orcamento';
  }
  if (sit.includes('PRODU') || sit.includes('ACABAMENTO')) {
    return 'producao';
  }
  if (sit.includes('PRONTO')) {
    return 'pronto';
  }
  return 'fila';
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  try {
    if (req.method === 'GET') {
      const [ordens, overridesRows, manualRows, expenseRows, syncRows] = await Promise.all([
        sbFetch(
          `vw_siscom_ordens?data_entrada=gte.${encodeURIComponent(START_DATE)}&order=numero.desc`
        ),
        sbFetch(`siscom_registros?tabela=eq.KANBAN_OVERRIDE&select=registro_id,dados`),
        sbFetch(`siscom_registros?tabela=eq.KANBAN_MANUAL&select=registro_id,dados`),
        sbFetch(`siscom_registros?tabela=eq.KANBAN_EXPENSE&select=registro_id,dados`),
        sbFetch(`siscom_sync_status?tabela=eq.ORDEM&select=ultima_sync_em,status,total_registros`),
      ]);

      const numeros = (ordens || []).map((o) => o.numero).filter((n) => n != null);
      let itens = [];
      let receber = [];

      if (numeros.length > 0) {
        const inList = `(${numeros.join(',')})`;
        [itens, receber] = await Promise.all([
          sbFetch(`vw_siscom_ordem_itens?numero_ordem=in.${inList}`),
          sbFetch(`vw_siscom_receber?numero_ordem=in.${inList}`),
        ]);
      }

      const itensByOrdem = new Map();
      for (const it of itens || []) {
        const list = itensByOrdem.get(it.numero_ordem) || [];
        list.push(it);
        itensByOrdem.set(it.numero_ordem, list);
      }

      const paidByOrdem = new Map();
      for (const r of receber || []) {
        const paid =
          (r.situacao || '').toUpperCase() === 'P'
            ? Number(r.valor_pago || r.valor || 0)
            : Number(r.valor_pago || 0);
        if (paid > 0) {
          paidByOrdem.set(r.numero_ordem, (paidByOrdem.get(r.numero_ordem) || 0) + paid);
        }
      }

      const overrideMap = new Map();
      for (const row of overridesRows || []) {
        overrideMap.set(row.registro_id, row.dados || {});
      }

      const siscomOrders = [];
      let maxNum = 1395;

      for (const o of ordens || []) {
        if (o.numero && o.numero > maxNum) maxNum = o.numero;
        const id = `siscom-${o.numero}`;
        const ov = overrideMap.get(id) || {};
        if (ov.deleted) continue;

        const osItens = itensByOrdem.get(o.numero) || [];
        const siscomTotal = Number(o.total || 0);
        const siscomPaid = Number(paidByOrdem.get(o.numero) || 0);
        const isFinalizadoSiscom = (o.controle || '').toUpperCase() === 'F';
        const effectivePaid = Math.max(
          siscomPaid,
          Number(ov.paidValue || 0),
          isFinalizadoSiscom && siscomPaid === 0 ? siscomTotal : 0
        );

        const stage = computeStage(o, ov);
        const baseTitle = formatTitle(osItens, o);
        const baseNotesParts = [];
        if (o.situacao) baseNotesParts.push(`Situação SISCOM: ${o.situacao}`);
        if (o.motivo) baseNotesParts.push(o.motivo);
        if (o.obs1) baseNotesParts.push(o.obs1);

        siscomOrders.push({
          id,
          code: `#${o.numero}`,
          createdAt: o.data_entrada || START_DATE,
          dueDate: ov.dueDate || o.data_entrega || o.data_entrada || START_DATE,
          clientName: ov.clientName || o.cliente || 'Cliente não informado',
          clientPhone: ov.clientPhone ?? o.telefone ?? '',
          title: ov.title || baseTitle,
          category: ov.category || inferCategory(baseTitle),
          dimensions: ov.dimensions || formatDimensions(osItens),
          responsible: ov.responsible || o.tecnico || 'Matheus Bezerra',
          stage,
          totalValue: ov.totalValue !== undefined ? Number(ov.totalValue) : siscomTotal,
          paidValue: effectivePaid,
          paymentMethod: ov.paymentMethod || mapPaymentMethod(o.forma_pagamento),
          urgent: Boolean(ov.urgent),
          isPaused: stage === 'parado' ? true : Boolean(ov.isPaused),
          pauseReason: ov.pauseReason || undefined,
          notes: ov.notes !== undefined ? ov.notes : baseNotesParts.join(' • '),
          checklist:
            Array.isArray(ov.checklist) && ov.checklist.length > 0
              ? ov.checklist
              : defaultChecklist(osItens),
        });
      }

      const manualOrders = (manualRows || [])
        .map((r) => r.dados)
        .filter((d) => d && d.id && !d.deleted);

      const expenses = (expenseRows || [])
        .map((r) => r.dados)
        .filter((d) => d && d.id);

      const lastSync = syncRows?.[0]?.ultima_sync_em || null;

      return res.status(200).json({
        orders: [...manualOrders, ...siscomOrders],
        expenses,
        lastSync,
        startDate: START_DATE,
        nextCodeNumber: maxNum + 1,
      });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      const { action } = body;
      const nowIso = new Date().toISOString();

      if (action === 'update_order') {
        const { orderId, patch, fullOrder } = body;
        if (!orderId) return res.status(400).json({ error: 'orderId obrigatório' });

        if (String(orderId).startsWith('siscom-')) {
          const existing = await sbFetch(
            `siscom_registros?tabela=eq.KANBAN_OVERRIDE&registro_id=eq.${encodeURIComponent(orderId)}&select=dados`
          );
          const merged = { ...(existing?.[0]?.dados || {}), ...(patch || {}) };
          await sbFetch('siscom_registros?on_conflict=tabela,registro_id', {
            method: 'POST',
            headers: { Prefer: 'resolution=merge-duplicates' },
            body: JSON.stringify([
              {
                tabela: 'KANBAN_OVERRIDE',
                registro_id: orderId,
                dados: merged,
                conteudo_hash: `ov-${Date.now()}`,
                atualizado_em: nowIso,
              },
            ]),
          });
        } else {
          const existing = await sbFetch(
            `siscom_registros?tabela=eq.KANBAN_MANUAL&registro_id=eq.${encodeURIComponent(orderId)}&select=dados`
          );
          const merged = { ...(existing?.[0]?.dados || fullOrder || {}), ...(patch || {}) };
          await sbFetch('siscom_registros?on_conflict=tabela,registro_id', {
            method: 'POST',
            headers: { Prefer: 'resolution=merge-duplicates' },
            body: JSON.stringify([
              {
                tabela: 'KANBAN_MANUAL',
                registro_id: orderId,
                dados: merged,
                conteudo_hash: `man-${Date.now()}`,
                atualizado_em: nowIso,
              },
            ]),
          });
        }
        return res.status(200).json({ ok: true });
      }

      if (action === 'create_order') {
        const { order } = body;
        if (!order?.id) return res.status(400).json({ error: 'order inválido' });
        await sbFetch('siscom_registros?on_conflict=tabela,registro_id', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify([
            {
              tabela: 'KANBAN_MANUAL',
              registro_id: order.id,
              dados: order,
              conteudo_hash: `man-${Date.now()}`,
              atualizado_em: nowIso,
            },
          ]),
        });
        return res.status(200).json({ ok: true });
      }

      if (action === 'delete_order') {
        const { orderId } = body;
        if (!orderId) return res.status(400).json({ error: 'orderId obrigatório' });
        if (String(orderId).startsWith('siscom-')) {
          await sbFetch('siscom_registros?on_conflict=tabela,registro_id', {
            method: 'POST',
            headers: { Prefer: 'resolution=merge-duplicates' },
            body: JSON.stringify([
              {
                tabela: 'KANBAN_OVERRIDE',
                registro_id: orderId,
                dados: { deleted: true },
                conteudo_hash: `del-${Date.now()}`,
                atualizado_em: nowIso,
              },
            ]),
          });
        } else {
          await sbFetch(
            `siscom_registros?tabela=eq.KANBAN_MANUAL&registro_id=eq.${encodeURIComponent(orderId)}`,
            { method: 'DELETE' }
          );
        }
        return res.status(200).json({ ok: true });
      }

      if (action === 'add_expense') {
        const { expense } = body;
        if (!expense?.id) return res.status(400).json({ error: 'expense inválido' });
        await sbFetch('siscom_registros?on_conflict=tabela,registro_id', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify([
            {
              tabela: 'KANBAN_EXPENSE',
              registro_id: expense.id,
              dados: expense,
              conteudo_hash: `exp-${Date.now()}`,
              atualizado_em: nowIso,
            },
          ]),
        });
        return res.status(200).json({ ok: true });
      }

      if (action === 'remove_expense') {
        const { id } = body;
        if (!id) return res.status(400).json({ error: 'id obrigatório' });
        await sbFetch(
          `siscom_registros?tabela=eq.KANBAN_EXPENSE&registro_id=eq.${encodeURIComponent(id)}`,
          { method: 'DELETE' }
        );
        return res.status(200).json({ ok: true });
      }

      return res.status(400).json({ error: 'Ação inválida.' });
    }

    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Erro interno ao sincronizar com SISCOM.',
    });
  }
}
