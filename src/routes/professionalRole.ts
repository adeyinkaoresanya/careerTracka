import { Router } from 'express';
import { authenticate } from '../middleware';
import { validate } from '../middleware/validate';
import * as professionalRoleController from '../controllers/professionalRole.controller';
import {
  createProfessionalRoleSchema,
  listProfessionalRolesSchema,
  professionalRoleParamsSchema,
  updateProfessionalRoleSchema,
  updateProfessionalRoleStatusSchema,
} from '../validators/professionalRole.validator';

const router = Router();
router.use(authenticate);

router.post('/', validate(createProfessionalRoleSchema), professionalRoleController.createProfessionalRole);
router.get('/', validate(listProfessionalRolesSchema), professionalRoleController.listProfessionalRoles);
router.get('/:id', validate(professionalRoleParamsSchema), professionalRoleController.getProfessionalRole);
router.patch('/:id/status', validate(professionalRoleParamsSchema), validate(updateProfessionalRoleStatusSchema), professionalRoleController.updateProfessionalRoleStatus);
router.patch('/:id', validate(professionalRoleParamsSchema), validate(updateProfessionalRoleSchema), professionalRoleController.updateProfessionalRole);
router.delete('/:id', validate(professionalRoleParamsSchema), professionalRoleController.deleteProfessionalRole);

export default router;
