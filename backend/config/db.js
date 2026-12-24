import mongoose from 'mongoose';

export async function connectDB() {
  const uri = process.env.MONGO_URI;
  if (!uri) throw new Error('MONGO_URI is missing. Configure backend environment variables.');

  await mongoose.connect(uri, {
    dbName: process.env.MONGO_DB_NAME || 'student_task_manager',
    serverSelectionTimeoutMS: 15000
  });

  console.log(`MongoDB connected: ${mongoose.connection.name}`);
}
