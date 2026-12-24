import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { getTasks, createTask, updateTask, deleteTask, getStats } from '../controllers/taskController.js';
const router = Router();
router.use(protect);
router.get('/stats', getStats);
router.route('/').get(getTasks).post(createTask);
router.route('/:id').put(updateTask).delete(deleteTask);
export default router;
