# Status atual da migração

Atualizado em 04/12/2026.

- MIG-008C integrada à `main2`: Pessoas → Desempenho usa metas de Cargos, Funcionários e lançamentos manuais por competência no PostgreSQL. Migration 119 aplicada em `erp_main2`; quatro testes de cálculo/validação, TypeScript, build e CRUD/isolamento temporário passaram. Indicadores automáticos de ponto permanecem sem resultado até a integração do Controle de ponto; a nota exibida é explicitamente manual.
- MIG-008B integrada à `main2`: Cadastros → Funcionários usa `Pessoa` por CPF, vincula Cargo e Jornada da empresa, guarda admissão/experiência/desligamento e lista por empresa. Migration 118 aplicada em `erp_main2`; três testes de validação, build, TypeScript e CRUD/isolamento temporário no PostgreSQL passaram. Login continua em Usuários/Papéis. A tela completa da origem tem acesso, dados bancários, múltiplas empresas e benefícios ainda pendentes; esta unidade é o cadastro base.
- MIG-008A integrada à `main2`: Pessoas → Cargos com cadastro, edição, inativação e exclusão no PostgreSQL da empresa ativa. Migrations 116 e 117 aplicadas em `erp_main2`; a 117 garante nome único sem distinção de maiúsculas. Validação de tipos, build, três testes de esquema e CRUD/isolamento temporário no banco passaram. Cargos não substitui Papéis de acesso; vínculo com Funcionários, Desempenho e Salários permanece pendente.
- MIG-011A integrada à `main2`: tela Pessoas → Jornadas, API Fastify protegida por permissão, cadastro multiempresa no PostgreSQL e migration 115 aplicada em `erp_main2`. Permissões `pessoas:*` sincronizadas no banco da main2; 3 testes de regras, verificação de tipos e build do frontend aprovados. O vínculo com funcionários, ponto e folha continua pendente.
- MIG-004A integrada à `main2`: tela e fórmula da origem copiadas, API de cálculo e criação de rascunho ligadas ao PostgreSQL por empresa. Os 14 testes originais da fórmula, a build e uma consulta de 4.833 produtos passaram; o cálculo levou cerca de 0,7 segundo. Um pedido temporário foi criado em rascunho e removido com seu registro de auditoria. Os 17 testes direcionados passaram após o merge. MIG-004B continua pendente: devoluções de vendas ainda não têm tabela na main2 e deverão ser abatidas do histórico quando esse módulo entrar.

- Branch de integração: `main2`, criada de `main` (`b99a08b`) em worktree isolado.
- Origem fixada para inventário: `origin/cliente/design` (`d9c48cb`).
- Pasta atual da origem das telas: `D:\Area de Trabalho\erp-frontend-`, no mesmo commit. Sem `frontend/dados/db.json` ou `seed.json`; nenhum dado desse repositório foi importado. Os dados copiados agora vêm do ERP local original.
- Commits adicionais da origem ainda não baixados pelo usuário estão fora deste recorte; o repositório de origem permanece intacto.
- Última unidade concluída: MIG-003C (Produtos → Compras: estoque mínimo, máximo e prazo de reposição), integrada à `main2` após 45 testes direcionados pós-merge, build e gravação PostgreSQL no banco de testes. MIG-003B (Configurações → Compras), MIG-010A (Relatórios → Estoque) e MIG-003A (Clientes sem e-mail obrigatório) também estão integradas. As outras telas e a comparação completa de Clientes seguem pendentes.
- MIG-003B aplicou a migration 113 nos bancos da main2; a automação de proposta de limites da origem continua pendente.
- MIG-003C integrada: Produtos → Compras recebeu estoque mínimo, máximo e prazo de reposição; migration 114 aplicada apenas nos bancos da main2. Essa base será usada pela Sugestão de compras, ainda pendente.
- Último merge de migração: MIG-003C (Produtos → Compras: reposição).
- Em andamento: MIG-001, conclusão do ambiente independente; demais unidades seguem pendentes. A cópia dos dados locais foi concluída, mas o usuário exclusivo do banco ainda falta.
- Próxima unidade recomendada: concluir MIG-001 e aprofundar o inventário tela por tela antes da próxima integração.
- Banco da main2: `erp_main2` agora contém a cópia do ERP local original (`erp`), validada com 114 migrações e contagens equivalentes em 14 conjuntos. Há 3 empresas, 4 usuários, 4.842 produtos, 60 notas recebidas e 24 arquivos JPG copiados. Tokens de Focus NFe, ZapSign e boleto foram retirados **só da cópia** e as integrações desativadas. O antigo banco vazio permanece como `erp_main2_before_import_20261203`; `erp_main2_test` segue separado. Credencial exclusiva ainda pendente.
- Dependências confirmadas para a próxima integração: Sugestão de compras calcula venda líquida descontando devoluções; Relatório de vendas e Dashboard também usam devoluções. A tela de Cargos liga acesso, funcionários, desempenho e salários. Esses fluxos serão integrados com seus módulos de origem, sem apresentar resultados parciais como se fossem completos.
- A API da `main2` iniciou na porta 8886 com jobs e agendador Focus desligados. O frontend iniciou na porta 3334; `/login` respondeu 200 e `/api/clientes` respondeu 401 sem sessão, confirmando proxy e proteção. O comando local não encerra o ERP original.
- Ponto de atenção: alteração local preexistente em `DOCUMENTACAO-SISTEMA.md` do checkout original não foi incorporada ao worktree.
- Linha de base: 1.072 testes aprovados; TypeScript do destino apresenta erros preexistentes.
- No worktree, dependências instaladas sem o lockfile ignorado: 149 arquivos de teste aprovados, 22 falhas; corrigir a reprodutibilidade antes de avaliar regressão. A build do frontend passou e os testes direcionados de MIG-003A passaram antes e depois do merge.
- Commit de diagnóstico: `8ac1ed6` (`docs(migracao): registra diagnostico e fluxo da main2`).

Para retomar: conferir `git status`, revisar este arquivo e o checklist, confirmar a referência da origem e validar o banco isolado antes de qualquer comando de migration.
