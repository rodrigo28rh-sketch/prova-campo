# Segurança do Prova Campo

- Não publicar o Vite dev/preview server na rede; a configuração local usa 127.0.0.1.
- Não armazenar chaves, tokens, certificados ou arquivos `.env` no repositório.
- Toda alteração deve passar por `npm run check:security`, build, Dependency Review e CodeQL.
- Para release, Strix e Claude Security Review devem estar configurados como checks obrigatórios no repositório.
- PRs externos não devem executar Claude Security Review antes de aprovação de um mantenedor.
- Evidência V3 usa SHA-256 local e encadeamento entre registros, mas não deve ser chamada de inviolável enquanto não houver assinatura/timestamp de servidor.
- Reportar vulnerabilidades de forma privada ao mantenedor do projeto; não publicar dados reais de clientes, obras ou operadores em issues públicas.
