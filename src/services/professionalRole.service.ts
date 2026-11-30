import { NotFoundError } from '../lib/errors';
import {
  professionalRoleRepository,
  type ListProfessionalRolesOptions,
  type ProfessionalRoleUpdate,
} from '../repositories/professionalRole.repository';
import { appEvents } from '../lib/events';
import { PROFESSIONAL_ROLE_EVENTS } from '../events/professionalRole.events';

export const professionalRoleService = {
  async createRole(userId: string, data: {
    jobTitle: string;
    professionalLevel?: string;
    industry?: string;
    employmentType?: string;
    organisation?: string;
    description?: string;
    responsibilities?: string[];
    isActive?: boolean;
  }) {
    const role = await professionalRoleRepository.create(userId, data);

    appEvents.emit(PROFESSIONAL_ROLE_EVENTS.CREATED, {
      userId,
      professionalRoleId: role.id,
      jobTitle: role.jobTitle,
    });

    return role;
  },

  async listRoles(userId: string, options: ListProfessionalRolesOptions) {
    return professionalRoleRepository.listForUser(userId, options);
  },

  async getRoleForUser(id: string, userId: string) {
    const role = await professionalRoleRepository.findByIdForUser(id, userId);
    if (!role) throw new NotFoundError('Professional role not found');
    return role;
  },

  async updateRole(id: string, userId: string, data: ProfessionalRoleUpdate) {
    const role = await professionalRoleRepository.findByIdForUser(id, userId);
    if (!role) throw new NotFoundError('Professional role not found');
    return professionalRoleRepository.updateById(id, userId, data);
  },

  async updateRoleStatus(id: string, userId: string, isActive: boolean) {
    const role = await professionalRoleRepository.findByIdForUser(id, userId);
    if (!role) throw new NotFoundError('Professional role not found');
    return professionalRoleRepository.updateStatus(id, userId, isActive);
  },

  async deleteRole(id: string, userId: string) {
    const role = await professionalRoleRepository.findByIdForUser(id, userId);
    if (!role) throw new NotFoundError('Professional role not found');

    await professionalRoleRepository.softDelete(id, userId);

    appEvents.emit(PROFESSIONAL_ROLE_EVENTS.DELETED, {
      deletedBy: userId,
      professionalRoleId: role.id,
      jobTitle: role.jobTitle,
    });

    return {
      deleted: true,
      message: 'Professional role deleted successfully',
    };
  },
};
