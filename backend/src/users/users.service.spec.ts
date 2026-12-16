import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { UsersService } from './users.service';
import { User, UserDocument } from './schemas/user.schema';
import { NotFoundException } from '@nestjs/common';

describe('UsersService', () => {
  let service: UsersService;

  const mockUserModel = {
    create: jest.fn(),
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
    save: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: getModelToken(User.name),
          useValue: mockUserModel,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  describe('getOrCreateUser', () => {
    it('should create a new user if not exists', async () => {
      const authUser = {
        uid: 'test-uid',
        email: 'test@example.com',
        name: 'Test User',
      };

      mockUserModel.findOne.mockResolvedValue(null);
      mockUserModel.create.mockResolvedValue({
        _id: 'user-123',
        ...authUser,
      });

      const result = await service.getOrCreateUser(authUser as any);

      expect(result._id).toBe('user-123');
      expect(mockUserModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          firebaseUid: 'test-uid',
          email: 'test@example.com',
        })
      );
    });

    it('should return existing user if found', async () => {
      const authUser = {
        uid: 'test-uid',
        email: 'test@example.com',
        name: 'Test User',
      };

      const existingUser = {
        _id: 'user-123',
        firebaseUid: 'test-uid',
        email: 'test@example.com',
        name: 'Test User',
        status: 'active',
      } as unknown as UserDocument;

      mockUserModel.findOne.mockResolvedValueOnce(existingUser);

      const result = await service.getOrCreateUser(authUser as any);

      expect(result._id).toBe('user-123');
      expect(result.email).toBe('test@example.com');
    });
  });

  describe('getProfile', () => {
    it('should throw NotFoundException if user not found', async () => {
      mockUserModel.findOne.mockResolvedValue(null);

      await expect(service.getProfile('test-uid')).rejects.toThrow(NotFoundException);
    });

    it('should return user profile', async () => {
      const user = {
        _id: 'user-123',
        firebaseUid: 'test-uid',
        email: 'test@example.com',
        name: 'Test User',
        status: 'active',
      } as unknown as UserDocument;

      mockUserModel.findOne.mockResolvedValue(user);

      const result = await service.getProfile('test-uid');

      expect(result._id).toBe('user-123');
      expect(result.email).toBe('test@example.com');
    });
  });

  describe('updateProfile', () => {
    it('should throw NotFoundException if user not found', async () => {
      mockUserModel.findOneAndUpdate.mockResolvedValue(null);

      await expect(
        service.updateProfile('test-uid', { name: 'New Name' } as any)
      ).rejects.toThrow(NotFoundException);
    });

    it('should update user profile', async () => {
      const updatedUser = {
        _id: 'user-123',
        firebaseUid: 'test-uid',
        email: 'test@example.com',
        name: 'New Name',
        status: 'active',
      } as unknown as UserDocument;

      mockUserModel.findOneAndUpdate.mockResolvedValue(updatedUser);

      const result = await service.updateProfile('test-uid', {
        name: 'New Name',
      } as any);

      expect(result.name).toBe('New Name');
      expect(mockUserModel.findOneAndUpdate).toHaveBeenCalledWith(
        { firebaseUid: 'test-uid' },
        expect.any(Object),
        expect.objectContaining({ new: true })
      );
    });
  });
});
