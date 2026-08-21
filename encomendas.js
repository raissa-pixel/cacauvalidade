// encomendas.js - Módulo de Gestão de Encomendas
(function() {
  window.EncomendasModule = {
    
    // Cadastrar nova encomenda no Supabase
    salvar: async function(supabase, dados) {
      const { data, error } = await supabase
        .from('encomendas')
        .insert([{
          cliente_nome: dados.nome,
          cliente_telefone: dados.telefone,
          campanha: dados.campanha,
          data_retirada: dados.dataRetirada,
          horario_retirada: dados.horario,
          produtos: dados.produtos,
          valor_total: dados.valorTotal,
          valor_sinal: dados.valorSinal,
          status_pagamento: dados.valorSinal >= dados.valorTotal ? 'Totalmente Pago' : (dados.valorSinal > 0 ? 'Sinal Pago' : 'Pendente')
        }]);

      if (error) throw new Error(error.message);
      return data;
    },

    // Buscar encomendas por proximidade de data para enviar lembretes
    verificarLembretesProximos: async function(supabase, diasAntecedencia = 2) {
      const dataAlvo = new Date();
      dataAlvo.setDate(dataAlvo.getDate() + diasAntecedencia);
      const dataFormatada = dataAlvo.toISOString().split('T')[0];

      const { data, error } = await supabase
        .from('encomendas')
        .select('*')
        .eq('data_retirada', dataFormatada)
        .neq('status_encomenda', 'Entregue');

      if (error) {
        console.error("Erro ao buscar lembretes:", error);
        return [];
      }

      return data || [];
    },

    // Gerar link formatado do WhatsApp com o lembrete de retirada
    gerarLinkWhatsAppLembrete: function(encomenda) {
      const telefoneLimpo = encomenda.cliente_telefone.replace(/\D/g, '');
      const valorRestante = (encomenda.valor_total - encomenda.valor_sinal).toFixed(2);
      
      const texto = `Olá, *${encomenda.cliente_nome}*! 👋\n\n` +
        `Passando para lembrar que sua encomenda de *${encomenda.campanha}* está agendada para retirada!\n\n` +
        `📅 *Data:* ${encomenda.data_retirada.split('-').reverse().join('/')}\n` +
        `⏰ *Horário:* ${encomenda.horario_retirada || 'Horário Comercial'}\n` +
        `💰 *Saldo a pagar na retirada:* R$ ${valorRestante}\n\n` +
        `Caso precise ajustar o horário, nos avise por aqui! 🍫`;

      return `https://api.whatsapp.com/send?phone=55${telefoneLimpo}&text=${encodeURIComponent(texto)}`;
    }
  };
})();