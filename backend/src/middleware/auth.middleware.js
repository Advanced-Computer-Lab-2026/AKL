const jwt = require("jsonwebtoken");
const { mongoose } = require("../models/modelUtils");
const { User } = require("../models");
const env = require("../config/env");

const unauthorized = (res) =>
  res.status(401).json({
    success: false,
    error: { message: "Authentication required", code: "UNAUTHORIZED" },
  });

module.exports = async (req, res, next) => {
  const authorization = req.get("authorization");
  const match = authorization?.match(/^Bearer\s+(.+)$/i);

  if (!match) return unauthorized(res);

  try {
    const payload = jwt.verify(match[1], env.jwtSecret);
    if (
      typeof payload !== "object" ||
      !payload.sub ||
      !mongoose.isValidObjectId(payload.sub)
    ) {
      return unauthorized(res);
    }

    const user = await User.findOne({ _id: payload.sub, isActive: true })
      .select("fullName email role studentProfile")
      .exec();

    if (!user) return unauthorized(res);

    req.user = user;
    return next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) return unauthorized(res);
    return next(error);
  }
};
