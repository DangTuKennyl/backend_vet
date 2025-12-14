const { exec } = require("child_process");
const pool = require("../backend/src/db");   // file db.js trong backend

async function autoRunAI() {
  try {
    console.log("🔍 [AI] Kiểm tra điều kiện...");

    const { rows } = await pool.query(`
      SELECT p.product_id, p.stock, p.minimum_inventory,
      s.qty_sold, s.qty_purchased, s.month_num
      FROM v_ai_stock_features s
      JOIN products p ON p.product_id = s.product_id
    `);

    const currentMonth = new Date().getMonth() + 1;
    let shouldRun = false;

    for (const row of rows) {

      // CASE 1: kho thấp
      if (row.stock < row.minimum_inventory) {
        console.log("⚠️ Low stock:", row.product_id);
        shouldRun = true;
        break;
      }

      // CASE 2: bán tăng mạnh
      if (row.qty_sold >= (row.qty_purchased + 1) * 2) {
        console.log("⚠️ Sudden high sale:", row.product_id);
        shouldRun = true;
        break;
      }

      // CASE 3: tháng mới
      if (row.month_num === currentMonth) {
        console.log("📅 New month");
        shouldRun = true;
      }
    }

    if (!shouldRun) {
      console.log("🟢 Không cần chạy AI");
      return;
    }

    console.log("🤖 Đang chạy predict.py...");

    exec("python ../ai/predict.py", (err, stdout, stderr) => {
      if (err) {
        console.error("❌ Lỗi chạy AI:", err);
        return;
      }
      console.log("✅ AI đã chạy xong");
      console.log(stdout);
    });

  } catch (err) {
    console.error("❌ Lỗi autoRunAI:", err);
  }
}

function startAIRunner() {
  console.log("🚀 AI AutoRunner đã bật");
  setInterval(autoRunAI, 20 * 1000);
}

module.exports = startAIRunner;
