const Activity = require('../models/Activity');

// Never let audit logging break a request.
exports.log = async (req, action, target = {}, meta) => {
  try {
    await Activity.create({
      user: req.user?._id,
      action,
      targetType: target.targetType,
      targetId: target._id || target.targetId,
      targetLabel: target.title || target.name || target.email || target.targetLabel,
      meta,
      ip: req.ip,
    });
  } catch (e) {
    console.error('audit log failed:', e.message);
  }
};
