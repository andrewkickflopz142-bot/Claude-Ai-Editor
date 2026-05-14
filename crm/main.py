"""
OEM Glass & Mirror CRM — FastAPI + SQLite backend.
All data is stored in leads.db (same folder as this file).
Everyone who connects to this server shares the same data.
"""

import sqlite3
import csv
import io
import os
from datetime import date
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

DB_PATH = Path(os.environ.get("DB_PATH", str(Path(__file__).parent / "leads.db")))
HTML_PATH = Path(__file__).parent / "index.html"

app = FastAPI(title="OEM Glass & Mirror CRM")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Database setup ────────────────────────────────────────────────────────────

def get_db():
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_db()
    conn.execute("""
        CREATE TABLE IF NOT EXISTS leads (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            date        TEXT,
            name        TEXT NOT NULL,
            phone       TEXT DEFAULT '',
            email       TEXT DEFAULT '',
            address     TEXT DEFAULT '',
            comres      TEXT DEFAULT 'Residential',
            jobtype     TEXT DEFAULT 'Other',
            source      TEXT DEFAULT 'Other',
            quote       REAL DEFAULT 0,
            status      TEXT DEFAULT 'New Lead',
            followdate  TEXT DEFAULT '',
            revenue     REAL DEFAULT 0,
            payment     TEXT DEFAULT '',
            referral    TEXT DEFAULT '',
            desc        TEXT DEFAULT '',
            follownotes TEXT DEFAULT '',
            notes       TEXT DEFAULT '',
            created_at  TEXT DEFAULT (date('now'))
        )
    """)

    # Seed default leads only on first run (empty table)
    count = conn.execute("SELECT COUNT(*) FROM leads").fetchone()[0]
    if count == 0:
        seed = [
            ("2025-05-01","Mike Torres","(951) 555-0101","mike@email.com","1234 Oak Ave, Hemet CA","Residential","Window Install","Google Ad Call",1200,"Closed - Won","",1200,"Credit Card","Yes","Replace 3 broken double-pane windows, master bedroom + living room","","Left great 5-star review"),
            ("2025-05-02","Sunrise Plaza LLC","(951) 555-0202","mgr@sunriseplaza.com","800 W Florida Ave, Hemet CA","Commercial","Storefront","Google Ad Call",4800,"Follow-Up","2025-05-08",0,"","No","Full storefront glass replacement after vandalism damage","Left VM, send follow up text Tuesday",""),
            ("2025-05-03","Janet Ramos","(951) 555-0303","","420 Elm St, San Jacinto CA","Residential","Shower/Bath Glass","Referral",950,"Quoted","2025-05-07",0,"","No","Frameless shower door install, master bath remodel","Waiting on her contractor to confirm install dates","Referred by Mike Torres"),
            ("2025-05-04","Desert Sun Hotel","(760) 555-0404","gm@desertsun.com","1 Resort Blvd, Palm Springs CA","Commercial","Commercial Project","Google Ad Call",12500,"New Lead","2025-05-09",0,"","No","Pool area mirror wall + lobby glass partition — large project quote pending site visit","Needs site visit first before confirming","High value lead — prioritize callback"),
            ("2025-05-05","Carlos Vega","(951) 555-0505","cvega@gmail.com","88 Pine Rd, Moreno Valley CA","Residential","Emergency Repair","Google Ad Call",380,"Closed - Won","",380,"Cash","Yes","24/7 emergency call — sliding door glass shattered, toddler in home","","Same-day emergency job completed"),
        ]
        conn.executemany("""
            INSERT INTO leads (date,name,phone,email,address,comres,jobtype,source,quote,status,
                               followdate,revenue,payment,referral,desc,follownotes,notes)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
        """, seed)

    conn.commit()
    conn.close()


# ── Pydantic models ───────────────────────────────────────────────────────────

class LeadIn(BaseModel):
    date: Optional[str] = ""
    name: str
    phone: Optional[str] = ""
    email: Optional[str] = ""
    address: Optional[str] = ""
    comres: Optional[str] = "Residential"
    jobtype: Optional[str] = "Other"
    source: Optional[str] = "Other"
    quote: Optional[float] = 0
    status: Optional[str] = "New Lead"
    followdate: Optional[str] = ""
    revenue: Optional[float] = 0
    payment: Optional[str] = ""
    referral: Optional[str] = ""
    desc: Optional[str] = ""
    follownotes: Optional[str] = ""
    notes: Optional[str] = ""


# ── Routes ────────────────────────────────────────────────────────────────────

@app.get("/", response_class=HTMLResponse)
def serve_app():
    """Serve the CRM frontend."""
    return HTML_PATH.read_text(encoding="utf-8")


@app.get("/api/leads")
def list_leads():
    conn = get_db()
    rows = conn.execute("SELECT * FROM leads ORDER BY id DESC").fetchall()
    conn.close()
    return [dict(r) for r in rows]


@app.post("/api/leads", status_code=201)
def create_lead(lead: LeadIn):
    conn = get_db()
    cur = conn.execute("""
        INSERT INTO leads (date,name,phone,email,address,comres,jobtype,source,quote,status,
                           followdate,revenue,payment,referral,desc,follownotes,notes)
        VALUES (:date,:name,:phone,:email,:address,:comres,:jobtype,:source,:quote,:status,
                :followdate,:revenue,:payment,:referral,:desc,:follownotes,:notes)
    """, lead.model_dump())
    conn.commit()
    new_id = cur.lastrowid
    row = conn.execute("SELECT * FROM leads WHERE id=?", (new_id,)).fetchone()
    conn.close()
    return dict(row)


@app.put("/api/leads/{lead_id}")
def update_lead(lead_id: int, lead: LeadIn):
    conn = get_db()
    existing = conn.execute("SELECT id FROM leads WHERE id=?", (lead_id,)).fetchone()
    if not existing:
        conn.close()
        raise HTTPException(status_code=404, detail="Lead not found")
    conn.execute("""
        UPDATE leads SET
            date=:date, name=:name, phone=:phone, email=:email, address=:address,
            comres=:comres, jobtype=:jobtype, source=:source, quote=:quote, status=:status,
            followdate=:followdate, revenue=:revenue, payment=:payment, referral=:referral,
            desc=:desc, follownotes=:follownotes, notes=:notes
        WHERE id=:id
    """, {**lead.model_dump(), "id": lead_id})
    conn.commit()
    row = conn.execute("SELECT * FROM leads WHERE id=?", (lead_id,)).fetchone()
    conn.close()
    return dict(row)


@app.delete("/api/leads/{lead_id}", status_code=204)
def delete_lead(lead_id: int):
    conn = get_db()
    conn.execute("DELETE FROM leads WHERE id=?", (lead_id,))
    conn.commit()
    conn.close()


@app.get("/api/leads/export/csv")
def export_csv():
    conn = get_db()
    rows = conn.execute("SELECT * FROM leads ORDER BY id DESC").fetchall()
    conn.close()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["ID","Date","Client","Phone","Email","Address","Com/Res","Job Type",
                     "Source","Quote","Status","Follow-Up Date","Revenue","Payment",
                     "Referral","Description","Follow-Up Notes","Internal Notes"])
    for r in rows:
        writer.writerow([r["id"],r["date"],r["name"],r["phone"],r["email"],r["address"],
                         r["comres"],r["jobtype"],r["source"],r["quote"],r["status"],
                         r["followdate"],r["revenue"],r["payment"],r["referral"],
                         r["desc"],r["follownotes"],r["notes"]])

    output.seek(0)
    filename = f"OEM_Glass_Leads_{date.today()}.csv"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ── Startup ───────────────────────────────────────────────────────────────────

@app.on_event("startup")
def startup():
    init_db()


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8080, reload=True)
