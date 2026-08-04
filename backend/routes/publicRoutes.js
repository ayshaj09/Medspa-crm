import { Router } from 'express';
import { resolvePublicWorkspace } from '../middleware/publicTenant.js';
import { handleChat } from '../controllers/publicChatController.js';
import { submitIntake } from '../controllers/publicIntakeController.js';
import { getPublicConfig } from '../controllers/publicWorkspaceController.js';

const router = Router();

router.get('/:workspaceSubdomain/config', resolvePublicWorkspace, getPublicConfig);
router.post('/chat', resolvePublicWorkspace, handleChat);
router.post('/intake', resolvePublicWorkspace, submitIntake);

export default router;
