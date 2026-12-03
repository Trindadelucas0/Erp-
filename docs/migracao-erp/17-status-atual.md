# Status atual da migração

Atualizado em 03/12/2026.

- Branch de integração: `main2`, criada de `main` (`b99a08b`) em worktree isolado.
- Origem fixada para inventário: `origin/cliente/design` (`d9c48cb`).
- Pasta atual da origem: `D:\Area de Trabalho\erp-frontend-`, no mesmo commit. Sem `frontend/dados/db.json` ou `seed.json`; nenhum dado de cliente foi importado.
- Commits adicionais da origem ainda não baixados pelo usuário estão fora deste recorte; o repositório de origem permanece intacto.
- Última unidade concluída: MIG-010A (Relatórios → Estoque), integrada à `main2` após testes de cálculo, rota HTTP, build e PostgreSQL isolado. MIG-003A (Clientes sem e-mail obrigatório) também está integrada. As outras telas e a comparação completa de Clientes seguem pendentes.
- Unidade em desenvolvimento: MIG-003B (Configurações → Compras, limites e metas manuais, acompanhamento e trava na aprovação). Migration 113 aplicada em `erp_main2` e `erp_main2_test`; testes direcionados, gravação isolada entre empresas e build aprovados. Revisão final e merge pendentes. A automação de proposta da origem continua pendente.
- Último merge de migração: `b4655fa` (MIG-010A).
- Em andamento: MIG-001, conclusão do ambiente independente; demais unidades seguem pendentes.
- Próxima unidade recomendada: concluir MIG-001 e aprofundar o inventário tela por tela antes da próxima integração.
- Banco da main2: `erp_main2` criado no PostgreSQL local e conectado via `.env` privado; 112 migrations aplicadas e esquema atualizado. `erp_main2_test` recebeu as 112 migrations em instalação limpa. Trava de nome do banco testada. Nenhum dado real copiado. Credencial exclusiva e restauração ainda pendentes.
- A API da `main2` iniciou na porta 8886 com jobs e agendador Focus desligados. `GET /clientes` sem sessão retornou 401, confirmando a rota e a proteção; o processo foi encerrado após a verificação.
- Ponto de atenção: alteração local preexistente em `DOCUMENTACAO-SISTEMA.md` do checkout original não foi incorporada ao worktree.
- Linha de base: 1.072 testes aprovados; TypeScript do destino apresenta erros preexistentes.
- No worktree, dependências instaladas sem o lockfile ignorado: 149 arquivos de teste aprovados, 22 falhas; corrigir a reprodutibilidade antes de avaliar regressão. A build do frontend passou e os testes direcionados de MIG-003A passaram antes e depois do merge.
- Commit de diagnóstico: `8ac1ed6` (`docs(migracao): registra diagnostico e fluxo da main2`).

Para retomar: conferir `git status`, revisar este arquivo e o checklist, confirmar a referência da origem e validar o banco isolado antes de qualquer comando de migration.
