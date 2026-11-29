
import express from 'express';

import {
    getTasks,
    createTask,
    updateTask,
    deleteTask
} from '../controllers/taskController.js';

import { authMiddleware } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/:groupId', authMiddleware, getTasks);

router.post('/:groupId', authMiddleware, createTask);

router.put('/:taskId', authMiddleware, updateTask);

router.delete('/:taskId', authMiddleware, deleteTask);

export default router;
