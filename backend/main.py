import json
import re
from datetime import datetime, timezone
from pathlib import Path
import httpx
import pandas as pd
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sqlalchemy import create_engine, Column, Integer, String, Boolean, DateTime, text
from sqlalchemy.orm import declarative_base, sessionmaker, Session

DATABASE_URL = "sqlite:///./pomosync.db"
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


class FocusSession(Base):
    __tablename__ = "focus_sessions"
    id = Column(Integer, primary_key=True, index=True)
    task_name = Column(String, default="Genel Çalışma")
    duration_minutes = Column(Integer, nullable=False)
    site_url = Column(String, nullable=True)
    completed_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class Task(Base):
    __tablename__ = "tasks"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    ai_tip = Column(String, default="")
    is_completed = Column(Boolean, default=False)
    is_active = Column(Boolean, default=False)
    estimated_pomodoros = Column(Integer, default=1)
    completed_pomodoros = Column(Integer, default=0)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


Base.metadata.create_all(bind=engine)

# Mevcut SQLite veritabanı varsa ai_tip sütununu veri kaybı olmadan ekle
with engine.connect() as conn:
    cols = [row[1] for row in conn.execute(text("PRAGMA table_info(tasks)")).fetchall()]
    if "ai_tip" not in cols:
        conn.execute(text("ALTER TABLE tasks ADD COLUMN ai_tip VARCHAR DEFAULT ''"))
        conn.commit()

app = FastAPI(title="PomoSync AI API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"
app.mount("/static", StaticFiles(directory=str(FRONTEND_DIR)), name="static")


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


class SessionCreate(BaseModel):
    task_name: str | None = None
    duration_minutes: int
    site_url: str | None = "web-dashboard"


class TaskCreate(BaseModel):
    title: str
    estimated_pomodoros: int = 1


class GoalRequest(BaseModel):
    goal: str
    add_to_list: bool = True


# --- OLLAMA DİNAMİK MODEL KEŞFİ ---

async def get_available_ollama_model() -> str | None:
    try:
        async with httpx.AsyncClient(timeout=2.0) as client:
            res = await client.get("http://localhost:11434/api/tags")
            if res.status_code == 200:
                models = res.json().get("models", [])
                for m in models:
                    name = m.get("name", "")
                    if "embed" not in name.lower():
                        return name
                if models:
                    return models[0].get("name")
    except Exception:
        return None
    return None


def smart_nlp_breakdown(goal: str) -> list[dict]:
    """Ollama kapalıyken hedefin karmaşıklığına göre süre tahmini ve çalışma planı üreten yedek motor."""
    words = re.findall(r"\w+", goal.lower())
    is_coding = any(k in words for k in ["kod", "api", "fastapi", "python", "react", "proje", "bug", "test", "sql", "docker", "uygulama", "jwt"])
    is_exam = any(k in words for k in ["sınav", "yds", "ales", "kelime", "test", "soru", "ders", "ezber", "okuma", "makale"])

    if is_coding:
        return [
            {"title": f"{goal}: Mimari planlama ve dokümantasyon", "pomodoros": 1, "tip": "Kod yazmadan önce uç noktaları ve veri akışını kağıda çiz."},
            {"title": f"{goal}: Çekirdek implementasyon", "pomodoros": 2, "tip": "İlk 25 dk sadece çalışan minimum yapıyı kur, detayları sonraya bırak."},
            {"title": f"{goal}: Hata ayıklama ve uç durum testleri", "pomodoros": 1, "tip": "Boş girdi ve ağ hatalarını özellikle test et."}
        ]
    if is_exam:
        return [
            {"title": f"{goal}: Aktif konu taraması ve not çıkarma", "pomodoros": 1, "tip": "Sadece okumak yerine kendi cümlelerinle 5 anahtar madde yaz."},
            {"title": f"{goal}: Süreli pratik ve soru çözümü", "pomodoros": 2, "tip": "Takıldığın soruları işaretle ve mola sonrası tekrar bak."},
            {"title": f"{goal}: Yanlış analizi ve hızlı tekrar", "pomodoros": 1, "tip": "Hata yaptığın kalıpları sesli tekrar ederek pekiştir."}
        ]
    return [
        {"title": f"{goal}: Kaynak toplama ve kapsam belirleme", "pomodoros": 1, "tip": "Tek bir ana kaynağa odaklan, fazla sekme açma."},
        {"title": f"{goal}: Derin odaklanma ve uygulama", "pomodoros": 2, "tip": "Telefonu sessize alıp kesintisiz üretim yap."},
        {"title": f"{goal}: Kontrol ve özet değerlendirme", "pomodoros": 1, "tip": "Tamamlanan çıktıyı gözden geçirip eksikleri kapat."}
    ]


@app.get("/")
@app.get("/app")
def serve_web_app():
    return FileResponse(FRONTEND_DIR / "index.html")


@app.get("/api/ai/status")
async def ai_status():
    model = await get_available_ollama_model()
    if model:
        return {"engine": "ollama", "model": model, "label": f"Ollama LLM ({model})"}
    return {"engine": "hybrid-nlp", "model": None, "label": "Hibrit NLP Motoru"}


# --- TO-DO LIST ENDPOINT'LERİ ---

@app.get("/api/tasks")
def list_tasks(db: Session = Depends(get_db)):
    return db.query(Task).order_by(Task.is_completed.asc(), Task.id.desc()).all()


@app.post("/api/tasks")
def create_task(task_data: TaskCreate, db: Session = Depends(get_db)):
    title = task_data.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="Görev adı boş olamaz")

    has_active = db.query(Task).filter(Task.is_active == True, Task.is_completed == False).first()
    new_task = Task(
        title=title,
        ai_tip="",
        estimated_pomodoros=max(1, task_data.estimated_pomodoros),
        is_active=(has_active is None)
    )
    db.add(new_task)
    db.commit()
    db.refresh(new_task)
    return new_task


@app.patch("/api/tasks/{task_id}/select")
def select_task(task_id: int, db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Görev bulunamadı")

    db.query(Task).update({Task.is_active: False})
    task.is_active = True
    task.is_completed = False
    db.commit()
    db.refresh(task)
    return task


@app.patch("/api/tasks/{task_id}/toggle")
def toggle_task(task_id: int, db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Görev bulunamadı")

    task.is_completed = not task.is_completed
    if task.is_completed:
        task.is_active = False
    db.commit()
    db.refresh(task)
    return task


@app.delete("/api/tasks/{task_id}")
def delete_task(task_id: int, db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Görev bulunamadı")
    db.delete(task)
    db.commit()
    return {"deleted": True}


# --- POMODORO OTURUM KAYDI ---

@app.post("/api/sessions")
def create_session(session_data: SessionCreate, db: Session = Depends(get_db)):
    active_task = db.query(Task).filter(Task.is_active == True, Task.is_completed == False).first()
    resolved_task_name = session_data.task_name or (active_task.title if active_task else "Genel Çalışma")

    if active_task:
        active_task.completed_pomodoros += 1

    new_session = FocusSession(
        task_name=resolved_task_name,
        duration_minutes=session_data.duration_minutes,
        site_url=session_data.site_url
    )
    db.add(new_session)
    db.commit()
    db.refresh(new_session)
    return {"message": "Oturum kaydedildi", "id": new_session.id, "task": resolved_task_name}


# --- AI GÖREV PARÇALAYICI & SÜRE TAHMİNCİSİ ---

@app.post("/api/ai/breakdown")
async def breakdown_goal(req: GoalRequest, db: Session = Depends(get_db)):
    goal = req.goal.strip()
    if not goal:
        return {"source": "empty", "tasks": []}

    model = await get_available_ollama_model()
    structured_tasks = None
    source = "hybrid-nlp"

    if model:
        prompt = (
            f"Sen bir üretkenlik ve yazılım mühendisliği koçusun. Kullanıcının şu hedefini 25 dakikalık "
            f"3 somut Pomodoro alt görevine böl: '{goal}'.\n"
            "Sadece aşağıdaki JSON formatında yanıt ver, başka açıklama yazma:\n"
            "{\"tasks\": [{\"title\": \"kısa Türkçe görev adı\", \"pomodoros\": 1, \"tip\": \"tek cümlelik odak ipucu\"}]}"
        )
        try:
            async with httpx.AsyncClient(timeout=18.0) as client:
                res = await client.post(
                    "http://localhost:11434/api/generate",
                    json={"model": model, "prompt": prompt, "format": "json", "stream": False}
                )
                if res.status_code == 200:
                    raw = res.json().get("response", "{}")
                    parsed = json.loads(raw)
                    items = parsed.get("tasks", [])
                    if isinstance(items, list) and len(items) > 0:
                        structured_tasks = [
                            {
                                "title": str(item.get("title", goal))[:90],
                                "pomodoros": min(4, max(1, int(item.get("pomodoros", 1)))),
                                "tip": str(item.get("tip", ""))[:120]
                            }
                            for item in items[:4]
                        ]
                        source = f"ollama:{model}"
        except Exception:
            pass

    if not structured_tasks:
        structured_tasks = smart_nlp_breakdown(goal)

    if req.add_to_list:
        has_active = db.query(Task).filter(Task.is_active == True, Task.is_completed == False).first()
        for idx, item in enumerate(reversed(structured_tasks)):
            db.add(
                Task(
                    title=item["title"],
                    ai_tip=item["tip"],
                    estimated_pomodoros=item["pomodoros"],
                    is_active=(has_active is None and idx == len(structured_tasks) - 1)
                )
            )
        db.commit()

    return {"source": source, "tasks": structured_tasks}


# --- PANDAS VERİ ANALİTİĞİ ---

@app.get("/api/analytics")
def get_analytics(db: Session = Depends(get_db)):
    sessions = db.query(FocusSession).all()
    if not sessions:
        return {
            "total_minutes": 0,
            "total_sessions": 0,
            "top_sites": [],
            "peak_hour": "Henüz veri yok"
        }

    df = pd.DataFrame([
        {
            "duration_minutes": s.duration_minutes,
            "site_url": s.site_url or "web-dashboard",
            "hour": s.completed_at.hour if s.completed_at else 0
        }
        for s in sessions
    ])

    site_group = df.groupby("site_url")["duration_minutes"].sum().sort_values(ascending=False).head(3)
    top_sites = [{"site": site, "minutes": int(mins)} for site, mins in site_group.items()]

    peak_hour_val = int(df.groupby("hour")["duration_minutes"].sum().idxmax())
    peak_hour_str = f"{peak_hour_val:02d}:00 - {(peak_hour_val + 1) % 24:02d}:00"

    return {
        "total_minutes": int(df["duration_minutes"].sum()),
        "total_sessions": int(len(df)),
        "top_sites": top_sites,
        "peak_hour": peak_hour_str
    }


# --- VERİ DESTEKLİ AI ODAK KOÇU ---

@app.get("/api/ai/coach")
async def ai_productivity_coach(db: Session = Depends(get_db)):
    sessions = db.query(FocusSession).all()
    tasks = db.query(Task).all()

    total_minutes = sum(s.duration_minutes for s in sessions)
    total_sessions = len(sessions)
    completed_tasks = sum(1 for t in tasks if t.is_completed)
    pending_tasks = [t.title for t in tasks if not t.is_completed]

    # Odak Skoru hesaplama (0-100)
    completion_ratio = (completed_tasks / len(tasks)) if tasks else 0.5
    focus_score = min(100, int(40 + min(35, total_sessions * 7) + (completion_ratio * 25)))

    if not sessions:
        return {
            "score": 50,
            "source": "baseline",
            "insight": "Henüz tamamlanmış odak oturumun yok. İlk 25 dakikalık oturumunu başlatarak kişisel verilerini oluşturmaya başlayabilirsin.",
            "recommendation": f"Listendeki '{pending_tasks[0]}' görevini seçip hemen ilk Pomodoro'yu başlat!" if pending_tasks else "Sağ üstten ilk görevini ekleyip Başlat butonuna bas."
        }

    df = pd.DataFrame([
        {
            "task": s.task_name,
            "minutes": s.duration_minutes,
            "site": s.site_url or "web-dashboard",
            "hour": s.completed_at.hour if s.completed_at else 12
        }
        for s in sessions
    ])

    top_site = df.groupby("site")["minutes"].sum().idxmax()
    peak_hour = int(df.groupby("hour")["minutes"].sum().idxmax())
    recent_tasks = df["task"].tail(3).tolist()

    model = await get_available_ollama_model()
    if model:
        prompt = (
            f"Sen Pomo Bunny adlı kişisel üretkenlik asistanısın. Kullanıcının gerçek verileri:\n"
            f"- Toplam odak süresi: {total_minutes} dakika ({total_sessions} oturum)\n"
            f"- En çok odaklandığı saat: {peak_hour:02d}:00\n"
            f"- En çok vakit geçirdiği platform: {top_site}\n"
            f"- Tamamlanan / Toplam görev: {completed_tasks}/{len(tasks)}\n"
            f"- Bekleyen ilk görev: {pending_tasks[0] if pending_tasks else 'Yok'}\n"
            f"- Son çalışılanlar: {', '.join(recent_tasks)}\n\n"
            "Bu verilere dayanarak Türkçe, samimi ve somut 2 kısa cümle üret ve şu JSON formatında döndür:\n"
            "{\"insight\": \"veriye dayalı gözlem\", \"recommendation\": \"bir sonraki adım önerisi\"}"
        )
        try:
            async with httpx.AsyncClient(timeout=18.0) as client:
                res = await client.post(
                    "http://localhost:11434/api/generate",
                    json={"model": model, "prompt": prompt, "format": "json", "stream": False}
                )
                if res.status_code == 200:
                    parsed = json.loads(res.json().get("response", "{}"))
                    if parsed.get("insight") and parsed.get("recommendation"):
                        return {
                            "score": focus_score,
                            "source": f"ollama:{model}",
                            "insight": parsed["insight"],
                            "recommendation": parsed["recommendation"]
                        }
        except Exception:
            pass

    # Veri tabanlı akıllı analiz (Ollama kapalıysa)
    insight = (
        f"Bugüne kadar {total_sessions} oturumda toplam {total_minutes} dakika odaklandın; "
        f"en yüksek performansını {peak_hour:02d}:00 civarında ve özellikle '{top_site}' üzerinde gösteriyorsun."
    )
    recommendation = (
        f"En verimli saat diliminde zorlu olan '{pending_tasks[0]}' görevine 2 Pomodoro ayırmanı öneririm."
        if pending_tasks else "Tüm görevlerini tamamladın! Yeni bir hedef yazıp AI ile parçalara bölebilirsin."
    )
    return {
        "score": focus_score,
        "source": "pandas-analytics",
        "insight": insight,
        "recommendation": recommendation
    }