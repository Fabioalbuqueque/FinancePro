import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Family, FamilyDocument } from './schemas/family.schema';
import { FamilyMember, FamilyMemberDocument } from './schemas/family-member.schema';
import { Invitation, InvitationDocument } from './schemas/invitation.schema';
import { User, UserDocument } from '../users/schemas/user.schema';
import { CreateFamilyDto } from './dto/create-family.dto';
import { InviteMemberDto } from './dto/invite-member.dto';
import { UpdateFamilyDto } from './dto/update-family.dto';
import { AcceptInvitationDto } from './dto/accept-invitation.dto';
import { RejectInvitationDto } from './dto/reject-invitation.dto';

@Injectable()
export class FamiliesService {
  constructor(
    @InjectModel(Family.name) private readonly familyModel: Model<FamilyDocument>,
    @InjectModel(FamilyMember.name) private readonly memberModel: Model<FamilyMemberDocument>,
    @InjectModel(Invitation.name) private readonly invitationModel: Model<InvitationDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {}

  async createFamily(userId: Types.ObjectId, dto: CreateFamilyDto) {
    const family = await this.familyModel.create({
      name: dto.name,
      ownerId: userId,
      status: 'active',
    });

    // O criador é automaticamente adicionado como Administrador ativo
    await this.memberModel.create({
      familyId: family._id,
      userId,
      role: 'admin',
      status: 'active',
      joinedAt: new Date(),
    });

    return family;
  }

  async getCurrentFamily(userId: Types.ObjectId) {
    const membership = await this.memberModel
      .findOne({ userId, status: 'active' })
      .populate('familyId');

    if (!membership || !membership.familyId) {
      return null;
    }

    return {
      family: membership.familyId,
      role: membership.role,
    };
  }

  async getFamilyMembers(userId: Types.ObjectId) {
    const current = await this.getCurrentFamily(userId);
    if (!current) {
      throw new NotFoundException('Você não pertence a nenhum grupo familiar ativo');
    }

    const familyId = (current.family as any)._id;
    const members = await this.memberModel
      .find({ familyId, status: 'active' })
      .populate('userId', 'name email preferences.theme');

    return members;
  }

  async inviteMember(userId: Types.ObjectId, dto: InviteMemberDto) {
    const current = await this.getCurrentFamily(userId);
    if (!current) {
      throw new BadRequestException('Você precisa criar ou pertencer a uma família primeiro');
    }

    if (current.role !== 'admin') {
      throw new ForbiddenException('Apenas administradores podem convidar membros');
    }

    const familyId = (current.family as any)._id;

    // Verificar se o usuário já existe
    const targetUser = await this.userModel.findOne({ email: dto.email.toLowerCase() });
    if (targetUser) {
      const existingMember = await this.memberModel.findOne({
        familyId,
        userId: targetUser._id,
        status: 'active',
      });
      if (existingMember) {
        throw new BadRequestException('Este usuário já é participante da família');
      }

      // Adiciona como membro ativo diretamente
      return this.memberModel.create({
        familyId,
        userId: targetUser._id,
        role: dto.role || 'member',
        status: 'active',
        joinedAt: new Date(),
      });
    }

    // Caso não exista ainda, registra o convite
    const invitation = await this.invitationModel.create({
      familyId,
      email: dto.email.toLowerCase(),
      invitedBy: userId,
      role: dto.role || 'member',
      status: 'pending',
    });

    return invitation;
  }

  async removeMember(adminUserId: Types.ObjectId, memberRecordId: string) {
    const current = await this.getCurrentFamily(adminUserId);
    if (!current || current.role !== 'admin') {
      throw new ForbiddenException('Apenas administradores podem remover membros');
    }

    const member = await this.memberModel.findById(memberRecordId);
    if (!member) {
      throw new NotFoundException('Membro não encontrado');
    }

    if (member.userId.toString() === adminUserId.toString()) {
      throw new BadRequestException('O administrador proprietário não pode remover a si mesmo');
    }

    member.status = 'removed';
    await member.save();

    return { message: 'Participante removido com sucesso' };
  }

  async updateFamily(familyId: string, userId: Types.ObjectId, dto: UpdateFamilyDto) {
    const current = await this.getCurrentFamily(userId);
    if (!current) {
      throw new NotFoundException('Você não pertence a nenhuma família ativa');
    }

    if (current.role !== 'admin') {
      throw new ForbiddenException('Apenas administradores podem editar a família');
    }

    if ((current.family as any)._id.toString() !== familyId) {
      throw new ForbiddenException('Você não tem permissão para editar esta família');
    }

    const family = await this.familyModel.findById(familyId);
    if (!family) {
      throw new NotFoundException('Família não encontrada');
    }

    if (dto.name !== undefined && dto.name.trim()) {
      family.name = dto.name.trim();
    }

    await family.save();
    return family;
  }

  async leaveFamily(userId: Types.ObjectId, familyId: string) {
    const current = await this.getCurrentFamily(userId);
    if (!current) {
      throw new NotFoundException('Você não pertence a nenhuma família ativa');
    }

    const family = await this.familyModel.findById(familyId);
    if (!family) {
      throw new NotFoundException('Família não encontrada');
    }

    if ((family as any).ownerId.toString() === userId.toString()) {
      throw new BadRequestException(
        'O administrador da família não pode sair; transfira a administração ou exclua a família.'
      );
    }

    const membership = await this.memberModel.findOne({
      familyId: (family as any)._id,
      userId,
      status: 'active',
    });

    if (!membership) {
      throw new NotFoundException('Você não é membro ativo desta família');
    }

    membership.status = 'removed';
    await membership.save();

    return { message: 'Você saiu da família com sucesso' };
  }

  async deleteFamily(familyId: string, userId: Types.ObjectId) {
    const current = await this.getCurrentFamily(userId);
    if (!current) {
      throw new NotFoundException('Você não pertence a nenhuma família ativa');
    }

    if ((current.family as any)._id.toString() !== familyId) {
      throw new ForbiddenException('Você não tem permissão para excluir esta família');
    }

    if (current.role !== 'admin') {
      throw new ForbiddenException('Apenas administradores podem excluir a família');
    }

    const family = await this.familyModel.findById(familyId);
    if (!family) {
      throw new NotFoundException('Família não encontrada');
    }

    // Arquiva todos os membros e a família
    await this.memberModel.updateMany({ familyId }, { status: 'removed' });
    family.status = 'disabled';
    await family.save();

    return { message: 'Família excluída com sucesso' };
  }

  /**
   * Lista convites pendentes para o usuário autenticado
   * Baseado no e-mail do usuário
   */
  async getPendingInvitations(userId: Types.ObjectId) {
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new NotFoundException('Usuário não encontrado');
    }

    const invitations = await this.invitationModel
      .find({ email: user.email, status: 'pending' })
      .populate('familyId', 'name')
      .populate('invitedBy', 'name email');

    return invitations;
  }

  /**
   * Aceitar um convite
   * O usuário é adicionado à família como membro ativo
   */
  async acceptInvitation(userId: Types.ObjectId, dto: AcceptInvitationDto) {
    const invitation = await this.invitationModel
      .findById(dto.invitationId)
      .populate('familyId', 'name ownerId')
      .populate('invitedBy', 'name');

    if (!invitation || invitation.status !== 'pending') {
      throw new NotFoundException('Convite não encontrado ou já foi processado');
    }

    const user = await this.userModel.findById(userId);
    if (!user || invitation.email.toLowerCase() !== user.email.toLowerCase()) {
      throw new ForbiddenException('Você não é o destinatário deste convite');
    }

    // Verificar se já é membro
    const existingMember = await this.memberModel.findOne({
      familyId: invitation.familyId,
      userId,
      status: 'active',
    });

    if (existingMember) {
      invitation.status = 'rejected';
      await invitation.save();
      throw new BadRequestException('Você já é membro desta família');
    }

    // Adicionar como membro ativo
    await this.memberModel.create({
      familyId: invitation.familyId,
      userId,
      role: invitation.role,
      status: 'active',
      joinedAt: new Date(),
    });

    invitation.status = 'accepted';
    await invitation.save();

    return {
      message: 'Você foi adicionado à família com sucesso',
      family: (invitation.familyId as any).name,
    };
  }

  /**
   * Rejeitar um convite
   */
  async rejectInvitation(userId: Types.ObjectId, dto: RejectInvitationDto) {
    const invitation = await this.invitationModel.findById(dto.invitationId);

    if (!invitation || invitation.status !== 'pending') {
      throw new NotFoundException('Convite não encontrado ou já foi processado');
    }

    const user = await this.userModel.findById(userId);
    if (!user || invitation.email.toLowerCase() !== user.email.toLowerCase()) {
      throw new ForbiddenException('Você não é o destinatário deste convite');
    }

    invitation.status = 'rejected';
    await invitation.save();

    return { message: 'Convite rejeitado com sucesso' };
  }
}
