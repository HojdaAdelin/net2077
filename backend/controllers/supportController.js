import mongoose from 'mongoose';
import Support from '../models/Support.js';
import User from '../models/User.js';

const statuses = ['open', 'in-progress', 'closed'];
const pageSize = 25;
const listFields = '-messages -__v';
const fail = (status, message) => Object.assign(new Error(message), { status });
const validId = id => mongoose.isObjectIdOrHexString(id);
const queueView = req => req.query.queue === '1';

function handle(action) {
  return async (req, res) => {
    try {
      await action(req, res);
    } catch (error) {
      if (!error.status) console.error('Support request failed:', error);
      res.status(error.status || 500).json({ message: error.status ? error.message : 'Unable to process the support request.' });
    }
  };
}

function requiredText(value, label, max) {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (!clean || clean.length > max) throw fail(400, `${label} must contain 1 to ${max} characters.`);
  return clean;
}

function readFields(staff) {
  return staff ? ['staffVersion', 'staffReadVersion'] : ['ownerVersion', 'ownerReadVersion'];
}

function isUnread(ticket, staff) {
  const [version, seen] = readFields(staff);
  return (ticket[version] ?? 0) > (ticket[seen] ?? 0) ||
    (staff && ticket.status === 'open' && ticket[seen] == null);
}

function unreadFilter(staff) {
  const [version, seen] = readFields(staff);
  const unread = { $expr: { $gt: [{ $ifNull: [`$${version}`, 0] }, { $ifNull: [`$${seen}`, 0] }] } };
  return staff ? { $or: [unread, { status: 'open', [seen]: null }] } : unread;
}

function ticketPayload(ticket, staff) {
  const [version] = readFields(staff);
  const { _id, title, type, status, description, username, createdAt, lastMessageAt, messages } = ticket;
  return { _id, title, type, status, description, username, createdAt, lastMessageAt: lastMessageAt ?? createdAt,
    unread: isUnread(ticket, staff), readVersion: ticket[version] ?? 0,
    ...(messages && { messages: messages.map(({ _id, authorName, authorRole, fromStaff, body, createdAt }) => ({ _id, authorName, authorRole, fromStaff, body, createdAt })) }) };
}

async function supportActor(req) {
  const user = await User.findById(req.userId).select('username role').lean();
  if (!user) throw fail(401, 'Please sign in again.');
  return user;
}

async function ticketScope(req) {
  if (!validId(req.params.id)) throw fail(400, 'Invalid request ID.');
  if (queueView(req)) {
    const user = await supportActor(req);
    if (user.role !== 'root') throw fail(403, 'Access denied.');
    return { staff: true, filter: { _id: req.params.id } };
  }
  return { staff: false, filter: { _id: req.params.id, userId: req.userId } };
}

async function listTickets(req, filter, staff) {
  const input = Number(req.query.page);
  const page = Number.isSafeInteger(input) && input > 0 ? input : 1;
  if (statuses.includes(req.query.status)) filter = { ...filter, status: req.query.status };
  const total = await Support.countDocuments(filter);
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(page, lastPage);
  const rows = await Support.find(filter).select(listFields)
    .sort({ lastMessageAt: -1, createdAt: -1, _id: -1 }).skip((currentPage - 1) * pageSize).limit(pageSize).lean();
  return { requests: rows.map(ticket => ticketPayload(ticket, staff)), page: currentPage, lastPage };
}

export const createSupportRequest = handle(async (req, res) => {
  const title = requiredText(req.body.title, 'Title', 100);
  const description = requiredText(req.body.description, 'Description', 1000);
  const { type } = req.body;
  if (!['bug', 'enhancement'].includes(type)) throw fail(400, 'Invalid request type.');
  const user = await supportActor(req);
  const ticket = await Support.create({ userId: user._id, username: user.username, title, description, type, lastMessageAt: new Date() });
  res.status(201).json({ supportRequest: { ...ticketPayload(ticket.toObject(), false), id: ticket._id } });
});

export const getUserSupportRequests = handle(async (req, res) => {
  const list = await listTickets(req, { userId: req.userId }, false);
  res.json({ ...list, supportRequests: list.requests });
});

export const getAllSupportRequests = handle(async (req, res) => {
  res.json(await listTickets(req, {}, true));
});

export const getSupportUnread = handle(async (req, res) => {
  const user = await supportActor(req);
  const [personal, queue] = await Promise.all([
    Support.countDocuments({ userId: req.userId, ...unreadFilter(false) }),
    user.role === 'root' ? Support.countDocuments(unreadFilter(true)) : 0
  ]);
  res.json({ personal, queue });
});

export const getSupportThread = handle(async (req, res) => {
  const { staff, filter } = await ticketScope(req);
  const ticket = await Support.findOne(filter).lean();
  if (!ticket) throw fail(404, 'Request not found.');
  res.json({ request: ticketPayload(ticket, staff) });
});

export const markSupportRead = handle(async (req, res) => {
  const { staff, filter } = await ticketScope(req);
  const { version } = req.body;
  if (!Number.isSafeInteger(version) || version < 0) throw fail(400, 'Invalid message version.');
  const [current, seen] = readFields(staff);
  const result = await Support.updateOne({ ...filter, $expr: { $gte: [{ $ifNull: [`$${current}`, 0] }, version] } },
    { $max: { [seen]: version } }, { timestamps: false });
  if (!result.matchedCount) throw fail(404, 'Request or message version not found.');
  res.json({ read: true });
});

export const updateSupportStatus = handle(async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  if (!validId(id) || !statuses.includes(status)) throw fail(400, 'Invalid request or status.');
  const ticket = await Support.findByIdAndUpdate(id, { status }, { new: true }).lean();
  if (!ticket) throw fail(404, 'Request not found.');
  res.json({ request: ticketPayload(ticket, true) });
});

async function addReply(req, res, fromStaff) {
  if (!validId(req.params.id)) throw fail(400, 'Invalid request ID.');
  const body = requiredText(req.body.description, 'Message', 2000);
  const actor = fromStaff ? req.user : await supportActor(req);
  const filter = { _id: req.params.id, ...(fromStaff ? {} : { userId: req.userId }) };
  const timestamp = new Date();
  const version = fromStaff ? 'ownerVersion' : 'staffVersion';
  const message = { authorId: req.userId, authorName: actor.username, fromStaff, body, createdAt: timestamp,
    ...(fromStaff && { authorRole: actor.role }) };
  const ticket = await Support.findOneAndUpdate({
    ...filter, status: { $ne: 'closed' }, 'messages.499': { $exists: false }
  }, {
    $push: { messages: message }, $inc: { [version]: 1 }, $max: { lastMessageAt: timestamp }
  }, { new: true, runValidators: true }).lean();
  if (!ticket) {
    if (!await Support.exists(filter)) throw fail(404, 'Request not found.');
    throw fail(409, 'This conversation is closed or has reached its message limit.');
  }
  res.json({ request: ticketPayload(ticket, fromStaff) });
}

export const replyToSupportRequest = handle((req, res) => addReply(req, res, true));
export const followUpSupportRequest = handle((req, res) => addReply(req, res, false));

export const awardGoldToUser = handle(async (req, res) => {
  const { id } = req.params;
  if (!validId(id)) throw fail(400, 'Invalid request ID.');
  const amount = Number(req.body.amount);
  if (!Number.isInteger(amount) || amount <= 0 || amount > 10000) {
    throw fail(400, 'Amount must be a positive integer (max 10000).');
  }
  const ticket = await Support.findById(id).select('userId').lean();
  if (!ticket) throw fail(404, 'Request not found.');
  const recipient = await User.findByIdAndUpdate(ticket.userId, { $inc: { gold: amount } }, { new: true }).select('gold').lean();
  if (!recipient) throw fail(404, 'User not found.');
  res.json({ message: 'Gold awarded', goldAwarded: amount, newTotal: recipient.gold });
});

export const deleteSupportRequest = handle(async (req, res) => {
  if (!validId(req.params.id)) throw fail(400, 'Invalid request ID.');
  if (!await Support.findByIdAndDelete(req.params.id).select('_id')) throw fail(404, 'Request not found.');
  res.json({ message: 'Deleted successfully' });
});
