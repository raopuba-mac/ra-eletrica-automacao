# RA ERP – candidato de adaptação Cloudflare (produção não habilitada)
- Adaptadores REST nativos: Firestore, verificação Firebase Auth, OAuth de conta de serviço, Supabase e Gemini.
- Nenhuma gravação real: Firestore e armazenamento autorizam mutação somente com transporte de teste em projeto/site sintético.
- Copiloto usa uma única chamada limitada ao Gemini Flash Lite, sem retentativa; envia métricas/status e identificadores anônimos. Os contatos são reanexados localmente. Textos livres/customPrompt e descrições não são enviados nesta versão de privacidade; revisar antes da ativação definitiva para preservar a experiência desejada.
- Testes locais: `node --import tsx --test cloudflare/*.test.mjs` (8 aprovados).
- Emulador real Firebase/Auth do GitHub Actions (branch test/ra-erp-cloudflare-isolado, commit 2829cc6d): 40 requisições Firestore e 9 de Auth exclusivamente locais, login e isolamento, transação financeira e bloqueio de duplicidade, aprovação/exclusão fictícia de depoimentos. Nenhuma chamada a serviços reais durante a execução.
- Upload, visualização/assinatura, remoção de foto e respostas do Gemini foram testados com transporte sintético; ainda não validados ponta a ponta contra projeto Supabase de testes ou execução Gemini com o contexto final.
- Não habilitar gravações reais nem publicar produção sem autorização final. A implementação da prévia continua protegida; próximas validações: mídia em ambiente separado, teste real do Copiloto com dados fictícios, ligação dos adaptadores ao runtime definitivo e regressão de todas as funções.
