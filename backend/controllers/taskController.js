import mongoose from 'mongoose';
import Task from '../models/Task.js';

const allowedStatuses = ['Pending', 'In Progress', 'Completed'];
const allowedPriorities = ['Low', 'Medium', 'High'];
const editableFields = ['title', 'description', 'status', 'priority', 'dueDate'];
const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 50;

function emitTaskEvent(req, event, data) {
  req.app.get('io')?.to(`user:${req.userId}`).emit(event, data);
}

function validateTaskInput(body, partial = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'Invalid request body.';
  if (!partial || body.title !== undefined) {
    if (typeof body.title !== 'string' || !body.title.trim()) return 'Task title is required.';
    if (body.title.trim().length > 120) return 'Task title must be 120 characters or fewer.';
  }
  if (body.description !== undefined && (typeof body.description !== 'string' || body.description.length > 1000)) return 'Description must be 1000 characters or fewer.';
  if (body.status !== undefined && !allowedStatuses.includes(body.status)) return 'Invalid task status.';
  if (body.priority !== undefined && !allowedPriorities.includes(body.priority)) return 'Invalid task priority.';
  if (body.dueDate !== undefined && body.dueDate !== null && body.dueDate !== '') {
    const date = new Date(body.dueDate);
    if (Number.isNaN(date.getTime())) return 'Invalid due date.';
  }
  return null;
}

export async function getTasks(req, res, next) {
  try {
    const { status, priority, search, sort = 'createdAt' } = req.query;
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const requestedLimit = Number.parseInt(req.query.limit, 10) || DEFAULT_PAGE_SIZE;
    const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, requestedLimit));
    const filter = { user: req.userId };

    if (status && status !== 'All' && allowedStatuses.includes(status)) filter.status = status;
    if (priority && priority !== 'All' && allowedPriorities.includes(priority)) filter.priority = priority;
    if (search?.trim()) {
      const escapedSearch = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.title = { $regex: escapedSearch, $options: 'i' };
    }

    const sortMap = {
      createdAt: { createdAt: -1 },
      dueDate: { dueDate: 1, createdAt: -1 },
      priority: { priority: -1, createdAt: -1 }
    };
    const [tasks, total] = await Promise.all([
      Task.find(filter)
        .sort(sortMap[sort] || sortMap.createdAt)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Task.countDocuments(filter)
    ]);

    res.json({
      tasks,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1
      }
    });
  } catch (error) { next(error); }
}

export async function createTask(req, res, next) {
  try {
    const validationError = validateTaskInput(req.body);
    if (validationError) return res.status(400).json({ message: validationError });
    const { title, description = '', status = 'Pending', priority = 'Medium', dueDate = null } = req.body;
    const task = await Task.create({
      user: req.userId,
      title: title.trim(),
      description: description.trim(),
      status,
      priority,
      dueDate: dueDate || null
    });
    emitTaskEvent(req, 'task:created', { taskId: String(task._id) });
    res.status(201).json({ task });
  } catch (error) { next(error); }
}

export async function updateTask(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid task ID.' });
    const validationError = validateTaskInput(req.body, true);
    if (validationError) return res.status(400).json({ message: validationError });
    const update = Object.fromEntries(editableFields.filter(key => req.body[key] !== undefined).map(key => [key, req.body[key]]));
    if (!Object.keys(update).length) return res.status(400).json({ message: 'Provide at least one field to update.' });
    if (update.title !== undefined) update.title = update.title.trim();
    if (update.description !== undefined) update.description = update.description.trim();
    if (update.dueDate === '') update.dueDate = null;
    const task = await Task.findOneAndUpdate(
      { _id: req.params.id, user: req.userId },
      { $set: update },
      { new: true, runValidators: true }
    );
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    emitTaskEvent(req, 'task:updated', { taskId: String(task._id) });
    res.json({ task });
  } catch (error) { next(error); }
}

export async function deleteTask(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid task ID.' });
    const task = await Task.findOneAndDelete({ _id: req.params.id, user: req.userId });
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    emitTaskEvent(req, 'task:deleted', { taskId: String(task._id) });
    res.json({ message: 'Task deleted successfully.' });
  } catch (error) { next(error); }
}

export async function getStats(req, res, next) {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const [result] = await Task.aggregate([
      { $match: { user: new mongoose.Types.ObjectId(req.userId) } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          pending: { $sum: { $cond: [{ $eq: ['$status', 'Pending'] }, 1, 0] } },
          inProgress: { $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] } },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] } },
          overdue: { $sum: { $cond: [{ $and: [{ $ne: ['$status', 'Completed'] }, { $ne: ['$dueDate', null] }, { $lt: ['$dueDate', today] }] }, 1, 0] } },
          highPriority: { $sum: { $cond: [{ $and: [{ $eq: ['$priority', 'High'] }, { $ne: ['$status', 'Completed'] }] }, 1, 0] } }
        }
      }
    ]);
    const stats = result || { total: 0, pending: 0, inProgress: 0, completed: 0, overdue: 0, highPriority: 0 };
    stats.completionRate = stats.total ? Math.round((stats.completed / stats.total) * 100) : 0;
    res.json({ stats });
  } catch (error) { next(error); }
}
