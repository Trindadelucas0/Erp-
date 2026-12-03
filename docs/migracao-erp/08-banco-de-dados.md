# Banco independente da main2

O destino utiliza PostgreSQL com Prisma. O script `scripts/carregar-url-do-banco.ts` monta `DATABASE_URL` a partir de `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` e `DB_PASSWORD`; `prisma/schema.prisma` declara PostgreSQL. A origem usa `frontend/dados/db.json`. Não importar esse arquivo como banco definitivo nem copiar dados reais sem decisão específica.

Antes de executar qualquer migration ou iniciar serviços da `main2`:

1. Criar banco e usuário exclusivos de desenvolvimento e outro par exclusivo de testes. Definir nomes, host e credenciais no ambiente isolado; não registrar segredos no Git.
2. Conferir explicitamente a identidade do servidor e do banco e compará-la com os ambientes do ERP original. Se coincidir ou estiver indeterminada, bloquear a operação.
3. Desabilitar jobs, sincronizações Focus, notificações e demais efeitos externos até existir configuração de homologação própria.
4. Aplicar as migrations existentes em banco vazio isolado, validar instalação limpa e restauração antes de adicionar migrations de funcionalidades.
5. Versionar toda mudança estrutural, preferindo alterações compatíveis. Registrar impacto em dados e reversão; não executar rollback destrutivo automaticamente.

**Estado em 03/12/2026:** a porta PostgreSQL local indicada pelo `.env` do ERP estava acessível mesmo sem o daemon Docker ou `psql`. O banco original foi usado somente para consultar a existência do nome e emitir `CREATE DATABASE erp_main2`. O banco novo foi confirmado vazio (zero tabelas) antes de aplicar as 112 migrations versionadas; `prisma migrate status` confirmou esquema atualizado.

O `.env` privado deste worktree foi criado por `node scripts/configurar-ambiente-main2.mjs <caminho-do-env-original>`. Ele reutiliza temporariamente host, porta, usuário e senha do ERP original, mas usa `DB_NAME=erp_main2`, novo segredo JWT, `PORT=8886`, `JOBS_WORKER=false` e `FOCUS_NFE_AGENDADOR=false`. O arquivo permanece ignorado pelo Git. **Isolamento de dados foi confirmado pelo nome do banco; isolamento de credenciais ainda não foi implementado.** Não iniciar o sistema junto ao original até conferir portas do frontend e integrações manuais.

O banco `erp_main2_test` foi criado separado do desenvolvimento e recebeu as mesmas 112 migrations em instalação limpa. O arquivo versionado `.main2-db-guard` exige `DB_NAME=erp_main2` ao montar a URL do banco neste worktree; a tentativa de usar o nome do banco original foi bloqueada em teste. O `.env` privado contém também `ERP_MAIN2_DB_NAME=erp_main2`. Comandos Prisma executados fora dos scripts do projeto exigem conferência explícita do destino.

Permanecem pendentes a credencial exclusiva, um teste de restauração e a validação completa dos serviços de desenvolvimento. Não foi copiado dado real.

**MIG-003B (03/12/2026):** migration aditiva `20261203100000_configuracao_compras` criou `ConfiguracaoCompras` por empresa e adicionou `PedidoCompra.aprovadoEm` opcional. Foi aplicada somente em `erp_main2` e `erp_main2_test` (113 migrations em cada um). O teste de gravação em `erp_main2_test` criou duas empresas temporárias, confirmou que só a empresa configurada vê o registro e removeu ambas. Reversão do código: reverter o merge da unidade; manter a tabela e a coluna para não perder parâmetros já cadastrados. Credenciais exclusivas e restauração continuam pendentes.

**MIG-003C (03/12/2026):** migration aditiva `20261203110000_produto_reposicao` acrescentou três colunas opcionais a `Produto` nos bancos `erp_main2` e `erp_main2_test` (114 migrations). Teste em `erp_main2_test` gravou, leu e removeu um produto temporário com mínimo, máximo e prazo. Reversão do código mantém as colunas para preservar os valores cadastrados.

**Inicialização isolada (03/12/2026):** neste worktree, `npm run dev` aguarda a API na porta 8886 e inicia o frontend na 3334. Não chama `parar` automaticamente e, portanto, não encerra o ERP original. O comando `parar` atua somente nas portas 8886 e 3334. O proxy do Next aponta para a API 8886; o cliente HTTP usa `/api` no mesmo domínio quando não há URL pública configurada. Jobs e agendador permanecem desligados no `.env` privado.
