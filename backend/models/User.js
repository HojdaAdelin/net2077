import mongoose from 'mongoose';

const questTrack = { questions: [Number], tests: [Number], daily: [Number], claimed: Number };

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  authVersion: { type: Number, default: 0 },
  role: { 
    type: String, 
    enum: ['user', 'helper', 'mod', 'head-mod', 'admin', 'head-admin', 'root'], 
    default: 'user' 
  },
  friends: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  friendRequests: [{
    from: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    createdAt: { type: Date, default: Date.now }
  }],
  sentFriendRequests: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  practiceQuests: { linux: questTrack, network: questTrack },
  solvedQuestions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question' }],
  quizStatsSince: { type: Date, default: undefined },
  quizPerformance: { type: Map, of: new mongoose.Schema({
    category: String, type: String, tag: String,
    correct: { type: Number, default: 0 }, wrong: { type: Number, default: 0 },
    lastAnsweredAt: Date,
  }, { _id: false }), default: {} },
  quizAnswerReceipts: { type: [new mongoose.Schema({ key: String, expiresAt: Date }, { _id: false })], default: [] },
  solvedByTag: {
    LINUX: { type: Number, default: 0 },
    NETWORK: { type: Number, default: 0 },
    ARDUINO: {type: Number, default: 0}
  },
  solvedTerminalQuestions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Terminal' }],
  solvedNetworkProblems: [{ type: mongoose.Schema.Types.ObjectId, ref: 'NetworkProblem' }],
  networkLabStats: { solved: { type: Number, default: 0 } },
  networkLabDailyPoints: { type: Number, default: 0 },
  networkLabDaily: new mongoose.Schema({
    day: Number, version: Number, labs: Number, xp: Number, objectiveKeys: [String], rewarded: Boolean,
  }, { _id: false }),
  networkCourseRewarded: { type: Boolean, default: false },
  terminalStats: {
    solved: { type: Number, default: 0 }
  },
  solvedIS: [{ type: mongoose.Schema.Types.ObjectId, ref: 'IS' }],
  isStats: {
    solved: { type: Number, default: 0 }
  },
  solvedScripting: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Scripting' }],
  scriptingStats: {
    solved: { type: Number, default: 0 }
  },
  frames: {
    owned: [{ type: String }],          
    active: { type: String, default: null }  
  },
  nameEffects: {
    owned: [{ type: String }],        
    active: { type: String, default: null }
  },
  profileEffects: {
    owned: [{ type: String }],
    active: { type: String, default: null }
  },
  startedRoadmaps: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Roadmap' }],
  linuxChapterStats: {
    lastTaken: { type: Date, default: null },
    chapters: {
      type: Map,
      of: new mongoose.Schema({
        correct: { type: Number, default: 0 },
        total: { type: Number, default: 0 }
      }, { _id: false }),
      default: {}
    }
  },
  simulations: [{
    examId: String,
    examTitle: String,
    examTag: String,
    score: Number,
    totalPoints: Number,
    correctAnswers: Number,
    totalQuestions: Number,
    date: { type: Date, default: Date.now }
  }],
  streak: {
    current: { type: Number, default: 0 },
    max: { type: Number, default: 0 },
    lastActivity: { type: Date, default: null },
    lastActivityDate: { type: String, default: null } 
  },
  dailyChallenge: {
    completedAt: { type: Date, default: null },
    lastCompleted: { type: String, default: null },
    lastScore: { type: Number, default: 0 },
    lastTotalPoints: { type: Number, default: 0 }
  },
  arenaStats: {
    wins: { type: Number, default: 0 },
    losses: { type: Number, default: 0 },
    totalXP: { type: Number, default: 0 },
    matchHistory: [{
      matchId: String,
      opponent: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      opponentName: String,
      myScore: Number,
      opponentScore: Number,
      result: { type: String, enum: ['win', 'loss', 'draw'] },
      mode: { type: String, enum: ['normal', 'bloody'] },
      category: String,
      xpGained: Number,
      date: { type: Date, default: Date.now }
    }]
  },
  lastBasicReset: { type: Date, default: null },
  xp: { type: Number, default: 0 },
  rewardedQuizAttempts: [{ type: String }],
  level: { type: Number, default: 1 },
  gold: { type: Number, default: 0 },
  lastLevelRewarded: { type: Number, default: 1 },
  xpPrivilege: { type: Number, default: 1.0 },
  activeBoosts: [{
    type: { type: String, enum: ['xp_multiplier'] },
    multiplier: { type: Number },
    expiresAt: { type: Date },
    itemId: String
  }],
  inventory: [{
    itemId: String,
    name: String,
    icon: String,
    duration: Number,
    category: String,
    quantity: { type: Number, default: 1 },
    purchasedAt: { type: Date, default: Date.now }
  }],
  competitiveStats: {
    currentPeriodXP: { type: Number, default: 0 },
    lastPeriodRank: { type: Number, default: null },  
    totalGoldEarned: { type: Number, default: 0 }
  },
  lastSeenVersion: { type: String, default: null },
  seasonPass: {
    passId: { type: mongoose.Schema.Types.ObjectId, ref: 'SeasonPass', default: null },
    xp: { type: Number, default: 0 },
    level: { type: Number, default: 0 },
    isPremium: { type: Boolean, default: false },
    claimedLevels: {
      free: [{ type: Number }],
      premium: [{ type: Number }],
    },
  },
  dailyActivity: [{
    date: { type: String, required: true },   // 'YYYY-MM-DD'
    count: { type: Number, default: 0 }
  }],
  saved: [{
    itemId: { type: mongoose.Schema.Types.ObjectId, required: true },
    type: { type: String, enum: ['question', 'lesson'], required: true },
    title: { type: String, default: '' },
    savedAt: { type: Date, default: Date.now }
  }],
  onboarding: {
    goal:       { type: String, enum: ['acadnet', 'linux', 'networking', 'all', null], default: null },
    level:      { type: String, enum: ['beginner', 'intermediate', 'expert', null], default: null },
    streakGoal: { type: Number, default: null },
    completed:  { type: Boolean, default: false },
    streakRewardClaimed: { type: Boolean, default: false }
  }
}, { timestamps: true });

userSchema.index({ 'networkLabStats.solved': -1, _id: 1 });

export default mongoose.model('User', userSchema);
