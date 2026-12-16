/**
 * Script para verificar os índices do MongoDB
 *
 * Uso:
 *   npm run verify-indexes
 *
 * Este script:
 * 1. Conecta ao MongoDB
 * 2. Lista todos os índices das collections principais
 * 3. Verifica se os índices críticos estão presentes
 * 4. Sugere índices adicionais se necessário
 */

import mongoose from 'mongoose';
import * as configuration from '../src/config/configuration';

const config = configuration.default();

async function verifyIndexes() {
  const uri = config.database.uri;

  console.log('📊 Verificando índices do MongoDB\n');
  console.log(`Conectando a: ${uri}\n`);

  await mongoose.connect(uri);

  const collections = ['users', 'families', 'familyMembers', 'accounts', 'transactions', 'categories', 'invitations'];

  const expectedIndexes: Record<string, string[]> = {
    users: [
      'firebaseUid',
      'email',
      'status',
    ],
    families: [
      'ownerId',
      'status',
    ],
    familyMembers: [
      'familyId+userId',
      'userId+status',
      'familyId+status',
    ],
    accounts: [
      'ownerId+status',
      'ownerId+ownerType',
    ],
    transactions: [
      'ownerId+date',
      'ownerType+ownerId+date',
      'accountId+date',
      'categoryId+date',
      'userId+createdAt',
      'transferId',
    ],
    categories: [
      'scope+type+ownerId',
      'scope+isActive+type',
    ],
    invitations: [
      'familyId+email+status',
    ],
  };

  for (const collection of collections) {
    const db = mongoose.connection.db;
    if (!db) {
      console.log(`⚠️  Collection ${collection}: banco de dados não conectado`);
      continue;
    }

    const indexes = await db.collection(collection).indexes();

    console.log(`\n${'='.repeat(60)}`);
    console.log(`📋 Collection: ${collection}`);
    console.log(`${'='.repeat(60)}`);

    if (indexes.length === 0) {
      console.log('  ⚠️  Nenhum índice encontrado!');
      continue;
    }

    console.log('\n  Índices existentes:');
    for (const idx of indexes) {
      const keyParts = Object.keys(idx.key).join('+');
      const unique = idx.unique ? ' (UNIQUE)' : '';
      const sparse = idx.sparse ? ' (SPARSE)' : '';
      const ttl = idx.expireAfterSeconds !== undefined ? ` (TTL: ${idx.expireAfterSeconds}s)` : '';
      console.log(`  • ${keyParts}${unique}${sparse}${ttl}`);
    }

    // Verificar índices esperados
    console.log('\n  Verificação de índices críticos:');
    const expected = expectedIndexes[collection] || [];

    for (const expectedIndex of expected) {
      const exists = indexes.some((idx) => {
        const keyParts = Object.keys(idx.key).join('+');
        return keyParts === expectedIndex;
      });

      if (exists) {
        console.log(`  ✅ ${expectedIndex}`);
      } else {
        console.log(`  ❌ ${expectedIndex} - NÃO EXISTE`);
      }
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log('💡 Recomendações:');
  console.log('='.repeat(60));
  console.log('');
  console.log('1. Índices compósitos devem ser criados na ordem correta para performance.');
  console.log('2. Use explain para verificar planos de execução de queries críticas.');
  console.log('3. Monitore a performance em produção com mongotop e perfstat.');
  console.log('');
  console.log('Exemplo de criação de índices:');
  console.log('');
  console.log('  db.transactions.createIndex({ ownerId: 1, date: -1 })');
  console.log('  db.familyMembers.createIndex({ familyId: 1, userId: 1 }, { unique: true })');
  console.log('  db.invitations.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 86400 * 30 })');
  console.log('');

  await mongoose.disconnect();
  console.log('✅ Verificação concluída.');
}

verifyIndexes().catch((err) => {
  console.error('❌ Erro ao verificar índices:', err);
  process.exit(1);
});
