# RA ERP 5.0 — migração de mídia (rascunho)
 
## Escopo deste lote
- Backend: POST /api/storage/session usa autenticação Firebase existente e confere o proprietário canônico em site_settings/public_config. Atribui somente role=authenticated, preservando as demais claims. Não chama o endpoint automaticamente.
- Cliente: supabasePrivateStorage implementa envio direto, referência permanente autenticada, URL assinada por 300 segundos e remoção explícita. Sem dependências novas e sem chave secreta.
- Ambos os buckets devem permanecer privados. As políticas já cadastradas no Supabase exigem issuer, audience e primeira pasta = sub. Caminho relativo ao bucket: UID/identificador/arquivo (sem prefixo users).
- As variáveis VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY devem permanecer no Preview. Não alterar produção.
 
## Bloqueios antes de ativar
1. Revisar a disponibilidade do Firebase Admin e confirmar a conta proprietária verificada. Testar o endpoint com token válido, sem token, usuário diferente e claim existente.
2. Adaptar storageService e os caminhos de OS, orçamentos, projetos e categorias; usar IDs de rascunho únicos. Não salvar links assinados no Firestore. Preservar leitura das URLs Firebase antigas.
3. Adaptar todos os consumidores das mídias: formulário, cartões, dashboard, PDF, portfólio e página pública da OS. Renovar links assinados quando necessário. Não habilitar uploads enquanto as telas ainda interpretarem referências privadas como URLs públicas.
4. Website: servir somente mídia cuja publicação foi autorizada no Firestore. Para OS compartilhadas, validar shareToken e vínculo do arquivo à OS antes de assinar. Não abrir buckets privados para leitura anônima. Rever revogação, cache e limites.
5. Conferir a consulta pública de portfolio com filtros de ownerId e isPublic. Consolidar as regras Firestore preservando a reativação de notificações (notified=false). Preview e main compartilham o banco: testar em ambiente isolado antes de publicar regras.
6. Testar upload e leitura após recarregar, acesso negado entre usuários, tamanho e MIME, vídeos no Safari, PDF, compartilhamento da OS, publicação/despublicação de portfólio e exclusão explícita. Testar erros de rede e limpeza de rascunhos.
7. Acompanhar cotas do plano Free e verificar hospedagem autorizada para uso comercial antes de liberar produção.
 
## Validação
Executar npm ci, npm run lint e npm run build em CI/ambiente de desenvolvimento. Este lote não foi compilado nem testado contra os serviços reais. Não fazer merge enquanto os bloqueios acima estiverem pendentes.
 
Referências:
- https://supabase.com/docs/guides/auth/third-party/firebase-auth
- https://supabase.com/docs/guides/storage/serving/downloads
- https://supabase.com/docs/guides/storage/security/access-control
