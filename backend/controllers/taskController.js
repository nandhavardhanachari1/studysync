import mongoose from 'mongoose';
import Task from '../models/Task.js';

const allowedStatuses = ['Pending', 'In Progress', 'Completed'];
const allowedPriorities = ['Low', 'Medium', 'High'];
const editableFields = ['title', 'description', 'status', 'priority', 'dueDate'];

function emitTaskEvent(req, event, data) {
  req.app.get('io')?.to(`user:${req.userId}`).emit(event, data);
}

function validateTaskInput(body, partial = false) {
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
    const filter = { user: req.userId };
    if (status && status !== 'All' && allowedStatuses.includes(status)) filter.status = status;
    if (priority && priority !== 'All' && allowedPriorities.includes(priority)) filter.priority = priority;
    if (search?.trim()) {
      filter.title = { $regex: search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    }
    const sortMap = {
      createdAt: { createdAt: -1 },
      dueDate: { dueDate: 1, createdAt: -1 },
      priority: { priority: -1, createdAt: -1 }
    };
    const tasks = await Task.find(filter).sort(sortMap[sort] || sortMap.createdAt).lean();
    res.json({ tasks });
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
    const tasks = await Task.find({ user: req.userId }).select('status priority dueDate').lean();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const stats = { total: tasks.length, pending: 0, inProgress: 0, completed: 0, overdue: 0, highPriority: 0 };
    for (const task of tasks) {
      if (task.status === 'Pending') stats.pending++;
      if (task.status === 'In Progress') stats.inProgress++;
      if (task.status === 'Completed') stats.completed++;
      if (task.status !== 'Completed' && task.dueDate && new Date(task.dueDate) < today) stats.overdue++;
      if (task.priority === 'High' && task.status !== 'Completed') stats.highPriority++;
    }
    stats.completionRate = stats.total ? Math.round((stats.completed / stats.total) * 100) : 0;
    res.json({ stats });
  } catch (error) { next(error); }
}
