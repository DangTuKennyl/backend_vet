const router = require("express").Router();
const { exec } = require("child_process");
const aiStatus = require("../aiStatus");

router.post("/predict", (req, res) => {
  aiStatus.set(true);

  exec("python ../AI/predict.py", (err, stdout, stderr) => {
    aiStatus.set(false);

    if (err) {
      console.error(err);
      return res.status(500).json({ error: "AI chạy thất bại" });
    }
    return res.json({ success: true, output: stdout });
  });
});

module.exports = router;
