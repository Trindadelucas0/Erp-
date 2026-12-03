# Status atual da migração

Atualizado em 03/12/2026.

- Branch de integração: `main2`, criada de `main` (`b99a08b`) em worktree isolado.
- Origem fixada para inventário: `origin/cliente/design` (`d9c48cb`).
- Pasta atual da origem: `D:\Area de Trabalho\erp-frontend-`, no mesmo commit. Sem `frontend/dados/db.json` ou `seed.json`; nenhum dado de cliente foi importado.
- Commits adicionais da origem ainda não baixados pelo usuário estão fora deste recorte; o repositório de origem permanece intacto.
- Última unidade concluída: nenhuma.
- Último merge de migração: nenhum.
- Em andamento: MIG-001, preparação do ambiente independente e validação dos serviços.
- Próxima unidade recomendada: MIG-001, depois da verificação do ambiente e das dependências.
- Banco da main2: `erp_main2` criado no PostgreSQL local e conectado via `.env` privado; 112 migrations aplicadas e esquema atualizado. `erp_main2_test` recebeu as 112 migrations em instalação limpa. Trava de nome do banco testada. Nenhum dado real copiado. Credencial exclusiva e restauração ainda pendentes.
- Ponto de atenção: alteração local preexistente em `DOCUMENTACAO-SISTEMA.md` do checkout original não foi incorporada ao worktree.
- Linha de base: 1.072 testes aprovados; TypeScript do destino apresenta erros preexistentes.
- No worktree, dependências instaladas sem o lockfile ignorado: 149 arquivos de teste aprovados, 22 falhas; corrigir a reprodutibilidade antes de avaliar regressão.
- Commit de diagnóstico: `8ac1ed6` (`docs(migracao): registra diagnostico e fluxo da main2`).

Para retomar: conferir `git status`, revisar este arquivo e o checklist, confirmar a referência da origem e validar o banco isolado antes de qualquer comando de migration.
