const router = require("express").Router();
const pool = require("../db");
// ===============================
// AI STATUS FLAG
// ===============================
const aiStatus = require("../aiStatus");

router.get("/status", (req, res) => {
  res.json({ status: aiStatus.get() ? "processing" : "idle" });
});


function buildRecommendation(row) {
  const stock = row.stock;
  const minInv = row.minimum_inventory;
  
  // Fix 1: Làm tròn avg_3m về số nguyên (không thập phân)
  const avg3 = Math.round(Number(row.avg_3m) || 0);  // nếu null thì = 0
  
  const predicted = row.predicted_quantity;

  // Tính ngày còn lại trong kho
  const daysLeft = avg3 === 0 ? 999 : Math.round(stock / (avg3 / 30));

  let recommendedDate;
  let urgency;

  if (stock < minInv) {
    recommendedDate = new Date();
    urgency = "high";
  } else if (daysLeft < 5) {
    recommendedDate = new Date(Date.now() + 1 * 86400000);
    urgency = "medium";
  } else if (daysLeft < 15) {
    recommendedDate = new Date(Date.now() + 7 * 86400000);
    urgency = "low";
  } else {
    const d = new Date();
    recommendedDate = new Date(d.getFullYear(), d.getMonth() + 1, 1); // đầu tháng sau
    urgency = "info";
  }

  // Số lượng đề xuất
  const baseNeed = Math.max(minInv - stock, 0);
  const recommendedQty = predicted + baseNeed + Math.round(avg3 * 0.2);

  // Fix 2: Dùng mảng + join('\n') để xuống dòng thật sự (hiển thị đẹp trên frontend)
  const explanation = [
    `Sản phẩm "${row.product_name}"`,
    `• Tồn kho hiện tại: ${stock} (tối thiểu cần: ${minInv})`,
    `• Trung bình bán 3 tháng gần nhất: ${avg3} cái/tháng`,
    `• Dự kiến hết hàng sau: ${daysLeft === 999 ? "rất lâu" : daysLeft + " ngày"}`,
    ``,
    urgency === "high"   ? "CẢNH BÁO: Dưới mức tồn tối thiểu → Nhập NGAY HÔM NAY!" :
    urgency === "medium" ? "CẨN NHẮC: Kho sắp hết → Nhập trong 1-2 ngày tới" :
    urgency === "low"    ? "GỢI Ý: Nên nhập sớm để an toàn" :
                           "THÔNG TIN: Kho ổn, có thể nhập đầu tháng sau"
  ].join("\n");

  return {
    recommended_date: recommendedDate.toLocaleDateString("en-CN"),
    recommended_qty: recommendedQty,
    urgency,
    explanation, // xuống dòng thật, đẹp khi hiển thị
  };
}


router.get("/", async (req, res) => {
  try {
    const query = `
      SELECT 
        pr.prediction_id,
        pr.product_id,
        pr.predicted_month,
        pr.predicted_quantity,
        pr.confidence,
        p.name AS product_name,
        p.stock,
        p.minimum_inventory,
        avgData.avg_3m
      FROM (
        SELECT DISTINCT ON (product_id)
          prediction_id, product_id, predicted_month, predicted_quantity, confidence
        FROM predictions
        ORDER BY product_id, prediction_id DESC
      ) pr
      JOIN products p ON p.product_id = pr.product_id

      LEFT JOIN LATERAL (
        SELECT AVG(sub.qty_sold) AS avg_3m
        FROM (
          SELECT x.qty_sold
          FROM v_ai_stock_features x
          WHERE x.product_id = pr.product_id
          ORDER BY x.month_num DESC
          LIMIT 3
        ) sub
      ) avgData ON true

      ORDER BY pr.product_id ASC;
    `;

    const { rows } = await pool.query(query);

    const final = rows.map((r) => ({
      ...r,
      ...buildRecommendation(r),
    }));

    res.json({ success: true, data: final });

  } catch (err) {
    console.error("❌ Error /predictions:", err);
    res.status(500).json({ error: "Lỗi lấy dự đoán" });
  }
});

module.exports = router;
