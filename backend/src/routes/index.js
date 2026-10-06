const router = require("express").Router();

router.get("/health", (req, res) => res.json({ ok: true }));
router.use("/profile", require("./profile.routes"));

module.exports = router;
