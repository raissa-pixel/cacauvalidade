// api.js - Servidor Backend
const express = require('express');
const cors = require('cors');
const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

// Endpoint para Visão Computacional (Auditoria por Foto)
app.post('/api/auditar-foto', async (req, res) => {
  try {
    const { imagemBase64 } = req.body;
    if (!imagemBase64) return res.status(400).json({ error: 'Imagem não fornecida.' });

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model: "gpt-4o",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: "Identifique os chocolates da Cacau Show na foto e retorne APENAS um JSON no formato: [{\"produto\": \"Nome\", \"qtd\": 0}]" },
              { type: "image_url", image_url: { url: imagemBase64 } }
            ]
          }
        ],
        temperature: 0.2
      })
    });

    const data = await response.json();
    const contagemIA = JSON.parse(data.choices[0].message.content);
    return res.json({ sucesso: true, dados: contagemIA });

  } catch (error) {
    return res.status(500).json({ error: 'Erro ao processar visão computacional.' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Servidor rodando com segurança na porta ${PORT}`));