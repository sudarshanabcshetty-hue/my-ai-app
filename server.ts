import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("gst_tracker.db");

// Initialize database
db.exec(`
  CREATE TABLE IF NOT EXISTS clients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    gstin TEXT NOT NULL,
    username TEXT,
    password TEXT,
    filing_frequency TEXT DEFAULT 'Monthly',
    assignee TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

try {
  db.exec("ALTER TABLE clients ADD COLUMN assignee TEXT");
} catch (e) {
  // Column might already exist
}

db.exec(`
  CREATE TABLE IF NOT EXISTS filings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER NOT NULL,
    fy TEXT NOT NULL, -- e.g., "2024-25"
    month TEXT NOT NULL, -- e.g., "April"
    module TEXT DEFAULT 'GST',
    gstr1_date TEXT,
    gstr3b_date TEXT,
    pt_date TEXT,
    esi_date TEXT,
    pf_date TEXT,
    tds_date TEXT,
    rera_date TEXT,
    remarks TEXT,
    UNIQUE(client_id, fy, month, module),
    FOREIGN KEY(client_id) REFERENCES clients(id) ON DELETE CASCADE
  )
`);

// Migration for existing data
try {
  db.exec("ALTER TABLE filings ADD COLUMN module TEXT DEFAULT 'GST'");
} catch (e) {}
try {
  db.exec("ALTER TABLE filings ADD COLUMN pt_date TEXT");
} catch (e) {}
try {
  db.exec("ALTER TABLE filings ADD COLUMN esi_date TEXT");
} catch (e) {}
try {
  db.exec("ALTER TABLE filings ADD COLUMN pf_date TEXT");
} catch (e) {}
try {
  db.exec("ALTER TABLE filings ADD COLUMN tds_date TEXT");
} catch (e) {}
try {
  db.exec("ALTER TABLE filings ADD COLUMN rera_date TEXT");
} catch (e) {}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/clients", (req, res) => {
    const clients = db.prepare("SELECT * FROM clients ORDER BY created_at DESC").all();
    res.json(clients);
  });

  app.post("/api/clients", (req, res) => {
    const { name, gstin, username, password, filing_frequency, assignee } = req.body;
    const info = db.prepare(`
      INSERT INTO clients (name, gstin, username, password, filing_frequency, assignee)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(name, gstin, username, password, filing_frequency || 'Monthly', assignee);
    res.json({ id: info.lastInsertRowid });
  });

  app.put("/api/clients/:id", (req, res) => {
    const { id } = req.params;
    const { name, gstin, username, password, filing_frequency, assignee } = req.body;
    db.prepare(`
      UPDATE clients 
      SET name = ?, gstin = ?, username = ?, password = ?, filing_frequency = ?, assignee = ?
      WHERE id = ?
    `).run(name, gstin, username, password, filing_frequency, assignee, id);
    res.json({ success: true });
  });

  app.get("/api/filings", (req, res) => {
    const { fy, month, module } = req.query;
    const filings = db.prepare("SELECT * FROM filings WHERE fy = ? AND month = ? AND module = ?").all(fy, month, module || 'GST');
    res.json(filings);
  });

  app.post("/api/filings", (req, res) => {
    const { client_id, fy, month, module, gstr1_date, gstr3b_date, pt_date, esi_date, pf_date, tds_date, rera_date, remarks } = req.body;
    db.prepare(`
      INSERT INTO filings (client_id, fy, month, module, gstr1_date, gstr3b_date, pt_date, esi_date, pf_date, tds_date, rera_date, remarks)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(client_id, fy, month, module) DO UPDATE SET
        gstr1_date = excluded.gstr1_date,
        gstr3b_date = excluded.gstr3b_date,
        pt_date = excluded.pt_date,
        esi_date = excluded.esi_date,
        pf_date = excluded.pf_date,
        tds_date = excluded.tds_date,
        rera_date = excluded.rera_date,
        remarks = excluded.remarks
    `).run(client_id, fy, month, module || 'GST', gstr1_date, gstr3b_date, pt_date, esi_date, pf_date, tds_date, rera_date, remarks);
    res.json({ success: true });
  });

  app.delete("/api/clients/:id", (req, res) => {
    const { id } = req.params;
    db.prepare("DELETE FROM clients WHERE id = ?").run(id);
    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
