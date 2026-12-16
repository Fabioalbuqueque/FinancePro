import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { TransactionsService } from './transactions.service';

const user = new Types.ObjectId();
const family = new Types.ObjectId();
const account = new Types.ObjectId();

function createTransactionModel(transactions: any[] = []) {
  const findResponse: any = {
    populate: jest.fn().mockReturnThis(),
    sort: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    limit: jest.fn().mockResolvedValue(transactions.map((t) => ({ ...t }))),
  };

  // Mock para find com suporte a query
  const findMock = jest.fn((query: any) => {
    return {
      ...findResponse,
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockResolvedValue(transactions),
    };
  });

  return {
    // Mock para criar documentos (suporta array de documentos)
    create: jest.fn(async (data: any, options?: any) => {
      if (Array.isArray(data)) {
        // Mongoose retorna array quando cria múltiplos documentos
        return data.map((d) => ({ _id: `tx-${Math.random()}`, ...d }));
      }
      return { _id: `tx-${Math.random()}`, ...data };
    }),
    findById: jest.fn(async (id) => transactions.find((t) => t._id === id) || null),
    findByIdAndDelete: jest.fn(async (id) => transactions.find((t) => t._id === id) || null),
    deleteMany: jest.fn(async () => ({ deletedCount: 1 })),
    find: findMock,
    countDocuments: jest.fn(async () => transactions.length),
  };
}

function createAuditModel() {
  return { create: jest.fn(async (...args: any[]) => ({ _id: 'audit', ...args[0] })) };
}

function createAccountsService() {
  return {
    getAccountById: jest.fn(async () => ({ _id: account, ownerType: 'user', ownerId: user })),
    getOrCreateDefaultAccount: jest.fn(async () => ({ _id: account, ownerType: 'user', ownerId: user })),
  };
}

function createFamiliesService() {
  return {
    getCurrentFamily: jest.fn(async () => ({ family: { _id: family }, role: 'admin' })),
  };
}

describe('TransactionsService', () => {
  let service: TransactionsService;
  let model: ReturnType<typeof createTransactionModel>;
  let auditModel: ReturnType<typeof createAuditModel>;
  let accountsService: ReturnType<typeof createAccountsService>;
  let familiesService: ReturnType<typeof createFamiliesService>;

  beforeEach(() => {
    model = createTransactionModel();
    auditModel = createAuditModel();
    accountsService = createAccountsService();
    familiesService = createFamiliesService();
    service = new TransactionsService(
      model as any,
      auditModel as any,
      accountsService as any,
      familiesService as any,
    );
  });

  it('cria uma transação e registra auditoria', async () => {
    const tx = await service.createTransaction(user, {
      description: 'Salário',
      amountCents: 150000,
      type: 'income',
      accountId: account.toString(),
      date: '2026-11-18',
      status: 'paid',
    } as any);
    expect(tx.description).toBe('Salário');
    expect(model.create).toHaveBeenCalled();
    expect(auditModel.create).toHaveBeenCalled();
  });

  it('proíbe edição por membro quando não é criador nem admin', async () => {
    const member = new Types.ObjectId();
    const otherTransaction = { _id: 'tx-other', userId: user, ownerType: 'user', ownerId: user };
    model.findById.mockResolvedValueOnce(otherTransaction as any);
    familiesService.getCurrentFamily.mockResolvedValueOnce(null);
    await expect(
      service.updateTransaction(member, 'tx-other', { description: 'x' } as any),
    ).rejects.toThrow(ForbiddenException);
  });

  it('proíbe exclusão de lançamento pessoal por outro usuário', async () => {
    const member = new Types.ObjectId();
    const transaction = { _id: 'tx-1', userId: user, ownerType: 'user', ownerId: user };
    model.findById.mockResolvedValueOnce(transaction as any);
    await expect(service.deleteTransaction(member, 'tx-1')).rejects.toThrow(ForbiddenException);
  });

  it('admin pode excluir lançamento familiar e remove o par da transferência', async () => {
    const transaction = {
      _id: 'tx-1',
      userId: user,
      ownerType: 'family',
      ownerId: family,
      transferId: 'pair-1',
    };
    model.findById.mockResolvedValueOnce(transaction as any);
    await expect(service.deleteTransaction(user, 'tx-1')).resolves.toMatchObject({
      message: expect.any(String),
    });
    expect(model.deleteMany).toHaveBeenCalledWith({ transferId: 'pair-1' });
  });

  it('retorna NotFound para transação inexistente', async () => {
    model.findById.mockResolvedValueOnce(null);
    await expect(service.updateTransaction(user, 'nope', {} as any)).rejects.toThrow(
      NotFoundException,
    );
  });

  // TESTES DE TRANSFERÊNCIA ATÔMICA
  describe('createTransfer', () => {
  it('deve criar dois registros de transferência vinculados', async () => {
      const fromAccount = { _id: new Types.ObjectId(), ownerType: 'user', ownerId: user, name: 'Corrente' };
      const toAccount = { _id: new Types.ObjectId(), ownerType: 'user', ownerId: user, name: 'Poupança' };

      (accountsService.getAccountById as jest.Mock)
        .mockResolvedValueOnce(fromAccount)
        .mockResolvedValueOnce(toAccount);

      // Mock para mongoose.startSession
      const mockSession = {
        withTransaction: jest.fn(async (fn: () => Promise<any>) => fn()),
        endSession: jest.fn(),
      };

      const mongooseMock = {
        startSession: jest.fn(async () => mockSession),
      };

      jest.spyOn(require('mongoose'), 'startSession').mockImplementation(mongooseMock.startSession);

      const result = await service.createTransfer(user, {
        fromAccountId: fromAccount._id.toString(),
        toAccountId: toAccount._id.toString(),
        amountCents: 50000, // R$ 500,00
        date: '2026-12-08',
      } as any);

      expect(result.message).toContain('Transferência realizada');
      expect(model.create).toHaveBeenCalledTimes(2);

      const calls = model.create.mock.calls;
      expect(calls[0][0][0].type).toBe('transfer');
      expect(calls[1][0][0].type).toBe('transfer');
      expect(calls[0][0][0].amountCents).toBe(50000);
      expect(calls[1][0][0].amountCents).toBe(50000);
    });

    it('deve rejeitar transferência para a mesma conta', async () => {
      await expect(
        service.createTransfer(user, {
          fromAccountId: account.toString(),
          toAccountId: account.toString(),
          amountCents: 1000,
          date: '2026-12-08',
        } as any),
      ).rejects.toThrow(/diferentes/i);
    });

    it('deve registrar auditoria da transferência', async () => {
      const fromAccount = { _id: new Types.ObjectId(), ownerType: 'user', ownerId: user, name: 'Corrente' };
      const toAccount = { _id: new Types.ObjectId(), ownerType: 'user', ownerId: user, name: 'Poupança' };

      (accountsService.getAccountById as jest.Mock)
        .mockResolvedValueOnce(fromAccount)
        .mockResolvedValueOnce(toAccount);

      const mockSession = {
        withTransaction: jest.fn(async (fn: () => Promise<any>) => fn()),
        endSession: jest.fn(),
      };

      jest.spyOn(require('mongoose'), 'startSession').mockImplementation(async () => mockSession);

      await service.createTransfer(user, {
        fromAccountId: fromAccount._id.toString(),
        toAccountId: toAccount._id.toString(),
        amountCents: 1000,
        date: '2026-12-08',
      } as any);

      expect(auditModel.create).toHaveBeenCalled();
      const auditCall = auditModel.create.mock.calls[0]?.[0];
      if (auditCall?.changes) {
        expect(auditCall.changes.type).toBe('transfer');
      }
    });
  });

  // TESTES DE LISTAGEM COM FILTROS
  describe('listTransactions', () => {
    it('deve listar transações do usuário (scope user)', async () => {
      const filter = { scope: 'user' as const, page: 1, limit: 10 };

      familiesService.getCurrentFamily.mockResolvedValueOnce(null);

      model.find.mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockResolvedValue([]),
      });

      await service.listTransactions(user, filter as any);

      expect(model.find).toHaveBeenCalledWith(
        expect.objectContaining({
          ownerType: 'user',
          ownerId: user,
        })
      );
    });

    it('deve listar transações da família (scope family)', async () => {
      const filter = { scope: 'family' as const, page: 1, limit: 10 };

      familiesService.getCurrentFamily.mockResolvedValueOnce({
        family: { _id: family },
        role: 'admin',
      });

      model.find.mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockResolvedValue([]),
      });

      await service.listTransactions(user, filter as any);

      expect(model.find).toHaveBeenCalledWith(
        expect.objectContaining({
          ownerType: 'family',
          ownerId: family,
        })
      );
    });

    it('deve aplicar filtros de tipo e data', async () => {
      const filter = {
        scope: 'user' as const,
        type: 'expense' as const,
        startDate: '2026-01-01',
        endDate: '2026-12-31',
        page: 1,
        limit: 20,
      };

      familiesService.getCurrentFamily.mockResolvedValueOnce(null);

      model.find.mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockResolvedValue([]),
      });

      await service.listTransactions(user, filter as any);

      const query = model.find.mock.calls[0][0];
      expect(query.type).toBe('expense');
      expect(query.date.$gte).toBeInstanceOf(Date);
      expect(query.date.$lte).toBeInstanceOf(Date);
    });
  });

  // TESTES DE PERMISSÕES
  describe('permissões de edição', () => {
    it('deve permitir criador editar lançamento pessoal', async () => {
      const transaction = {
        _id: 'tx-1',
        userId: user,
        ownerType: 'user',
        ownerId: user,
        description: 'Original',
      };

      model.findById.mockResolvedValueOnce(transaction as any);
      (transaction as any).save = jest.fn();

      const result = await service.updateTransaction(user, 'tx-1', {
        description: 'Editado',
      } as any);

      expect(result.description).toBe('Editado');
    });

    it('deve permitir admin familiar editar lançamento de membro', async () => {
      const member = new Types.ObjectId();
      const transaction = {
        _id: 'tx-1',
        userId: member,
        ownerType: 'family',
        ownerId: family,
        description: 'Lançamento do membro',
      };

      model.findById.mockResolvedValueOnce(transaction as any);
      familiesService.getCurrentFamily.mockResolvedValueOnce({
        family: { _id: family },
        role: 'admin',
      });
      (transaction as any).save = jest.fn();

      await service.updateTransaction(user, 'tx-1', {
        description: 'Editado pelo admin',
      } as any);

      expect((transaction as any).description).toBe('Editado pelo admin');
    });

    it('deve impedir membro não-admin de editar lançamento de outro', async () => {
      const member1 = new Types.ObjectId();
      const member2 = new Types.ObjectId();
      const transaction = {
        _id: 'tx-1',
        userId: member1,
        ownerType: 'family',
        ownerId: family,
      };

      model.findById.mockResolvedValueOnce(transaction as any);
      familiesService.getCurrentFamily.mockResolvedValueOnce({
        family: { _id: family },
        role: 'member',
      });

      await expect(
        service.updateTransaction(member2, 'tx-1', {
          description: 'Tentativa',
        } as any),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});