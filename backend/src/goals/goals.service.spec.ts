import { GoalsService } from './goals.service';
import { Types } from 'mongoose';

describe('GoalsService', () => {
  let service: GoalsService;
  let goalModel: any;

  beforeEach(() => {
    goalModel = {
      findOne: jest.fn(),
      find: jest.fn(),
      create: jest.fn(),
      deleteOne: jest.fn(),
    };
    service = new GoalsService(goalModel);
  });

  describe('createGoal', () => {
    it('should create a goal', async () => {
      const userId = new Types.ObjectId();
      const dto = {
        name: 'Comprar casa',
        targetAmountCents: 50000000,
        currentAmountCents: 10000000,
        deadline: '2025-12-31',
        description: 'Entrada para casa',
      };

      const mockGoal = {
        _id: new Types.ObjectId(),
        userId,
        name: dto.name,
        targetAmountCents: dto.targetAmountCents,
        currentAmountCents: dto.currentAmountCents,
        status: 'active',
      };

      goalModel.create.mockResolvedValue(mockGoal);

      const result = await service.createGoal(userId, dto as any);

      expect(result.name).toBe('Comprar casa');
      expect(goalModel.create).toHaveBeenCalled();
    });

    it('should throw if current amount is greater than or equal to target', async () => {
      const userId = new Types.ObjectId();
      const dto = {
        name: 'Meta inválida',
        targetAmountCents: 1000000,
        currentAmountCents: 1000000,
      };

      await expect(service.createGoal(userId, dto as any)).rejects.toThrow(
        /maior ou igual/i
      );
    });
  });

  describe('listGoals', () => {
    it('should list active goals', async () => {
      const userId = new Types.ObjectId();

      goalModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue([
          {
            _id: new Types.ObjectId(),
            userId,
            name: 'Meta 1',
            targetAmountCents: 1000000,
            currentAmountCents: 500000,
            deadline: new Date('2025-12-31'),
            status: 'active',
            toObject: () => ({
              _id: new Types.ObjectId().toString(),
              name: 'Meta 1',
              targetAmountCents: 1000000,
              currentAmountCents: 500000,
            }),
          },
          {
            _id: new Types.ObjectId(),
            userId,
            name: 'Meta 2',
            targetAmountCents: 2000000,
            currentAmountCents: 4000000,
            deadline: new Date('2025-06-30'),
            status: 'active',
            toObject: () => ({
              _id: new Types.ObjectId().toString(),
              name: 'Meta 2',
              targetAmountCents: 2000000,
              currentAmountCents: 4000000,
            }),
          },
        ]),
      } as any);

      const result = await service.listGoals(userId);

      expect(result).toHaveLength(2);
      expect(result[0].progressPercentage).toBe(50);
      expect(result[1].progressPercentage).toBe(100);
    });
  });

  describe('getGoalById', () => {
    it('should throw NotFoundException if goal not found', async () => {
      const userId = new Types.ObjectId();
      const goalId = new Types.ObjectId().toString();

      goalModel.findOne.mockResolvedValue(null);

      await expect(service.getGoalById(userId, goalId)).rejects.toThrow(
        /não encontrada/i
      );
    });

    it('should return goal with progress', async () => {
      const userId = new Types.ObjectId();
      const goalId = new Types.ObjectId().toString();
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 30);
      const mockGoal = {
        _id: goalId,
        userId,
        name: 'Meta Teste',
        targetAmountCents: 1000000,
        currentAmountCents: 250000,
        deadline: futureDate,
        status: 'active',
        toObject: () => ({
          _id: goalId,
          name: 'Meta Teste',
          targetAmountCents: 1000000,
          currentAmountCents: 250000,
        }),
      };

      goalModel.findOne.mockResolvedValue(mockGoal);

      const result = await service.getGoalById(userId, goalId);

      expect(result.progressPercentage).toBe(25);
      expect(result.daysRemaining).toBeGreaterThanOrEqual(29);
    });
  });

  describe('addContribution', () => {
    it('should throw NotFoundException if goal not found', async () => {
      const userId = new Types.ObjectId();
      const goalId = new Types.ObjectId().toString();

      goalModel.findOne.mockResolvedValue(null);

      await expect(service.addContribution(userId, goalId, 100000)).rejects.toThrow(
        /não encontrada/i
      );
    });

    it('should add contribution and check if goal is completed', async () => {
      const userId = new Types.ObjectId();
      const goalId = new Types.ObjectId().toString();
      const mockGoal = {
        _id: goalId,
        userId,
        name: 'Meta Teste',
        targetAmountCents: 500000,
        currentAmountCents: 400000,
        status: 'active',
        save: jest.fn().mockResolvedValue(undefined),
      };

      goalModel.findOne.mockResolvedValue(mockGoal);

      const result = await service.addContribution(userId, goalId, 150000);

      expect(mockGoal.currentAmountCents).toBe(500000);
      expect(mockGoal.status).toBe('completed');
      expect(result.message).toContain('Meta alcançada');
    });

    it('should throw if contribution is not positive', async () => {
      const userId = new Types.ObjectId();
      const goalId = new Types.ObjectId().toString();
      const mockGoal = {
        _id: goalId,
        userId,
        name: 'Meta Teste',
        targetAmountCents: 500000,
        currentAmountCents: 100000,
        status: 'active',
        save: jest.fn().mockResolvedValue(undefined),
      };

      goalModel.findOne.mockResolvedValue(mockGoal);

      await expect(service.addContribution(userId, goalId, -1000)).rejects.toThrow(
        /maior que zero/i
      );
    });
  });

  describe('deleteGoal', () => {
    it('should throw NotFoundException if goal not found', async () => {
      const userId = new Types.ObjectId();
      const goalId = new Types.ObjectId().toString();

      goalModel.findOne.mockResolvedValue(null);

      await expect(service.deleteGoal(userId, goalId)).rejects.toThrow(
        /não encontrada/i
      );
    });

    it('should delete goal', async () => {
      const userId = new Types.ObjectId();
      const goalId = new Types.ObjectId().toString();
      const mockGoal = {
        _id: goalId,
        userId,
        name: 'Meta Teste',
        deleteOne: jest.fn().mockResolvedValue({ deletedCount: 1 }),
      };

      goalModel.findOne.mockResolvedValue(mockGoal);

      const result = await service.deleteGoal(userId, goalId);

      expect(mockGoal.deleteOne).toHaveBeenCalled();
      expect(result.message).toContain('excluída');
    });
  });
});
