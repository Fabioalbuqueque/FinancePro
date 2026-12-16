import { BudgetsService } from './budgets.service';
import { Types } from 'mongoose';

describe('BudgetsService', () => {
  let service: BudgetsService;
  let budgetModel: any;
  let transactionModel: any;

  beforeEach(() => {
    budgetModel = {
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
    };
    transactionModel = {
      aggregate: jest.fn(),
      find: jest.fn(),
    };
    service = new BudgetsService(budgetModel, transactionModel);
  });

  describe('createBudget', () => {
    it('should create a new budget', async () => {
      const userId = new Types.ObjectId();
      const dto = {
        month: 6,
        year: 2024,
        totalBudgetCents: 1000000,
      };

      const mockBudget = {
        _id: new Types.ObjectId(),
        userId,
        month: dto.month,
        year: dto.year,
        totalBudgetCents: dto.totalBudgetCents,
        status: 'active',
      };

      budgetModel.findOne.mockResolvedValue(null);
      budgetModel.create.mockResolvedValue(mockBudget);

      const result = await service.createBudget(userId, dto as any);

      expect(result._id).toBeDefined();
      expect(result.totalBudgetCents).toBe(1000000);
      expect(budgetModel.create).toHaveBeenCalled();
    });

    it('should throw if budget already exists for the month', async () => {
      const userId = new Types.ObjectId();
      const dto = {
        month: 6,
        year: 2024,
        totalBudgetCents: 1000000,
      };

      budgetModel.findOne.mockResolvedValue({ _id: new Types.ObjectId() });

      await expect(service.createBudget(userId, dto as any)).rejects.toThrow(
        /já tem um orçamento/i
      );
    });
  });

  describe('getCurrentBudget', () => {
    it('should return null if no active budget', async () => {
      const userId = new Types.ObjectId();

      budgetModel.findOne.mockResolvedValue(null);

      const result = await service.getCurrentBudget(userId);

      expect(result).toBeNull();
    });

    it('should calculate spending and remaining', async () => {
      const userId = new Types.ObjectId();
      const now = new Date();
      const mockBudget = {
        _id: new Types.ObjectId(),
        userId,
        month: now.getMonth() + 1,
        year: now.getFullYear(),
        totalBudgetCents: 500000,
        status: 'active',
        toObject: () => ({
          _id: new Types.ObjectId().toString(),
          userId: userId.toString(),
          month: now.getMonth() + 1,
          year: now.getFullYear(),
          totalBudgetCents: 500000,
        }),
        save: jest.fn(),
      };

      budgetModel.findOne.mockResolvedValue(mockBudget);
      transactionModel.aggregate.mockResolvedValue([
        { _id: 'category-1', totalSpentCents: 200000, count: 10 },
        { _id: 'category-2', totalSpentCents: 100000, count: 5 },
      ]);

      const result = await service.getCurrentBudget(userId);

      expect(result.totalSpentCents).toBe(300000);
      expect(result.remainingCents).toBe(200000);
      expect(result.percentageUsed).toBe(60);
    });
  });

  describe('updateBudget', () => {
    it('should throw NotFoundException if budget not found', async () => {
      const userId = new Types.ObjectId();
      const budgetId = new Types.ObjectId().toString();

      budgetModel.findOne.mockResolvedValue(null);

      await expect(
        service.updateBudget(userId, budgetId, { totalBudgetCents: 2000000 } as any)
      ).rejects.toThrow(/não encontrado/i);
    });

    it('should update budget totals', async () => {
      const userId = new Types.ObjectId();
      const budgetId = new Types.ObjectId().toString();
      const mockBudget = {
        _id: budgetId,
        userId,
        totalBudgetCents: 1000000,
        status: 'active',
        save: jest.fn().mockResolvedValue(undefined),
      };

      budgetModel.findOne.mockResolvedValue(mockBudget);

      const result = await service.updateBudget(userId, budgetId, {
        totalBudgetCents: 2000000,
      } as any);

      expect(result.totalBudgetCents).toBe(2000000);
      expect(mockBudget.save).toHaveBeenCalled();
    });
  });

  describe('deleteBudget', () => {
    it('should archive budget instead of deleting', async () => {
      const userId = new Types.ObjectId();
      const budgetId = new Types.ObjectId().toString();
      const mockBudget = {
        _id: budgetId,
        userId,
        status: 'active',
        save: jest.fn().mockResolvedValue(undefined),
      };

      budgetModel.findOne.mockResolvedValue(mockBudget);

      const result = await service.deleteBudget(userId, budgetId);

      expect(mockBudget.status).toBe('archived');
      expect(mockBudget.save).toHaveBeenCalled();
      expect(result.message).toContain('arquivado');
    });

    it('should throw NotFoundException if budget not found', async () => {
      const userId = new Types.ObjectId();
      const budgetId = new Types.ObjectId().toString();

      budgetModel.findOne.mockResolvedValue(null);

      await expect(service.deleteBudget(userId, budgetId)).rejects.toThrow(
        /não encontrado/i
      );
    });
  });
});
