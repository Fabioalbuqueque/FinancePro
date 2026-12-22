import { CategoriesService } from './categories.service';
import { Types } from 'mongoose';

describe('CategoriesService', () => {
  let service: CategoriesService;
  let model: any;
  let familiesService: any;

  beforeEach(() => {
    model = {
      find: jest.fn(),
      create: jest.fn(),
      countDocuments: jest.fn(),
      insertMany: jest.fn(),
    };
    familiesService = {
      getCurrentFamily: jest.fn(),
    };
    service = new CategoriesService(model, familiesService);
  });

  describe('listCategories', () => {
    it('should return system and user categories', async () => {
      const userId = new Types.ObjectId();
      const mockCategories = [
        { _id: new Types.ObjectId(), name: 'Salário', type: 'income', scope: 'system' },
        { _id: new Types.ObjectId(), name: 'Alimentação', type: 'expense', scope: 'user', ownerId: userId },
      ];

      familiesService.getCurrentFamily.mockResolvedValue(null);
      model.find.mockReturnValue({
        sort: jest.fn().mockReturnValue([]),
      } as any);

      const result = await service.listCategories(userId);

      expect(model.find).toHaveBeenCalled();
    });

    it('should include family categories if user has active family', async () => {
      const userId = new Types.ObjectId();
      const familyId = new Types.ObjectId();

      familiesService.getCurrentFamily.mockResolvedValue({
        family: { _id: familyId },
        role: 'member' as const,
      });
      model.find.mockReturnValue({
        sort: jest.fn().mockReturnValue([]),
      } as any);

      const result = await service.listCategories(userId);

      expect(model.find).toHaveBeenCalled();
    });
  });

  describe('createCustomCategory', () => {
    it('should create a user category', async () => {
      const userId = new Types.ObjectId();
      const dto = {
        name: 'Categoria Teste',
        type: 'expense' as const,
        scope: 'user' as const,
      };

      const mockCategory = {
        _id: new Types.ObjectId(),
        name: dto.name,
        type: dto.type,
        scope: dto.scope,
        ownerId: userId,
        icon: 'bookmark',
        isActive: true,
      };

      familiesService.getCurrentFamily.mockResolvedValue(null);
      model.create.mockResolvedValue(mockCategory);

      const result = await service.createCustomCategory(userId, dto as any);

      expect(result.name).toBe('Categoria Teste');
      expect(model.create).toHaveBeenCalled();
    });

    it('should create a family category if user has active family', async () => {
      const userId = new Types.ObjectId();
      const familyId = new Types.ObjectId();
      const dto = {
        name: 'Categoria Família',
        type: 'expense' as const,
        scope: 'family' as const,
      };

      const mockCategory = {
        _id: new Types.ObjectId(),
        name: dto.name,
        type: dto.type,
        scope: dto.scope,
        ownerId: familyId,
        icon: 'bookmark',
        isActive: true,
      };

      familiesService.getCurrentFamily.mockResolvedValue({
        family: { _id: familyId },
        role: 'admin' as const,
      });
      model.create.mockResolvedValue(mockCategory);

      const result = await service.createCustomCategory(userId, dto as any);

      expect(result.ownerId).toBe(familyId);
    });
  });

  describe('onModuleInit (seedDefaultCategories)', () => {
    it('should seed default categories if not exists', async () => {
      model.countDocuments.mockResolvedValue(0);
      model.insertMany.mockResolvedValue({ insertedCount: 12 });

      await service.onModuleInit();

      expect(model.insertMany).toHaveBeenCalled();
    });

    it('should not seed if categories already exist', async () => {
      model.countDocuments.mockResolvedValue(10);

      await service.onModuleInit();

      expect(model.insertMany).not.toHaveBeenCalled();
    });
  });
});
