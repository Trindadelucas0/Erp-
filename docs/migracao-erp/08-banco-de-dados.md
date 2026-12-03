# Banco independente da main2

O destino utiliza PostgreSQL com Prisma. O script `scripts/carregar-url-do-banco.ts` monta `DATABASE_URL` a partir de `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` e `DB_PASSWORD`; `prisma/schema.prisma` declara PostgreSQL. A origem usa `frontend/dados/db.json`. Não importar esse arquivo como banco definitivo nem copiar dados reais sem decisão específica.

Antes de executar qualquer migration ou iniciar serviços da `main2`:

1. Criar banco e usuário exclusivos de desenvolvimento e outro par exclusivo de testes. Definir nomes, host e credenciais no ambiente isolado; não registrar segredos no Git.
2. Conferir explicitamente a identidade do servidor e do banco e compará-la com os ambientes do ERP original. Se coincidir ou estiver indeterminada, bloquear a operação.
3. Desabilitar jobs, sincronizações Focus, notificações e demais efeitos externos até existir configuração de homologação própria.
4. Aplicar as migrations existentes em banco vazio isolado, validar instalação limpa e restauração antes de adicionar migrations de funcionalidades.
5. Versionar toda mudança estrutural, preferindo alterações compatíveis. Registrar impacto em dados e reversão; não executar rollback destrutivo automaticamente.

**Estado em 03/12/2026:** estratégia documentada; bancos independentes ainda não provisionados nem testados. `docker version` não encontrou o daemon do Docker Desktop e `psql` não está disponível no PATH deste ambiente. Não houve acesso ao banco original nesta etapa.
