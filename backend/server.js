import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import cookieParser from 'cookie-parser';
import os from 'os';
import authRoutes from './routes/authRoutes.js';
import questionRoutes from './routes/questionRoutes.js';
import resourceRoutes from './routes/resourceRoutes.js';
import progressRoutes from './routes/progressRoutes.js';
import statsRoutes from './routes/statsRoutes.js';
import examRoutes from './routes/examRoutes.js';
import leaderboardRoutes from './routes/leaderboardRoutes.js';
import supportRoutes from './routes/support.js';
import terminalRoutes from './routes/terminalRoutes.js';
import inboxRoutes from './routes/inboxRoutes.js';
import isRoutes from './routes/isRoutes.js';
import profileRoutes from './routes/profileRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import friendsRoutes from './routes/friendsRoutes.js';
import forumRoutes from './routes/forumRoutes.js';
import arenaRoutes from './routes/arenaRoutes.js';
import competitiveRoutes from './routes/competitiveRoutes.js';
import shopRoutes from './routes/shopRoutes.js';
import learnRoutes from './routes/learnRoutes.js';
import scriptingRoutes from './routes/scriptingRoutes.js';
import savedRoutes from './routes/savedRoutes.js';
import buildNoteRoutes from './routes/buildNoteRoutes.js';
import updateRoutes from './routes/updateRoutes.js';
import plannerRoutes from './routes/plannerRoutes.js';
import termsRoutes from './routes/termsRoutes.js';
import seasonBoxRoutes from './routes/seasonBoxRoutes.js';
import seasonPassRoutes from './routes/seasonPassRoutes.js';
import networkProblemRoutes from './routes/networkProblemRoutes.js';
import eventRoutes from './routes/eventRoutes.js';
import espCourseRoutes from './routes/espCourseRoutes.js';
import ArenaMatch from './models/ArenaMatch.js';
import { checkAndResetPeriod } from './controllers/competitiveController.js';

import { existsSync } from 'fs';
const envPath = existsSync('.env') ? '.env' : '../.env';
dotenv.config({ path: envPath });

const app = express();

app.set('trust proxy', 1);

const getLocalIp = () => {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return 'localhost';
};


const corsOptions = {
  origin: true, 
  credentials: true,
  optionsSuccessStatus: 200
};

app.use(cors(corsOptions));
app.use(cookieParser());
app.use('/api/questions/explanations', express.json({ limit: '16mb' }));
app.use('/api/network-problems', express.json({ limit: '1mb' }));
app.use('/api/esp32', express.json({ limit: '1mb' }));
app.use(express.json());


mongoose.connect(process.env.MONGODB_URI, {
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
})
  .then(() => {
    console.log('[✔] MongoDB connected successfully');
    const dbName = mongoose.connection.db.databaseName;
    console.log(`[✔] Database: ${dbName}`);
    startArenaCleanupJob();
    startCompetitiveSystem();
  })
  .catch(err => {
    console.error('[✘] MongoDB connection error:', err.message);
    process.exit(1);
  });

mongoose.connection.on('error', (err) => {
  console.error('[✘] MongoDB error:', err.message);
});

mongoose.connection.on('disconnected', () => {
  console.log('[⚠] MongoDB disconnected');
});

app.get('/', (req, res) => {
  res.json({ 
    message: 'Backend API is running',
    status: 'ok',
    timestamp: new Date().toISOString()
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/questions', questionRoutes);
app.use('/api/resources', resourceRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/exams', examRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api/support', supportRoutes);
app.use('/api/terminal', terminalRoutes);
app.use('/api/inbox', inboxRoutes);
app.use('/api/is', isRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/friends', friendsRoutes);
app.use('/api/forum', forumRoutes);
app.use('/api/arena', arenaRoutes);
app.use('/api/competitive', competitiveRoutes);
app.use('/api/shop', shopRoutes);
app.use('/api/learn', learnRoutes);
app.use('/api/scripting', scriptingRoutes);
app.use('/api/buildnote', buildNoteRoutes);
app.use('/api/saved', savedRoutes);
app.use('/api/updates', updateRoutes);
app.use('/api/planner', plannerRoutes);
app.use('/api/terms', termsRoutes);
app.use('/api/season-box', seasonBoxRoutes);
app.use('/api/season-pass', seasonPassRoutes);
app.use('/api/network-problems', networkProblemRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/esp32', espCourseRoutes);

function startArenaCleanupJob() {
  setInterval(async () => {
    try {
      const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000);
      const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
     
      const waitingResult = await ArenaMatch.deleteMany({
        status: 'waiting',
        createdAt: { $lt: twoMinutesAgo }
      });
     
      const finishedResult = await ArenaMatch.deleteMany({
        status: 'finished',
        finishedAt: { $lt: tenMinutesAgo }
      });
      
      if (waitingResult.deletedCount > 0) {
        console.log(`[Arena] Cleaned up ${waitingResult.deletedCount} expired waiting matches`);
      }
      if (finishedResult.deletedCount > 0) {
        console.log(`[Arena] Cleaned up ${finishedResult.deletedCount} old finished matches`);
      }
    } catch (error) {
      console.error('[Arena] Cleanup error:', error);
    }
  }, 30000); 
}

function startCompetitiveSystem() {
  const checkPeriod = () => checkAndResetPeriod().catch(error => {
    console.error('[Competitive] Error checking period:', error);
  });
  checkPeriod();
  setInterval(checkPeriod, 5 * 60 * 1000);
}

if (process.env.NODE_ENV !== 'production') {
  const PORT = process.env.PORT || 5000;
  const HOST = '0.0.0.0';

  app.listen(PORT, HOST, () => {
    const ip = getLocalIp();
    console.log(`[-] Backend running on http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
    console.log(`[-] Accessible on your network at: http://${ip}:${PORT}`);
  });
}


export default app;
