const router = require("express").Router();
const pool = require("../db");

router.post("/", async (req, res) => {
  const { message } = req.body;

  if (!message) return res.json({ reply: "Bạn muốn hỏi gì về kho hàng?" });

  try {
    // Nếu user hỏi về sản phẩm
    const product = `%${message.toLowerCase()}%`;
    const { rows } = await pool.query(
      "SELECT name, stock, minimum_inventory FROM products WHERE LOWER(name) LIKE $1",
      [product]
    );

    if (rows.length > 0) {
      const p = rows[0];
      let reply = `Sản phẩm ${p.name} hiện còn ${p.stock} đơn vị. Mức tối thiểu yêu cầu là ${p.minimum_inventory}.`;

      if (p.stock < p.minimum_inventory)
        reply += " → ⚠ Tình trạng thiếu hàng, nên nhập ngay.";

      return res.json({ reply });
    }

    return res.json({ reply: "AI chưa hiểu câu hỏi, thử hỏi đơn giản hơn nhé!" });
  } catch (err) {
    console.error(err);
    res.json({ reply: "Lỗi AI, thử lại sau!" });
  }
});

module.exports = router;
