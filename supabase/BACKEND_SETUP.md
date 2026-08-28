# Prova Campo Cloud - Supabase

A arquitetura V2.4 usa Supabase Auth, Postgres/RLS, Storage privado e Edge Functions.

## Ordem de migrations

1. `001_prova_campo.sql` - placeholder legado/no-op.
2. `002_provacampo_cloud_evidence.sql` - projetos, membros, evidencias append-only, atestacoes, auditoria, bucket privado e funcao de commit exclusiva do `service_role`.
3. `003_harden_helpers.sql` - move helper de membership para schema privado e remove RPCs privilegiados do schema publico.

## Edge Functions

- `attest-evidence`: exige JWT; valida membership; baixa os arquivos privados; recalcula SHA-256 de original, carimbada e manifesto; valida a cadeia; somente depois grava a evidencia e a atestacao HMAC server-side.
- `archive-evidence`: exige JWT; valida membership e autoria/papel; arquiva sem apagar os bytes nem romper a cadeia.

## Cliente

O frontend usa somente `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`. A publishable key nao e segredo. Nunca colocar service role ou chave privada no aplicativo.

## Limite tecnico

A atestacao demonstra que o servidor recebeu e verificou aqueles bytes/hashes naquele instante. Ela nao prova, isoladamente, que a cena fisica corresponde a toda descricao operacional; GPS, autoria, cadeia de custodia e controles do dispositivo continuam relevantes.
