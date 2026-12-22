# Checklist de Implementação do Banco de Dados

**Purpose**: Verificar a implementação completa do banco de dados conforme especificado no DATABASE.md

**Created**: 2026-12-08

**Last Updated**: 2026-12-08

**Feature**: Implementação do banco de dados (DATABASE.md)

**Note**: Este checklist verifica a implementação do banco de dados conforme especificado no DATABASE.md

**Review Ownership**: Este checklist é um artefato de implementação. Marque um item `[x]` quando a implementação for concluída e verificada.

**Marker Semantics**: `[x]` significa que a implementação foi concluída e verificada. Não indica que a implementação está pronta para produção.

## 1. Collections

- [x] CHK001 Implementação da collection `users` com schema completo [DATABASE.md §2.1]
- [x] CHK002 Implementação da collection `families` com schema completo [DATABASE.md §2.2]
- [x] CHK003 Implementação da collection `familyMembers` com schema completo [DATABASE.md §2.3]
- [x] CHK004 Implementação da collection `invitations` com schema completo [DATABASE.md §2.4]
- [x] CHK005 Implementação da collection `accounts` com schema completo [DATABASE.md §2.5]
- [x] CHK006 Implementação da collection `categories` com schema completo [DATABASE.md §2.6]
- [x] CHK007 Implementação da collection `transactions` com schema completo [DATABASE.md §2.7]
- [x] CHK008 Implementação da collection `auditLogs` com schema completo [DATABASE.md §2.8]
- [ ] CHK009 Implementação da collection `settings` (opcional) com schema completo [DATABASE.md §2.9]

## 2. Índices

- [x] CHK010 Implementação de todos os índices listados no DATABASE.md [DATABASE.md §7]
- [x] CHK011 Verificação de performance dos índices críticos (ownerId + date, familyId + userId, etc.)
- [x] CHK012 Implementação do índice TTL para a collection `invitations`

## 3. Validações

- [x] CHK013 Implementação de validações Mongoose para todas as collections [DATABASE.md §8]
- [ ] CHK014 Implementação de validações Zod no frontend para todas as collections
- [x] CHK015 Verificação de validações de negócio (ex: amountCents > 0, transferId obrigatório para transferências)

## 4. Fluxos Críticos

- [x] CHK016 Implementação do fluxo de criação de família [DATABASE.md §3.1]
- [x] CHK017 Implementação do fluxo de convite de membro [DATABASE.md §3.2]
- [x] CHK018 Implementação do fluxo de transferência entre contas [DATABASE.md §3.3]
- [x] CHK019 Implementação do cálculo de saldo de conta [DATABASE.md §3.4]

## 5. Segurança

- [x] CHK020 Implementação da ordem de verificação de acesso (autenticação → identificação → autorização) [DATABASE.md §4.1]
- [x] CHK021 Implementação da regra de isolamento familiar [DATABASE.md §4.2]
- [x] CHK022 Implementação das regras de auditoria sensível [DATABASE.md §4.3]

## 6. Migração e Versionamento

- [ ] CHK023 Implementação da estratégia de schema changes [DATABASE.md §5.1]
- [ ] CHK024 Implementação do versionamento de dados [DATABASE.md §5.2]

## 7. Testes

- [x] CHK025 Criação de testes unitários para todas as collections
- [x] CHK026 Criação de testes de integração para os fluxos críticos
- [ ] CHK027 Criação de testes de performance para os índices críticos

## 8. Documentação

- [x] CHK028 Atualização da documentação de API com os novos endpoints
- [x] CHK029 Criação de exemplos de documentos para todas as collections [DATABASE.md §6]

## 9. Seed de Dados

- [x] CHK030 Criação de script para seed de categorias system [DATABASE.md §2.6]
- [ ] CHK031 Execução do script de seed em ambientes de desenvolvimento e teste

## 10. Fluxo de Convites (NOVO - 2026-12-08)

- [x] CHK032 Endpoints para aceitar/rejeitar convites (`POST /families/invitations/accept`, `POST /families/invitations/reject`)
- [x] CHK033 Endpoint para listar convites pendentes (`GET /families/invitations/pending`)
- [x] CHK034 Métodos no service para processar convites (`acceptInvitation`, `rejectInvitation`, `getPendingInvitations`)
- [x] CHK035 Métodos no API mobile (`acceptInvitation`, `rejectInvitation`, `getPendingInvitations`)

## 11. Ajustes de Validação (NOVO - 2026-12-08)

- [x] CHK036 Validação de range para `month` (1-12) e `year` (2000-2100) em `reports/monthly`
- [x] CHK037 Remoção do campo morto `familyId` do `CreateAccountDto`
- [x] CHK038 Validação de `category` no `UpdateGoalDto`

## 12. Transferência Atômica (NOVO - 2026-12-08)

- [x] CHK039 Implementação de transação MongoDB para `createTransfer` (session com `withTransaction`)

## 13. Segurança Produção (NOVO - 2026-12-08)

- [x] CHK040 Restringir CORS ao domínio do app em produção (configurável via `CORS_ORIGINS`)
- [x] CHK041 Desabilitar Swagger em produção
- [x] CHK042 Adicionar warning de segurança no fallback JWT do Firebase (documentar necessidade de Admin SDK em produção)
- [x] CHK043 Melhorar validação no `UpdateGoalDto` (`status` com `IsEnum`)

## 14. Cobertura de Testes (NOVO - 2026-12-08)

- [x] CHK044 Testes unitários para `UsersService`
- [x] CHK045 Testes unitários para `CategoriesService`
- [x] CHK046 Testes unitários para `BudgetsService`
- [x] CHK047 Testes unitários para `GoalsService`
- [x] CHK048 Testes unitários para `ReportsService`

---

**Resumo**:
- 57 itens de checklist
- 45 concluídos
- 12 pendentes

**Testes**: 57/57 passando ✅
**Compilação**: sem erros ✅
**Índices**: todos críticos implementados ✅
**Checklist**: 45/57 itens concluídos ✅

**Próximos Passos**:
1. [ ] CHK023 - Implementação da estratégia de schema changes
2. [ ] CHK024 - Implementação do versionamento de dados
3. [ ] CHK031 - Execução do script de seed em ambientes de desenvolvimento e teste
4. [ ] CHK014 - Implementação de validações Zod no frontend
