import { ReportsService } from './reports.service';
import { Types } from 'mongoose';

describe('ReportsService', () => {
  let service: ReportsService;
  let transactionModel: any;
  let familiesService: any;

  beforeEach(() => {
    transactionModel = {
      aggregate: jest.fn(),
    };
    familiesService = {
      getCurrentFamily: jest.fn(),
    };
    service = new ReportsService(transactionModel, familiesService);
  });

  describe('getMonthlyReport', () => {
    it('should return monthly report with expenses by category', async () => {
      const userId = new Types.ObjectId();

      // Simula a família do usuário
      familiesService.getCurrentFamily.mockResolvedValue(null);

      // Simula as agregações
      const mockExpensesByCategory = [
        {
          _id: 'category-1',
          totalCents: 100000,
          count: 5,
          category: { name: 'Alimentação', icon: 'restaurant' },
        },
        {
          _id: 'category-2',
          totalCents: 50000,
          count: 2,
          category: { name: 'Transporte', icon: 'car' },
        },
      ];

      const mockTotals = [
        { _id: 'income', totalCents: 2000000 },
        { _id: 'expense', totalCents: 150000 },
      ];

      transactionModel.aggregate
        .mockResolvedValueOnce(mockExpensesByCategory) // primeira chamada: expenses by category
        .mockResolvedValueOnce(mockTotals); // segunda chamada: totals

      const result = await service.getMonthlyReport(
        userId,
        6,
        2024,
        'all'
      );

      expect(result.period).toEqual({ month: 6, year: 2024 });
      expect(result.totalIncomeCents).toBe(2000000);
      expect(result.totalExpenseCents).toBe(150000);
      expect(result.netSavingsCents).toBe(1850000);
      expect(result.expensesByCategory).toHaveLength(2);
      expect(result.expensesByCategory[0].categoryName).toBe('Alimentação');
      expect(result.expensesByCategory[0].percentage).toBe('66.7');
    });

    it('should return empty report if no transactions', async () => {
      const userId = new Types.ObjectId();

      familiesService.getCurrentFamily.mockResolvedValue(null);

      transactionModel.aggregate
        .mockResolvedValueOnce([]) // empty expenses by category
        .mockResolvedValueOnce([]); // empty totals

      const result = await service.getMonthlyReport(
        userId,
        6,
        2024,
        'user'
      );

      expect(result.totalIncomeCents).toBe(0);
      expect(result.totalExpenseCents).toBe(0);
      expect(result.netSavingsCents).toBe(0);
      expect(result.expensesByCategory).toHaveLength(0);
    });

    it('should include family transactions if user has active family', async () => {
      const userId = new Types.ObjectId();
      const familyId = new Types.ObjectId();

      familiesService.getCurrentFamily.mockResolvedValue({
        family: { _id: familyId },
        role: 'member' as const,
      });

      const mockExpensesByCategory = [
        {
          _id: 'category-1',
          totalCents: 50000,
          count: 1,
          category: { name: 'Contas da Família', icon: 'home' },
        },
      ];

      transactionModel.aggregate
        .mockResolvedValueOnce(mockExpensesByCategory)
        .mockResolvedValueOnce([
          { _id: 'income', totalCents: 100000 },
          { _id: 'expense', totalCents: 50000 },
        ]);

      const result = await service.getMonthlyReport(
        userId,
        6,
        2024,
        'family'
      );

      expect(result.expensesByCategory).toHaveLength(1);
      expect(result.expensesByCategory[0].categoryName).toBe('Contas da Família');
    });
  });
});
