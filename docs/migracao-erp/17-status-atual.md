# Status atual da migração

Atualizado em 03/12/2026.

- Branch de integração: `main2`, criada de `main` (`b99a08b`) em worktree isolado.
- Origem fixada para inventário: `origin/cliente/design` (`d9c48cb`).
- Última unidade concluída: nenhuma.
- Último merge de migração: nenhum.
- Em andamento: diagnóstico e preparação de ambiente independente.
- Próxima unidade recomendada: MIG-001, depois da verificação do ambiente e das dependências.
- Banco da main2: não provisionado. Nenhuma migration executada. Docker Desktop não respondeu e `psql` não está no PATH.
- Ponto de atenção: alteração local preexistente em `DOCUMENTACAO-SISTEMA.md` do checkout original não foi incorporada ao worktree.
- Linha de base: 1.072 testes aprovados; TypeScript do destino apresenta erros preexistentes.
- Commit de diagnóstico: `8ac1ed6` (`docs(migracao): registra diagnostico e fluxo da main2`).

Para retomar: conferir `git status`, revisar este arquivo e o checklist, confirmar a referência da origem e validar o banco isolado antes de qualquer comando de migration.
