DATABASE.md
Documento especificação do banco de dados
Versão 1.1.0 — Atualizado: 2026-12-08

1. Visão geral
=============

O banco de dados MongoDB Atlas armazena todo o estado do FinancePro, suportando:
- Finanças individuais de cada usuário
- Gestão familiar compartilhada com isolamento de dados
- Controle de transações financeiras com integridade atômica
- Auditoria completa de todas as alterações relevantes

2. Collections do MongoDB
=========================

2.1. users
----------

Coleção: users
Armazena dados de perfil e preferências de cada usuário.

interface UserSchema {
  _id: ObjectId; // Auto-generado pelo MongoDB

  // Identificação
  firebaseUid: string; // UID do Firebase Auth (único, indexado)
  name: string;
  email: string; // Normalizado (lowercase, trim)

  // Preferências
  preferences: {
    theme: "light" | "dark" | "system";
    currency: "BRL";
    language: "pt-BR";
  };

  // Status
  status: "active" | "disabled" | "pending";

  // Timestamps
  createdAt: Date;
  updatedAt: Date;

  // Métodos de instância
  // toJSON(): Omitir campos sensíveis
}

Índices:
- firebaseUid: unique, true (para login rápido)
- email: unique, true (normalizado)
- status: 1 (para listar usuários ativos)
- createdAt: -1 (para ordenação por data)

2.2. families
------------

Coleção: families
Representa um grupo familiar.

interface FamilySchema {
  _id: ObjectId;

  name: string; // Nome do grupo (ex: "Família Silva")
  ownerId: ObjectId; // Uuid do usuário administrador

  status: "active" | "archived";

  // Metadados
  memberCount: Number; // Cache para performance (opcional)
  createdAt: Date;
  updatedAt: Date;
}

Índices:
- ownerId: 1 (para listar famílias do dono)
- status: 1 (para filtrar famílias ativas)

2.3. familyMembers
-------------------

Coleção: familyMembers
Controla participantes e permissões dentro de famílias.

interface FamilyMemberSchema {
  _id: ObjectId;

  familyId: ObjectId; // Referência à family
  userId: ObjectId; // Referência ao usuário (Firebase UID ou local)

  role: "admin" | "member";

  status: "active" | "pending" | "removed";

  // Quando o convite foi aceito
  joinedAt?: Date;

  // Timestamps
  createdAt: Date;
  updatedAt: Date;

  // Índices compostos (verificar depois)
  // [familyId, userId]: unique, true
}

Índices:
- familyId + userId: unique, true (um usuário só pode ter um papel por família)
- userId + status: 1 (para listar famílias ativas de um usuário)
- familyId + status: 1 (para listar participantes ativos de uma família)

2.4. invitations
----------------

Coleção: invitations
Gerencia convites para participação em famílias.

interface InvitationSchema {
  _id: ObjectId;

  familyId: ObjectId; // família alvo
  inviterId: ObjectId; // usuário que enviou o convite

  invitedEmail: string; // Email do convidado (pode não ser cliente ainda)
  invitedFirebaseUid?: string; // Se já tem conta Firebase

  token: string; // Token único para aceitação do convite

  expiresAt: Date; // Quando o convite expira

  status: "pending" | "accepted" | "cancelled";

  createdAt: Date;
  updatedAt: Date;

  // TTL index: deletar automaticamente após expiresAt
}

Índices:
- token: unique, true (para lookup pelo token de convite)
- expiresAt: 1 (índice TTL para auto-exclusão)

2.5. accounts
-------------

Coleção: accounts
Contas financeiras (individual ou familiar).

interface AccountSchema {
  _id: ObjectId;

  ownerType: "user" | "family"; // Quem é o proprietário

  ownerId: ObjectId; // Referência ao userId ou familyId

  name: string; // Ex: "Carteira", "Conta Corrente", "Reserva Familiar"

  type: "cash" | "checking" | "savings" | "digital";

  // Saldo
  balanceCents: number; // Saldo atual em centavos (sempre atualizado pelo backend)

  initialBalanceCents: number; // Saldo inicial ao criar

  status: "active" | "archived";

  // Metadados
  currency: "BRL"; // Sempre BRL para esta instância
  color?: string; // Para UI (hex sem #)
  icon?: string; // Ícone visual

  // Timestamps
  createdAt: Date;
  updatedAt: Date;
}

Índices:
- ownerId + ownerType: 1 (para listar contas de um usuário/família)
- type: 1 (para filtrar por tipo)
- status: 1 (para filtrar contas ativas)

2.6. categories
---------------

Coleção: categories
Categorias para organizar receitas e despesas.

interface CategorySchema {
  _id: ObjectId;

  name: string; // Ex: "Salário", "Alimentação", "Transferência"

  type: "income" | "expense";

  scope: "system" | "user" | "family"; // Quem pode usar esta categoria

  ownerId?: ObjectId; // Se for user ou family specific

  icon?: string; // Ícone da categoria (opcional)

  isActive: boolean; // Para soft-delete sem remover histórico

  createdAt: Date;
  updatedAt: Date;

  // Categories system (pré-definidas, scope: "system")
  // Nunca devem ser removidas, apenas marcadas isActive: false
}

Categorias system (imutáveis):
Receitas: salário, freelance, investimentos, outros
Despesas: moradia, alimentação, transporte, saúde, educação, lazer, contas, outras

Índices:
- scope + isActive + type: 1 (para filtrar categorias ativas por tipo)

2.7. transactions
-----------------

Coleção: transactions
A collection financeira principal - todas as movimentações.

interface TransactionSchema {
  _id: ObjectId;

  userId: ObjectId; // Uuid do usuário responsável (sempre preenchido)

  ownerType: "user" | "family"; // Contexto da transação

  ownerId: ObjectId; // Referência ao userId ou familyId

  accountId?: ObjectId; // Se da conta específica (opcional)

  categoryId?: ObjectId; // Categoria opcional

  type: "income" | "expense" | "transfer";

  amountCents: number; // Sempre positivo no documento; sinal é determinado pelo type

  description: string; // Descrição livre

  status: "pending" | "paid" | "cancelled";

  date: Date; // Data da transação

  // Para transferências
  transferId?: ObjectId; // Referência ao outro lado da transferência

  // Metadados
  createdAt: Date;
  updatedAt: Date;

  // Validação business rule no backend:
  // - amountCents must be > 0
  // - Se type for "transfer", must have transferId pointing to sibling record
  // - Se status for "cancelled", amount efectively reversed
}

Índices compostos (críticos para performance):
- ownerId + date: 1 (historico do usuário/família - mais importante)
- ownerType + ownerId + date: 1 (separar user vs family history)
- accountId + date: 1 (movimentações por conta)
- categoryId + date: 1 (relatórios por categoria)
- userId + createdAt: 1 (histórico de criação)
- transferId: 1 (localizar transferências vinculadas)

2.8. auditLogs
---------------

Coleção: auditLogs
Auditoria completa para rastreabilidade.

interface AuditLogSchema {
  _id: ObjectId;

  actorId: ObjectId; // Uuid do usuário que executou a ação

  familyId?: ObjectId; // Se a operação foi em contexto familiar

  entityType:
    | "user"
    | "family"
    | "account"
    | "category"
    | "transaction";

  entityId: ObjectId; // ID do registro afetado

  action:
    | "create"
    | "update"
    | "delete"
    | "status_change"
    | "permission_change";

  // Mudanças específicas (opcional, apenas campos relevantes)
  changes?: {
    before?: Record<string, unknown>;
    after?: Record<string, unknown>;
  };

  ipAddress?: string; // Para auditoria de segurança (opcional)
  userAgent?: string; // Para auditoria de segurança (opcional)

  createdAt: Date;
}

Índices:
- actorId + createdAt: 1 (histórico de ações de um usuário)
- entityType + entityId: 1 (rastreamento de entidade)
- createdAt: -1 (para listar mais recentes primeiro)

2.9. settings (opcional)
------------------------

Coleção: settings
Configurações globais por ambiente.

interface SettingsSchema {
  _id: ObjectId;
  key: string; // Ex: "api_rate_limit", "maintenance_mode"
  value: unknown;
  environment: "development" | "test" | "production";
  updatedAt: Date;
  updatedBy: ObjectId;
}

3. Relacionamentos e Fluxos
============================

3.1. Criação de família
-----------------------

1. Usuário A (admin) cria família
2. Document family criado com ownerId = userId de A
3. Document familyMember criado com:
   - familyId = recém-criado
   - userId = userId de A
   - role = "admin"
   - status = "active"
4. Usuário A é automaticamente membro admin da nova família

3.2. Convite de membro
----------------------

1. Admin envia convite por email
2. Document invitation criado com:
   - familyId = target family
   - inviterId = admin userId
   - invitedEmail = email do convidado
   - token = token único
   - expiresAt = data de validade
3. Email enviado ao convidado com link contendo token
4. Ao aceitar:
   - Verificar token na API
   - Criar familyMember com status "active"
   - Remover/inalidar invitation
   - Registrar auditLog

3.3. Transferência entre contas
------------------------------

Etapa a Etapa (backend atômico):

1. Validar ambas as contas (existência, status ativo, acesso)
2. Validar valor (positive, saldo suficiente na origem se for débito)
3. Iniciar sessão de transação MongoDB
4. Criar dois registros de Transaction:
   - Transaction de origem: type "transfer", amountCents negativo no efeito
   - Transaction de destino: type "transfer", amountCents positivo
   - Ambas com transferId apontando uma para a outra
5. Atualizar saldos das contas:
   - origem: balanceCents -= amountCents
   - destino: balanceCents += amountCents
6. Commit da transação
7. Se falhar em qualquer passo, fazer rollback total (nenhum saldo alterado, nenhuma transação salva)

3.4. Cálculo de saldo de conta
------------------------------

O saldo é sempre calculado pelo backend (nunca confiar em valor armazenado sem verificação):

saldoAtual = inicialBalanceCents
           + sum({amountCents for transactions where type="income" AND status="paid"})
           - sum({amountCents for transactions where type="expense" AND status="paid"})
           + sum({amountCents for transfer-type transactions "received"})
           - sum({amountCents for transfer-type transactions "sent"})

Nota: transferências têm registros duals (origem e destino), então os efeitos se cancelam no total,
mas impactam saldas individuais das contas envolvidas.

4. Estratégia de Segurança
==========================

4.1. Controle de acesso no backend
----------------------------------

Todo endpoint deve verificar na seguinte ordem:

1. Autenticação: Firebase token válido?
   - Se não: 401 Unauthorized

2. Identificação: Quem é o usuário?
   - Decodificar firebaseUid do token
   - Buscar userId na collection users

3. Autorização: O usuário pode executar esta ação?
   - Verificar participação familiar (se operação familiar)
   - Verificar role (admin vs member)
   - Verificar permissões específicas da operação

4. Validação de entrada:
   - Schema validation (Zod no frontend, class-validator no backend)
   - Regras de negócio (saldo suficiente, permissões de edição, etc.)

4.2. Regra de isolamento familiar
----------------------------------

- Usuários só veem/alteram dados que possuem acesso explícito
- Famílias isoladas entre si (exceto se explicitamente compartilhado)
- Contas familiares acessíveis apenas a membros ativos da família
- Dados pessoais never shared entre famílias

4.3. Auditoria sensível
------------------------

NUNCA registrar no auditLog:
- Senhas ou hashes de senha
- Tokens de autenticação
- Credenciais de API
- Dados de cartão de crédito

Só registrar:
- IDs (never secrets)
- Ações (create, update, delete, status_change)
- Entidades afetadas (com IDs ofuscados se necessário)
- Timestamp

5. Migração e Versionamento
============================

5.1. Estratégia de schema changes
---------------------------------

Quando precisar modificar schemas:

1. Adicionar novos campos primeiro (backward compatible)
2. Deploy do novo schema com validação "soft"
3. Migração de dados se necessário
4. Após estabilizar, remover campos antigos ou tornar opcionais
5. Versionar schemas no controle de versão (package.json ou pasta dedicated)

5.2. Versionamento de dados
----------------------------

Cada collection pode ter um campo _v (version) opcional para:
- Rastrear mudanças de estrutura
- Facilitar rollbacks se necessário
- Ajudar em migrações complexas

6. Exemplos de Documentos
=========================

6.1. Document user
```json
{
  "_id": "obj507fj",
  "firebaseUid": "abc123def456",
  "name": "João Silva",
  "email": "joao@email.com",
  "preferences": {
    "theme": "dark",
    "currency": "BRL",
    "language": "pt-BR"
  },
  "status": "active",
  "createdAt": ISODate("2024-01-15T10:30:00Z"),
  "updatedAt": ISODate("2024-01-15T10:30:00Z")
}
```

6.2. Document family
```json
{
  "_id": "obj6789",
  "name": "Família Silva",
  "ownerId": "obj507fj",
  "status": "active",
  "memberCount": 4,
  "createdAt": ISODate("2024-02-01T14:20:00Z"),
  "updatedAt": ISODate("2024-02-01T14:25:00Z")
}
```

6.3. Document familyMember
```json
{
  "_id": "obj1122",
  "familyId": "obj6789",
  "userId": "obj507fj",
  "role": "admin",
  "status": "active",
  "joinedAt": ISODate("2024-02-01T14:25:00Z"),
  "createdAt": ISODate("2024-02-01T14:25:00Z"),
  "updatedAt": ISODate("2024-02-01T14:25:00Z")
}
```

6.4. Document transaction (income)
```json
{
  "_id": "obj3344",
  "userId": "obj507fj",
  "ownerType": "user",
  "ownerId": "obj507fj",
  "type": "income",
  "amountCents": 500000, // R$ 5.000,00
  "description": "Salário - Empresa XYZ",
  "status": "paid",
  "date": ISODate("2024-03-15T00:00:00Z"),
  "categoryId": "obj678",
  "createdAt": ISODate("2024-03-15T11:00:00Z"),
  "updatedAt": ISODate("2024-03-15T11:00:00Z")
}
```

6.5. Document transaction (transfer)
```json
// Record 1 - Origem
{
  "_id": "obj7788",
  "userId": "obj507fj",
  "ownerType": "user",
  "ownerId": "obj507fj",
  "accountId": "obj9911",
  "type": "transfer",
  "amountCents": 20000, // R$ 200,00
  "description": "Transferência para poupança",
  "status": "paid",
  "date": ISODate("2024-03-16T00:00:00Z"),
  "transferId": "obj7789",
  "categoryId": "obj678",
  "createdAt": ISODate("2024-03-16T10:00:00Z"),
  "updatedAt": ISODate("2024-03-16T10:00:00Z")
}

// Record 2 - Destino
{
  "_id": "obj7789",
  "userId": "obj507fj",
  "ownerType": "user",
  "ownerId": "obj507fj",
  "accountId": "obj9922",
  "type": "transfer",
  "amountCents": 20000, // R$ 200,00
  "description": "Transferência da corrente",
  "status": "paid",
  "date": ISODate("2024-03-16T00:00:00Z"),
  "transferId": "obj7788",
  "categoryId": "obj678",
  "createdAt": ISODate("2024-03-16T10:00:00Z"),
  "updatedAt": ISODate("2024-03-16T10:00:00Z")
}
```

7. Índices Otimizados (Resumo)
================================

| Collection | Índice Chave | Propósito |
|------------|-------------|-----------|
| users | firebaseUid: 1 (unique) | Login rápido |
| users | email: 1 (unique) | Validação de e-mail |
| users | status: 1 | Listar ativos |
| families | ownerId: 1 | Famílias do dono |
| familyMembers | { familyId: 1, userId: 1 } (unique) | Um usuário por família |
| familyMembers | { userId: 1, status: 1 } | Famílias ativas do usuário |
| invitations | token: 1 (unique) | Lookup de convite |
| invitations | expiresAt: 1 | TTL index automático |
| accounts | { ownerId: 1, ownerType: 1 } | Contas por proprietário |
| transactions | { ownerId: 1, date: 1 } | Histórico (CRÍTICO) |
| transactions | { ownerType: 1, ownerId: 1, date: 1 } | Histórico user/family |
| transactions | { accountId: 1, date: 1 } | Movimentações por conta |
| transactions | { transferId: 1 } | Transferências vinculadas |
| categories | { scope: 1, isActive: 1, type: 1 } | Filtrar categories |
| auditLogs | { actorId: 1, createdAt: 1 } | Histórico de usuário |
| auditLogs | { entityType: 1, entityId: 1 } | Rastreamento de entidade |

8. Validações Mongoose (Esqueleto)
===================================

const userSchema = new mongoose.Schema({
  firebaseUid: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  email: { type: String, required: true, lowercase: true, trim: true, unique: true },
  preferences: {
    theme: { type: String, enum: ["light", "dark", "system"], default: "system" },
    currency: { type: String, default: "BRL" },
    language: { type: String, default: "pt-BR" }
  },
  status: { type: String, enum: ["active", "disabled", "pending"], default: "active" },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Hook para normalizar e antes de salvar
userSchema.pre("save", function(next) {
  this.email = this.email.toLowerCase().trim();
  next();
});

const transactionSchema = new mongoose.Schema({
  userId: { type: ObjectId, required: true },
  ownerType: { type: String, enum: ["user", "family"], required: true },
  ownerId: { type: ObjectId, required: true },
  type: { type: String, enum: ["income", "expense", "transfer"], required: true },
  amountCents: { type: Number, min: 1, required: true }, // Must be positive
  description: { type: String, required: true, minlength: 1 },
  status: { type: String, enum: ["pending", "paid", "cancelled"], default: "pending" },
  date: { type: Date, required: true },
  transferId: { type: ObjectId, default: null },
  categoryId: { type: ObjectId, default: null },
}, {
  timestamps: true,
  // Índice composto automático
  indexes: [
    { userId: 1, date: -1 },
    { ownerType: 1, ownerId: 1, date: -1 }
  ]
});

// Validar que transfer tem transferId
transactionSchema.pre("save", function(next) {
  if (this.type === "transfer" && !this.transferId) {
    return next(new Error("Transfer must have transferId"));
  }
  next();
});

9. Próximos Passos
==================

1. ✅ DATABASE.md concluído com schemas detalhados
2. ⏳ Criar schemas Mongoose no backend (families/, transactions/, etc.)
3. ⏳ Implementar validações Zod no mobile
4. ⏳ Definir estratégia de migração para mudanças futuras
5. ⏳ Criar scripts de seed de dados (categorias system)
6. ⏳ Documentar endpoints API correspondentes

10. Checklist de Implementação
================================

- [x] Estrutura de collections definida
- [x] Índices críticos identificados
- [x] Regras de negócio documentadas
- [x] Estratégia de transferências atômicas definida
- [ ] Schemas Mongoose implementados
- [ ] Validações Zod implementadas
- [ ] Endpoints API criados
- [ ] Testes de integração criados
- [ ] Estratégia de auditoria implementada

---