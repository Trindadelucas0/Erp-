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

**Atualização em 04/12/2026:** os bancos `erp_main2` e `erp_main2_test` estão com 120 migrations. As migrations 115–120 de Jornadas, Cargos, Funcionários, Desempenho manual e Feriados foram aplicadas no banco de testes após conferir o nome de destino `erp_main2_test`; o ERP original não foi alterado. As novas tabelas são aditivas. Para reverter código, preservar as tabelas e os dados já cadastrados até decidir uma migração de remoção; não executar rollback destrutivo automaticamente.

Permanecem pendentes a credencial exclusiva e a validação completa dos serviços de desenvolvimento. O estado inicial, anterior à cópia local descrita abaixo, não continha dados reais.

**MIG-003B (03/12/2026):** migration aditiva `20261203100000_configuracao_compras` criou `ConfiguracaoCompras` por empresa e adicionou `PedidoCompra.aprovadoEm` opcional. Foi aplicada somente em `erp_main2` e `erp_main2_test` (113 migrations em cada um). O teste de gravação em `erp_main2_test` criou duas empresas temporárias, confirmou que só a empresa configurada vê o registro e removeu ambas. Reversão do código: reverter o merge da unidade; manter a tabela e a coluna para não perder parâmetros já cadastrados. Credenciais exclusivas e restauração continuam pendentes.

**MIG-003C (03/12/2026):** migration aditiva `20261203110000_produto_reposicao` acrescentou três colunas opcionais a `Produto` nos bancos `erp_main2` e `erp_main2_test` (114 migrations). Teste em `erp_main2_test` gravou, leu e removeu um produto temporário com mínimo, máximo e prazo. Reversão do código mantém as colunas para preservar os valores cadastrados.

**Inicialização isolada (03/12/2026):** neste worktree, `npm run dev` aguarda a API na porta 8886 e inicia o frontend na 3334. Não chama `parar` automaticamente e, portanto, não encerra o ERP original. O comando `parar` atua somente nas portas 8886 e 3334. O proxy do Next aponta para a API 8886; o cliente HTTP usa `/api` no mesmo domínio quando não há URL pública configurada. Jobs e agendador permanecem desligados no `.env` privado.

**Cópia do ERP local para a main2 (03/12/2026):** a pedido do usuário, o banco `erp` do checkout local `D:\Area de Trabalho\Erp` foi exportado somente para leitura e restaurado em banco temporário. A origem tinha a migração `20260827140000_dda_c6_bank`, ausente dos arquivos da `main2`; as duas tabelas exclusivas dessa migração estavam vazias e foram removidas **somente na cópia temporária**. Nela, as migrações de Configurações → Compras e Produtos → Compras foram aplicadas; `prisma migrate status` confirmou 114 migrações atuais. Foram comparadas as contagens de 14 conjuntos de registros, incluindo 3 empresas, 4 usuários, 4.842 produtos, 60 notas recebidas e 4.689 jobs históricos, sem divergência. Os 24 arquivos JPG de `uploads` foram copiados e conferidos por SHA-256. O banco original `erp` não foi alterado.

Na cópia, Focus NFe, ZapSign e configuração de boleto foram desativados e suas credenciais externas retiradas; jobs e agendador continuam desligados no `.env` da main2. A cópia validada passou a se chamar `erp_main2`. O antigo banco vazio foi preservado como `erp_main2_before_import_20261203`, permitindo reversão; `erp_main2_test` não foi alterado. O arquivo temporário de exportação foi removido. Esta restauração **não** importa o JSON do `erp-frontend-` e não integra as 18 telas pendentes.

**Como acessar localmente:** no worktree `main2`, iniciar `npm run dev` e abrir `http://localhost:3334/login`. Usar um acesso já existente no ERP local; os usuários e seus vínculos de empresa foram copiados, sem criar senha padrão. Selecionar a empresa ativa após entrar. As integrações externas precisam de configuração específica de homologação antes de qualquer teste que dependa delas.
